const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const announcementsCollection = db.collection('announcements');
const usersCollection = db.collection('users');

function normalizeAnnouncement(item = {}) {
  return {
    _id: item._id || '',
    title: item.title || '',
    summary: item.summary || '',
    content: item.content || '',
    status: item.status || 'draft',
    priority: item.priority || 'normal',
    publishedAt: Number(item.publishedAt || 0),
    expireAt: Number(item.expireAt || 0),
    createdAt: Number(item.createdAt || 0),
    updatedAt: Number(item.updatedAt || 0),
    authorOpenid: item.authorOpenid || ''
  };
}

function isAnnouncementActive(item = {}) {
  const now = Date.now();
  if (item.status !== 'published') {
    return false;
  }

  if (item.expireAt && Number(item.expireAt) <= now) {
    return false;
  }

  return true;
}

function compareAnnouncements(a, b) {
  const priorityOrder = {
    top: 3,
    important: 2,
    normal: 1
  };

  const priorityDiff = (priorityOrder[b.priority] || 1) - (priorityOrder[a.priority] || 1);
  if (priorityDiff !== 0) {
    return priorityDiff;
  }

  return (b.publishedAt || 0) - (a.publishedAt || 0);
}

async function getCurrentUserRole(openid) {
  const result = await usersCollection.where({ openid }).limit(1).get();
  const user = result.data[0] || null;
  return user && user.role ? user.role : 'user';
}

exports.main = async (event) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const action = event.action;

  if (action === 'listPublished') {
    const limit = Math.max(1, Math.min(Number(event.limit || 10), 20));

    try {
      const result = await announcementsCollection.limit(50).get();
      const announcements = (result.data || [])
        .map(normalizeAnnouncement)
        .filter(isAnnouncementActive)
        .sort(compareAnnouncements)
        .slice(0, limit);

      return {
        success: true,
        announcements
      };
    } catch (error) {
      return {
        success: false,
        message: '公告读取失败',
        errorMessage: error.message
      };
    }
  }

  if (!openid) {
    return {
      success: false,
      message: '未获取到用户标识'
    };
  }

  const role = await getCurrentUserRole(openid);
  const isAdmin = role === 'admin';

  if (!isAdmin) {
    return {
      success: false,
      message: '权限不足'
    };
  }

  if (action === 'listAll') {
    const result = await announcementsCollection.orderBy('updatedAt', 'desc').get();
    return {
      success: true,
      announcements: (result.data || []).map(normalizeAnnouncement)
    };
  }

  if (action === 'save') {
    const announcement = event.announcement || {};
    const now = Date.now();
    const payload = {
      title: (announcement.title || '').trim(),
      summary: (announcement.summary || '').trim(),
      content: (announcement.content || '').trim(),
      status: announcement.status || 'draft',
      priority: announcement.priority || 'normal',
      publishedAt: Number(announcement.publishedAt || 0),
      expireAt: Number(announcement.expireAt || 0),
      updatedAt: now,
      authorOpenid: openid
    };

    if (!payload.title) {
      return {
        success: false,
        message: '公告标题不能为空'
      };
    }

    if (announcement._id) {
      await announcementsCollection.doc(announcement._id).update({
        data: payload
      });

      return {
        success: true,
        announcement: {
          _id: announcement._id,
          ...payload
        }
      };
    }

    payload.createdAt = now;
    const result = await announcementsCollection.add({
      data: payload
    });

    return {
      success: true,
      announcement: {
        _id: result._id,
        ...payload
      }
    };
  }

  if (action === 'delete') {
    const id = event.id;
    if (!id) {
      return {
        success: false,
        message: '缺少公告ID'
      };
    }

    await announcementsCollection.doc(id).remove();
    return {
      success: true
    };
  }

  return {
    success: false,
    message: '未知操作'
  };
};

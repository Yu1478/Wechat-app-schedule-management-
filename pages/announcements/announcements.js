function padNumber(value) {
  return `${value}`.padStart(2, '0');
}

const ANNOUNCEMENT_READ_STORAGE_KEY = 'announcementLastReadAt';

function formatDateTime(timestamp) {
  if (!timestamp) {
    return '';
  }

  const date = new Date(timestamp);
  return `${date.getFullYear()}-${padNumber(date.getMonth() + 1)}-${padNumber(date.getDate())} ${padNumber(date.getHours())}:${padNumber(date.getMinutes())}`;
}

function mapAnnouncement(item = {}) {
  const priorityTextMap = {
    top: '置顶公告',
    important: '重要公告',
    normal: '最新公告'
  };

  return {
    ...item,
    publishText: formatDateTime(item.publishedAt),
    priorityText: priorityTextMap[item.priority] || '最新公告'
  };
}

Page({
  data: {
    cloudReady: false,
    loading: false,
    error: '',
    announcements: [],
    canManage: false
  },

  onLoad() {
    const app = getApp();
    const cloudReady = Boolean(app && app.globalData && app.globalData.cloudAvailable);
    this.setData({ cloudReady }, () => {
      this.loadAnnouncements();
    });
  },

  onShow() {
    this.loadAnnouncements();
  },

  async loadAnnouncements() {
    if (!this.data.cloudReady) {
      this.setData({
        announcements: [],
        error: '云环境未开启，公告暂不可用'
      });
      return;
    }

    this.setData({
      loading: true,
      error: ''
    });

    try {
      const result = await wx.cloud.callFunction({
        name: 'announcement',
        data: {
          action: 'listPublished',
          limit: 20
        }
      });

      const announcements = ((result.result && result.result.announcements) || []).map(mapAnnouncement);
      if (announcements.length && announcements[0].publishedAt) {
        wx.setStorageSync(ANNOUNCEMENT_READ_STORAGE_KEY, announcements[0].publishedAt);
      }
      this.setData({
        announcements,
        error: announcements.length ? '' : '暂无已发布公告'
      });
    } catch (error) {
      console.warn('announcement list failed:', error);
      this.setData({
        announcements: [],
        error: '公告读取失败，请确认公告云函数已部署'
      });
    } finally {
      this.setData({
        loading: false
      });
    }
  }

  ,

  async goToAdminPage() {
    if (!this.data.cloudReady) {
      wx.showToast({
        title: '请先开通云开发',
        icon: 'none'
      });
      return;
    }

    try {
      const result = await wx.cloud.callFunction({
        name: 'user',
        data: {
          action: 'getStatus'
        }
      });

      const user = result.result && result.result.user ? result.result.user : {};
      if ((user.role || 'user') !== 'admin') {
        wx.showToast({
          title: '当前账号无管理权限',
          icon: 'none'
        });
        return;
      }

      wx.navigateTo({
        url: '/pages/announcement-admin/announcement-admin'
      });
    } catch (error) {
      console.warn('goToAdminPage failed:', error);
      wx.showToast({
        title: '无法验证管理员身份',
        icon: 'none'
      });
    }
  }
});

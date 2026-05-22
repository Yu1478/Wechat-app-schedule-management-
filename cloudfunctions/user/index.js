const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const usersCollection = db.collection('users');

function buildDefaultNickname(openid) {
  return `用户${openid.slice(-4)}`;
}

async function findUserByOpenid(openid) {
  const result = await usersCollection.where({ openid }).limit(1).get();
  return result.data[0] || null;
}

async function getTotalUsers() {
  const result = await usersCollection.count();
  return result.total || 0;
}

exports.main = async (event) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const now = Date.now();
  const action = event.action;

  if (!openid) {
    return {
      success: false,
      message: '未获取到用户标识'
    };
  }

  if (action === 'getStatus') {
    const user = await findUserByOpenid(openid);
    const totalUsers = await getTotalUsers();
    return {
      success: true,
      user,
      totalUsers
    };
  }

  if (action === 'login') {
    let user = await findUserByOpenid(openid);

    if (!user) {
      const newUser = {
        openid,
        nickname: buildDefaultNickname(openid),
        avatarUrl: '',
        bio: '',
        createdAt: now,
        lastLoginAt: now,
        updatedAt: now
      };

      const addResult = await usersCollection.add({
        data: newUser
      });

      user = {
        _id: addResult._id,
        ...newUser
      };
    } else {
      await usersCollection.doc(user._id).update({
        data: {
          lastLoginAt: now,
          updatedAt: now
        }
      });

      user = {
        ...user,
        lastLoginAt: now,
        updatedAt: now
      };
    }

    const totalUsers = await getTotalUsers();
    return {
      success: true,
      user,
      totalUsers
    };
  }

  if (action === 'saveProfile') {
    const profile = event.profile || {};
    let user = await findUserByOpenid(openid);

    const nextProfile = {
      nickname: (profile.nickname || '').trim() || (user && user.nickname) || buildDefaultNickname(openid),
      avatarUrl: profile.avatarUrl || (user && user.avatarUrl) || '',
      bio: (profile.bio || '').trim(),
      updatedAt: now,
      lastLoginAt: now
    };

    if (!user) {
      const newUser = {
        openid,
        createdAt: now,
        ...nextProfile
      };

      const addResult = await usersCollection.add({
        data: newUser
      });

      user = {
        _id: addResult._id,
        ...newUser
      };
    } else {
      await usersCollection.doc(user._id).update({
        data: nextProfile
      });

      user = {
        ...user,
        ...nextProfile
      };
    }

    return {
      success: true,
      user
    };
  }

  return {
    success: false,
    message: '未知操作'
  };
};

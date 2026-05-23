const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const flowersCollection = db.collection('flowers');
const usersCollection = db.collection('users');

async function findUserByOpenid(openid) {
  const result = await usersCollection.where({ openid }).limit(1).get();
  return result.data[0] || null;
}

exports.main = async (event) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const action = event.action;

  if (action === 'stats') {
    const countResult = await flowersCollection.count();
    const latestResult = await flowersCollection.orderBy('createdAt', 'desc').limit(1).get();
    const latest = latestResult.data[0] || null;

    return {
      success: true,
      totalFlowers: countResult.total || 0,
      latestFlower: latest
    };
  }

  if (!openid) {
    return {
      success: false,
      message: '未获取到用户标识'
    };
  }

  if (action !== 'send') {
    return {
      success: false,
      message: '未知操作'
    };
  }

  const now = Date.now();
  const user = await findUserByOpenid(openid);
  const payload = {
    openid,
    userId: user ? user._id : '',
    nickname: user && user.nickname ? user.nickname : `用户${openid.slice(-4)}`,
    avatarUrl: user && user.avatarUrl ? user.avatarUrl : '',
    createdAt: now
  };

  const result = await flowersCollection.add({
    data: payload
  });

  return {
    success: true,
    flowerId: result._id
  };
};

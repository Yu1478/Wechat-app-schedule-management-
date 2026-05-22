const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const feedbackCollection = db.collection('feedbacks');
const usersCollection = db.collection('users');

async function findUserByOpenid(openid) {
  const result = await usersCollection.where({ openid }).limit(1).get();
  return result.data[0] || null;
}

exports.main = async (event) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const action = event.action;

  if (!openid) {
    return {
      success: false,
      message: '未获取到用户标识'
    };
  }

  if (action !== 'submit') {
    return {
      success: false,
      message: '未知操作'
    };
  }

  const content = (event.content || '').trim();
  if (!content) {
    return {
      success: false,
      message: '反馈内容不能为空'
    };
  }

  const user = await findUserByOpenid(openid);
  const now = Date.now();

  const payload = {
    openid,
    userId: user ? user._id : '',
    nickname: user && user.nickname ? user.nickname : `用户${openid.slice(-4)}`,
    avatarUrl: user && user.avatarUrl ? user.avatarUrl : '',
    bio: user && user.bio ? user.bio : '',
    content,
    status: 'new',
    createdAt: now,
    updatedAt: now
  };

  const result = await feedbackCollection.add({
    data: payload
  });

  return {
    success: true,
    feedbackId: result._id
  };
};

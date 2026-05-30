const FEEDBACK_STORAGE_KEY = 'settingsFeedback';
const USER_STORAGE_KEY = 'settingsUserProfile';

const DEFAULT_AUTHOR = {
  name: '月可可',
  intro: '这是我开发的第一款微信小程序，感谢每一位用户的使用和陪伴。',
  detail: '设置页先聚焦账户与功能操作，品牌故事与创作背景后续更适合单独放进“关于”页面。'
};

const DEFAULT_USER_PROFILE = {
  _id: '',
  openid: '',
  nickname: '',
  avatarUrl: '',
  bio: '',
  createdAt: 0,
  lastLoginAt: 0,
  createdAtText: '',
  lastLoginAtText: '',
  isLoggedIn: false
};

const DEFAULT_NOTIFICATION_SETTINGS = {
  taskReminders: true,
  checkinReminders: false
};

function formatDateTime(timestamp) {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  const hours = `${date.getHours()}`.padStart(2, '0');
  const minutes = `${date.getMinutes()}`.padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

function normalizeUserProfile(profile = {}) {
  const createdAt = Number(profile.createdAt || 0);
  const lastLoginAt = Number(profile.lastLoginAt || 0);

  return {
    ...DEFAULT_USER_PROFILE,
    ...profile,
    createdAt,
    lastLoginAt,
    createdAtText: createdAt ? formatDateTime(createdAt) : '',
    lastLoginAtText: lastLoginAt ? formatDateTime(lastLoginAt) : '',
    isLoggedIn: Boolean(profile.openid)
  };
}

function pickDraft(profile = {}) {
  return {
    nickname: profile.nickname || '',
    avatarUrl: profile.avatarUrl || '',
    bio: profile.bio || ''
  };
}

function getProfileCompletion(profile = {}) {
  const fields = ['nickname', 'avatarUrl', 'bio'];
  const filledCount = fields.filter((field) => {
    const value = profile[field];
    return typeof value === 'string' ? Boolean(value.trim()) : Boolean(value);
  }).length;

  return Math.round((filledCount / fields.length) * 100);
}

function getJoinDaysText(createdAt) {
  if (!createdAt) {
    return '--';
  }

  return `${Math.max(1, Math.ceil((Date.now() - createdAt) / 86400000))}`;
}

function buildProfileBadge(profile = {}) {
  const completion = getProfileCompletion(profile);

  if (!profile.isLoggedIn) {
    return '未登录';
  }

  if (completion === 100) {
    return '资料完整';
  }

  if (completion >= 67) {
    return '已同步中';
  }

  return '待完善';
}

function buildProfileSubtitle(profile = {}) {
  if (profile.bio) {
    return profile.bio;
  }

  if (profile.isLoggedIn) {
    return '已连接云端，可同步你的资料与使用记录';
  }

  return '登录后可同步保存头像、昵称和使用足迹';
}

function buildPresentationState(profile = {}, totalUsers = 0) {
  const displayName = profile.isLoggedIn ? (profile.nickname || '微信用户') : '未登录';

  return {
    profileDisplayName: displayName,
    profileInitialText: profile.isLoggedIn ? (displayName ? displayName.slice(0, 1) : '我') : '未',
    profileSubtitleText: buildProfileSubtitle(profile),
    profileBadgeText: buildProfileBadge(profile),
    accountMetrics: [
      {
        label: '使用天数',
        value: getJoinDaysText(profile.createdAt)
      },
      {
        label: '云端用户',
        value: `${totalUsers || 0}`
      },
      {
        label: '资料完整',
        value: `${getProfileCompletion(profile)}%`
      }
    ]
  };
}

Page({
  data: {
    author: DEFAULT_AUTHOR,
    feedback: '',
    cloudReady: false,
    cloudError: '',
    loginLoading: false,
    profileSaving: false,
    feedbackSubmitting: false,
    flowerSubmitting: false,
    flowerStatsLoading: false,
    flowerCount: 0,
    showAccountActions: true,
    showFeedbackPanel: false,
    notificationSettings: DEFAULT_NOTIFICATION_SETTINGS,
    usageStats: {
      userCount: 0
    },
    userProfile: DEFAULT_USER_PROFILE,
    userDraft: pickDraft(DEFAULT_USER_PROFILE),
    profileDisplayName: '未登录',
    profileInitialText: '未',
    profileSubtitleText: '登录后可同步保存头像、昵称和使用足迹',
    profileBadgeText: '未登录',
    accountMetrics: buildPresentationState(DEFAULT_USER_PROFILE, 0).accountMetrics
  },

  onLoad() {
    this.restoreLocalState();
    this.refreshCloudState();
    this.loadFlowerStats();
  },

  onShow() {
    if (this.data.cloudReady) {
      this.fetchUserStatus();
    }
  },

  restoreLocalState() {
    const savedFeedback = wx.getStorageSync(FEEDBACK_STORAGE_KEY) || '';
    const cachedProfile = normalizeUserProfile(wx.getStorageSync(USER_STORAGE_KEY) || {});

    this.setData({
      feedback: savedFeedback,
      userProfile: cachedProfile,
      userDraft: pickDraft(cachedProfile),
      ...buildPresentationState(cachedProfile, this.data.usageStats.userCount)
    });
  },

  refreshCloudState() {
    const app = getApp();
    const cloudReady = Boolean(app && app.globalData && app.globalData.cloudAvailable);

    this.setData({
      cloudReady,
      cloudError: cloudReady ? '' : '当前未检测到云开发环境，请先在微信开发者工具中开通并部署云函数。'
    });

    if (cloudReady) {
      this.fetchUserStatus();
    }
  },

  async fetchUserStatus() {
    if (!this.data.cloudReady) {
      return;
    }

    try {
      const result = await wx.cloud.callFunction({
        name: 'user',
        data: {
          action: 'getStatus'
        }
      });

      const { user, totalUsers } = result.result || {};
      const profile = normalizeUserProfile(user || {});
      const userCount = Number(totalUsers || 0);

      this.persistUserProfile(profile);
      this.setData({
        userProfile: profile,
        userDraft: profile.isLoggedIn ? pickDraft(profile) : this.data.userDraft,
        usageStats: {
          userCount
        },
        cloudError: '',
        ...buildPresentationState(profile, userCount)
      });
    } catch (error) {
      this.setData({
        cloudError: '云函数还没有部署完成，暂时无法获取用户统计和登录状态。'
      });
      console.warn('fetchUserStatus failed:', error);
    }
  },

  async loadFlowerStats() {
    if (!this.data.cloudReady) {
      return;
    }

    this.setData({
      flowerStatsLoading: true
    });

    try {
      const result = await wx.cloud.callFunction({
        name: 'flower',
        data: {
          action: 'stats'
        }
      });

      this.setData({
        flowerCount: Number((result.result && result.result.totalFlowers) || 0)
      });
    } catch (error) {
      console.warn('load flower stats failed:', error);
    } finally {
      this.setData({
        flowerStatsLoading: false
      });
    }
  },

  async handleLogin() {
    if (!this.data.cloudReady) {
      wx.showToast({
        title: '请先开通云开发',
        icon: 'none'
      });
      return;
    }

    this.setData({
      loginLoading: true
    });

    try {
      await new Promise((resolve, reject) => {
        wx.login({
          success: resolve,
          fail: reject
        });
      });

      const result = await wx.cloud.callFunction({
        name: 'user',
        data: {
          action: 'login'
        }
      });

      const { user, totalUsers } = result.result || {};
      const profile = normalizeUserProfile(user || {});
      const draft = pickDraft(profile);
      const userCount = Number(totalUsers || 0);

      this.persistUserProfile(profile);
      this.setData({
        userProfile: profile,
        userDraft: draft,
        usageStats: {
          userCount
        },
        cloudError: '',
        showAccountActions: true,
        ...buildPresentationState(profile, userCount)
      });

      wx.showToast({
        title: '登录成功',
        icon: 'success'
      });
    } catch (error) {
      console.warn('login failed:', error);
      wx.showToast({
        title: '登录失败，请稍后重试',
        icon: 'none'
      });
    } finally {
      this.setData({
        loginLoading: false
      });
    }
  },

  updateDraftField(field, value) {
    const nextDraft = {
      ...this.data.userDraft,
      [field]: value
    };
    const previewProfile = normalizeUserProfile({
      ...this.data.userProfile,
      ...nextDraft
    });

    this.setData({
      userDraft: nextDraft,
      showAccountActions: true,
      ...buildPresentationState(previewProfile, this.data.usageStats.userCount)
    });
  },

  ensureLoggedIn() {
    if (this.data.userProfile.isLoggedIn) {
      return true;
    }

    this.setData({
      showAccountActions: true
    });

    wx.showToast({
      title: '请先登录后再编辑资料',
      icon: 'none'
    });

    return false;
  },

  handleNicknameInput(event) {
    if (!this.data.userProfile.isLoggedIn) {
      return;
    }

    this.updateDraftField('nickname', event.detail.value);
  },

  handleBioInput(event) {
    if (!this.data.userProfile.isLoggedIn) {
      return;
    }

    this.updateDraftField('bio', event.detail.value);
  },

  handleChooseAvatar(event) {
    if (!this.ensureLoggedIn()) {
      return;
    }

    const { avatarUrl } = event.detail;

    if (!avatarUrl) {
      return;
    }

    this.updateDraftField('avatarUrl', avatarUrl);
  },

  toggleAccountActions() {
    this.setData({
      showAccountActions: !this.data.showAccountActions
    });
  },

  async saveUserProfile() {
    if (!this.ensureLoggedIn()) {
      return;
    }

    const nickname = this.data.userDraft.nickname.trim();
    const bio = this.data.userDraft.bio.trim();
    let avatarUrl = this.data.userDraft.avatarUrl;

    if (!nickname) {
      wx.showToast({
        title: '请填写昵称',
        icon: 'none'
      });
      return;
    }

    this.setData({
      profileSaving: true
    });

    try {
      if (avatarUrl && !avatarUrl.startsWith('cloud://')) {
        avatarUrl = await this.uploadAvatar(avatarUrl, this.data.userProfile.openid);
      }

      const result = await wx.cloud.callFunction({
        name: 'user',
        data: {
          action: 'saveProfile',
          profile: {
            nickname,
            bio,
            avatarUrl
          }
        }
      });

      if (!result.result || !result.result.success) {
        throw new Error((result.result && result.result.message) || 'saveProfile failed');
      }

      const profile = normalizeUserProfile(result.result.user || {});

      this.persistUserProfile(profile);
      this.setData({
        userProfile: profile,
        userDraft: pickDraft(profile),
        cloudError: '',
        showAccountActions: true,
        ...buildPresentationState(profile, this.data.usageStats.userCount)
      });

      wx.showToast({
        title: '资料已保存',
        icon: 'success'
      });
    } catch (error) {
      console.warn('save profile failed:', error);
      wx.showToast({
        title: '保存失败，请稍后重试',
        icon: 'none'
      });
    } finally {
      this.setData({
        profileSaving: false
      });
    }
  },

  async uploadAvatar(filePath, openid) {
    const cloudPath = `avatars/${openid}-${Date.now()}.png`;
    const result = await wx.cloud.uploadFile({
      cloudPath,
      filePath
    });

    return result.fileID;
  },

  persistUserProfile(profile) {
    wx.setStorageSync(USER_STORAGE_KEY, profile);
  },

  handleFeedbackInput(event) {
    this.setData({
      feedback: event.detail.value
    });
  },

  async submitFeedback() {
    const feedback = this.data.feedback.trim();

    if (!feedback) {
      wx.showToast({
        title: '请先填写反馈内容',
        icon: 'none'
      });
      return;
    }

    if (!this.data.cloudReady) {
      wx.showToast({
        title: '请先开通云开发',
        icon: 'none'
      });
      return;
    }

    this.setData({
      feedbackSubmitting: true
    });

    try {
      await wx.cloud.callFunction({
        name: 'feedback',
        data: {
          action: 'submit',
          content: feedback
        }
      });

      wx.setStorageSync(FEEDBACK_STORAGE_KEY, '');
      this.setData({
        feedback: '',
        showFeedbackPanel: false
      });

      wx.showToast({
        title: '反馈已提交',
        icon: 'success'
      });
    } catch (error) {
      console.warn('submit feedback failed:', error);
      wx.showToast({
        title: '提交失败，请稍后重试',
        icon: 'none'
      });
    } finally {
      this.setData({
        feedbackSubmitting: false
      });
    }
  },

  toggleFeedbackPanel() {
    this.setData({
      showFeedbackPanel: !this.data.showFeedbackPanel
    });
  },

  handleSendFlower() {
    if (!this.data.cloudReady) {
      wx.showToast({
        title: '请先开通云开发',
        icon: 'none'
      });
      return;
    }

    this.setData({
      flowerSubmitting: true
    });

    wx.cloud.callFunction({
      name: 'flower',
      data: {
        action: 'send'
      }
    }).then((result) => {
      if (!result.result || !result.result.success) {
        throw new Error((result.result && result.result.message) || 'send flower failed');
      }

      this.setData({
        flowerCount: this.data.flowerCount + 1
      });

      wx.showToast({
        title: '花已送出',
        icon: 'success'
      });
    }).catch((error) => {
      console.warn('send flower failed:', error);
      wx.showToast({
        title: '送花失败，请稍后重试',
        icon: 'none'
      });
    }).finally(() => {
      this.setData({
        flowerSubmitting: false
      });
    });
  },

  handleNotificationChange(event) {
    const { key } = event.currentTarget.dataset;

    if (!key) {
      return;
    }

    this.setData({
      [`notificationSettings.${key}`]: !!event.detail.value
    });
  },

  handleComingSoon(event) {
    const label = event.currentTarget.dataset.label || '该功能';
    wx.showToast({
      title: `${label}即将上线`,
      icon: 'none'
    });
  },

  showAboutInfo() {
    wx.showModal({
      title: '关于这个小程序',
      content: '我是月可可，很长时间以来我发现市面上大多日程规划软件都需要付费才可以解锁全部功能，于是抱着打破这一局面、给大家带来便利的目的我开发了这款小程序，感谢大家的使用与支持。如果有任何问题欢迎反馈，如果觉得好用欢迎推荐给身边的朋友。',
      showCancel: false
    });
  },

  goToTodoPage() {
    wx.redirectTo({
      url: '/pages/index/index'
    });
  },

  goToCoursePage() {
    wx.redirectTo({
      url: '/pages/course/course'
    });
  },

  goToCheckinPage() {
    wx.redirectTo({
      url: '/pages/checkin/checkin'
    });
  },

  goToSettingsPage() {},

  goToAnnouncementAdminPage() {
    wx.navigateTo({
      url: '/pages/announcement-admin/announcement-admin'
    });
  }
});

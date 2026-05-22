const FEEDBACK_STORAGE_KEY = 'settingsFeedback';
const USER_STORAGE_KEY = 'settingsUserProfile';

const DEFAULT_AUTHOR = {
  name: '月可可',
  intro: '我是月可可，这是我开发的第一款微信小程序，感谢每一位用户的支持。',
  detail: '如果你在使用中有任何问题，或者发现了值得继续打磨的地方，都欢迎继续告诉我。'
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
    return '未启云笺';
  }

  if (completion === 100) {
    return '竹影清心';
  }

  if (completion >= 67) {
    return '清风入卷';
  }

  return '初入墨境';
}

function buildProfileSubtitle(profile = {}) {
  if (profile.bio) {
    return profile.bio;
  }

  if (profile.isLoggedIn) {
    return '愿将日常写成温柔的注脚';
  }

  return '登录后可同步保存你的资料与足迹';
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
        label: '相伴天数',
        value: getJoinDaysText(profile.createdAt)
      },
      {
        label: '云端同路',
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
    rewardTip: '哎呦被我逮住了吧，这么想资助月可可，感谢啦，打赏功能暂时关闭。',
    cloudReady: false,
    cloudError: '',
    loginLoading: false,
    profileSaving: false,
    feedbackSubmitting: false,
    showAccountActions: false,
    showFeedbackPanel: false,
    showRewardPanel: false,
    usageStats: {
      userCount: 0
    },
    userProfile: DEFAULT_USER_PROFILE,
    userDraft: pickDraft(DEFAULT_USER_PROFILE),
    profileDisplayName: '未登录',
    profileInitialText: '未',
    profileSubtitleText: '登录后可同步保存你的资料与足迹',
    profileBadgeText: '未启云笺',
    accountMetrics: buildPresentationState(DEFAULT_USER_PROFILE, 0).accountMetrics
  },

  onLoad() {
    this.restoreLocalState();
    this.refreshCloudState();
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
        showAccountActions: false,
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

  handleNicknameInput(event) {
    this.updateDraftField('nickname', event.detail.value);
  },

  handleBioInput(event) {
    this.updateDraftField('bio', event.detail.value);
  },

  handleChooseAvatar(event) {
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
    if (!this.data.userProfile.isLoggedIn) {
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      });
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

      const profile = normalizeUserProfile(result.result.user || {});

      this.persistUserProfile(profile);
      this.setData({
        userProfile: profile,
        userDraft: pickDraft(profile),
        cloudError: '',
        showAccountActions: false,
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
        feedback: ''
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

  handleRewardTap() {
    wx.showModal({
      title: '赞赏功能',
      content: '这里先预留了入口，后续你准备好赞赏码后，我可以继续帮你接成完整展示页。',
      showCancel: false
    });
  },

  scrollToSection(selector) {
    wx.pageScrollTo({
      selector,
      duration: 320
    });
  },

  scrollToAuthorPanel() {
    this.scrollToSection('#author-panel');
  },

  toggleExpandablePanel(key, selector) {
    const nextValue = !this.data[key];

    this.setData({
      [key]: nextValue
    }, () => {
      if (nextValue) {
        this.scrollToSection(selector);
      }
    });
  },

  toggleFeedbackPanel() {
    this.toggleExpandablePanel('showFeedbackPanel', '#feedback-panel');
  },

  toggleRewardPanel() {
    this.toggleExpandablePanel('showRewardPanel', '#reward-panel');
  },

  goToTodoPage() {
    wx.redirectTo({
      url: '/pages/index/index'
    });
  },

  goToCheckinPage() {
    wx.redirectTo({
      url: '/pages/checkin/checkin'
    });
  },

  goToSettingsPage() {}
});

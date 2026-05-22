App({
  onLaunch() {
    const tasks = wx.getStorageSync('todoTasks');
    if (!Array.isArray(tasks)) {
      wx.setStorageSync('todoTasks', []);
    }

    if (typeof wx.cloud === 'undefined') {
      this.globalData.cloudAvailable = false;
      return;
    }

    try {
      wx.cloud.init({
        env: wx.cloud.DYNAMIC_CURRENT_ENV,
        traceUser: true
      });
      this.globalData.cloudAvailable = true;
    } catch (error) {
      this.globalData.cloudAvailable = false;
      console.warn('Cloud init failed:', error);
    }
  },

  globalData: {
    cloudAvailable: false
  }
});

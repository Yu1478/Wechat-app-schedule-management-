function padNumber(value) {
  return `${value}`.padStart(2, '0');
}

function formatDate(date) {
  return `${date.getFullYear()}-${padNumber(date.getMonth() + 1)}-${padNumber(date.getDate())}`;
}

function formatTime(date) {
  return `${padNumber(date.getHours())}:${padNumber(date.getMinutes())}`;
}

function nowTimestamp() {
  return Date.now();
}

function mapAnnouncement(item = {}) {
  return {
    _id: item._id || '',
    title: item.title || '',
    summary: item.summary || '',
    content: item.content || '',
    status: item.status || 'draft',
    priority: item.priority || 'normal',
    publishedAt: Number(item.publishedAt || 0),
    expireAt: Number(item.expireAt || 0)
  };
}

Page({
  data: {
    cloudReady: false,
    loading: false,
    saving: false,
    error: '',
    isAdmin: false,
    userProfile: {},
    announcements: [],
    editingId: '',
    form: {
      title: '',
      summary: '',
      content: '',
      status: 'draft',
      priority: 'normal',
      publishedAtDate: formatDate(new Date()),
      publishedAtTime: formatTime(new Date()),
      expireAtDate: '',
      expireAtTime: ''
    }
  },

  onLoad() {
    const app = getApp();
    const cloudReady = Boolean(app && app.globalData && app.globalData.cloudAvailable);
    this.setData({ cloudReady }, () => {
      this.bootstrap();
    });
  },

  async bootstrap() {
    if (!this.data.cloudReady) {
      this.setData({
        error: '云环境未开启'
      });
      return;
    }

    await this.ensureLoggedIn();
    await this.loadAnnouncements();
  },

  async ensureLoggedIn() {
    try {
      const result = await wx.cloud.callFunction({
        name: 'user',
        data: {
          action: 'getStatus'
        }
      });

      const user = result.result && result.result.user ? result.result.user : {};
      const role = user.role || 'user';
      const isAdmin = role === 'admin';

      this.setData({
        userProfile: user,
        isAdmin,
        error: isAdmin ? '' : '当前账号不是管理员，无法管理公告'
      });
    } catch (error) {
      console.warn('ensureLoggedIn failed:', error);
      this.setData({
        error: '无法获取当前账号信息'
      });
    }
  },

  async loadAnnouncements() {
    if (!this.data.isAdmin) {
      return;
    }

    this.setData({
      loading: true
    });

    try {
      const result = await wx.cloud.callFunction({
        name: 'announcement',
        data: {
          action: 'listAll'
        }
      });

      const announcements = ((result.result && result.result.announcements) || []).map(mapAnnouncement);
      this.setData({
        announcements,
        error: announcements.length ? '' : '暂无公告'
      });
    } catch (error) {
      console.warn('loadAnnouncements failed:', error);
      this.setData({
        error: '公告读取失败'
      });
    } finally {
      this.setData({
        loading: false
      });
    }
  },

  handleFieldInput(event) {
    const { field } = event.currentTarget.dataset;
    if (!field) {
      return;
    }

    this.setData({
      [`form.${field}`]: event.detail.value
    });
  },

  handleStatusChange(event) {
    this.setData({
      'form.status': event.currentTarget.dataset.value
    });
  },

  handlePriorityChange(event) {
    this.setData({
      'form.priority': event.currentTarget.dataset.value
    });
  },

  handlePublishedDateChange(event) {
    this.setData({
      'form.publishedAtDate': event.detail.value
    });
  },

  handlePublishedTimeChange(event) {
    this.setData({
      'form.publishedAtTime': event.detail.value
    });
  },

  handleExpireDateChange(event) {
    this.setData({
      'form.expireAtDate': event.detail.value
    });
  },

  handleExpireTimeChange(event) {
    this.setData({
      'form.expireAtTime': event.detail.value
    });
  },

  buildTimestamp(dateValue, timeValue) {
    if (!dateValue) {
      return 0;
    }

    const [year, month, day] = dateValue.split('-').map(Number);
    const [hours, minutes] = (timeValue || '00:00').split(':').map(Number);
    return new Date(year, month - 1, day, hours || 0, minutes || 0, 0, 0).getTime();
  },

  resetForm() {
    const now = new Date();
    this.setData({
      editingId: '',
      form: {
        title: '',
        summary: '',
        content: '',
        status: 'draft',
        priority: 'normal',
        publishedAtDate: formatDate(now),
        publishedAtTime: formatTime(now),
        expireAtDate: '',
        expireAtTime: ''
      }
    });
  },

  editAnnouncement(event) {
    const { id } = event.currentTarget.dataset;
    const item = this.data.announcements.find((announcement) => announcement._id === id);
    if (!item) {
      return;
    }

    const publishedAt = item.publishedAt ? new Date(item.publishedAt) : new Date();
    const expireAt = item.expireAt ? new Date(item.expireAt) : null;

    this.setData({
      editingId: item._id,
      form: {
        title: item.title,
        summary: item.summary,
        content: item.content,
        status: item.status,
        priority: item.priority,
        publishedAtDate: formatDate(publishedAt),
        publishedAtTime: formatTime(publishedAt),
        expireAtDate: expireAt ? formatDate(expireAt) : '',
        expireAtTime: expireAt ? formatTime(expireAt) : ''
      }
    });
  },

  async saveAnnouncement() {
    const { title, summary, content, status, priority, publishedAtDate, publishedAtTime, expireAtDate, expireAtTime } = this.data.form;

    if (!title.trim()) {
      wx.showToast({
        title: '请输入标题',
        icon: 'none'
      });
      return;
    }

    this.setData({
      saving: true
    });

    try {
      const payload = {
        _id: this.data.editingId,
        title: title.trim(),
        summary: summary.trim(),
        content: content.trim(),
        status,
        priority,
        publishedAt: this.buildTimestamp(publishedAtDate, publishedAtTime),
        expireAt: this.buildTimestamp(expireAtDate, expireAtTime)
      };

      const result = await wx.cloud.callFunction({
        name: 'announcement',
        data: {
          action: 'save',
          announcement: payload
        }
      });

      if (!result.result || !result.result.success) {
        throw new Error((result.result && result.result.message) || 'save failed');
      }

      wx.showToast({
        title: '保存成功',
        icon: 'success'
      });
      this.resetForm();
      await this.loadAnnouncements();
    } catch (error) {
      console.warn('save announcement failed:', error);
      wx.showToast({
        title: '保存失败',
        icon: 'none'
      });
    } finally {
      this.setData({
        saving: false
      });
    }
  },

  async deleteAnnouncement(event) {
    const { id } = event.currentTarget.dataset;
    wx.showModal({
      title: '删除公告',
      content: '确定删除这条公告吗？',
      success: async (result) => {
        if (!result.confirm) {
          return;
        }

        try {
          await wx.cloud.callFunction({
            name: 'announcement',
            data: {
              action: 'delete',
              id
            }
          });

          wx.showToast({
            title: '已删除',
            icon: 'success'
          });
          await this.loadAnnouncements();
        } catch (error) {
          console.warn('delete announcement failed:', error);
          wx.showToast({
            title: '删除失败',
            icon: 'none'
          });
        }
      }
    });
  }
});

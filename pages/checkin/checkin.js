const WEEKDAY_OPTIONS = [
  { label: '周日', value: 0 },
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 }
];

function formatDateTime(date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  const hours = `${date.getHours()}`.padStart(2, '0');
  const minutes = `${date.getMinutes()}`.padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

function sortPlans(plans) {
  return [...plans].sort((a, b) => b.createdAt - a.createdAt);
}

function formatWeekdays(weekdays) {
  return weekdays
    .map((value) => {
      const match = WEEKDAY_OPTIONS.find((item) => item.value === value);
      return match ? match.label : '';
    })
    .filter(Boolean)
    .join('、');
}

function isScheduledToday(weekdays) {
  const today = new Date().getDay();
  return weekdays.includes(today);
}

function decoratePlans(plans) {
  return sortPlans(plans).map((plan) => {
    const records = Array.isArray(plan.checkInRecords) ? plan.checkInRecords : [];
    const completedCount = typeof plan.completedCount === 'number' && !records.length ? plan.completedCount : records.length;
    const today = formatDateTime(new Date()).slice(0, 10);
    const todayCount = records.filter((record) => record.slice(0, 10) === today).length;
    const scheduledToday = isScheduledToday(plan.weekdays);
    let inkLevel = 1;
    if (completedCount >= 3) {
      inkLevel = 2;
    }
    if (completedCount >= 6) {
      inkLevel = 3;
    }
    if (completedCount >= 10) {
      inkLevel = 4;
    }
    if (completedCount >= 15) {
      inkLevel = 5;
    }

    const progressPercent = plan.targetEnabled && plan.targetCount > 0
      ? Math.min(Math.round((completedCount / plan.targetCount) * 100), 100)
      : 0;

    return {
      ...plan,
      completedCount,
      displayWeekdays: formatWeekdays(plan.weekdays),
      nextCount: completedCount + 1,
      remainingCount: plan.targetEnabled ? Math.max(plan.targetCount - completedCount, 0) : 0,
      todayCount,
      dailyMax: plan.dailyMax || 1,
      scheduledToday,
      canCheckIn: scheduledToday && todayCount < (plan.dailyMax || 1),
      inkLevel,
      goalText: plan.targetEnabled ? `还差 ${Math.max(plan.targetCount - completedCount, 0)} 次` : '自由打卡',
      scheduleStateText: scheduledToday ? '今天是计划日' : '今天不是计划日',
      todayDoneText: todayCount > 0 ? '今日已完成' : '今日未完成',
      progressPercent,
      progressText: plan.targetEnabled ? `已完成 ${progressPercent}%` : `已完成 ${completedCount} 次`
    };
  });
}

function buildWeekdayOptions(selectedWeekdays) {
  return WEEKDAY_OPTIONS.map((item) => ({
    ...item,
    selected: selectedWeekdays.includes(item.value)
  }));
}

function stripPlan(plan) {
  return {
    id: plan.id,
    title: plan.title,
    time: plan.time,
    weekdays: plan.weekdays,
    targetEnabled: plan.targetEnabled,
    targetCount: plan.targetCount,
    completedCount: plan.completedCount,
    dailyMax: plan.dailyMax,
    checkInRecords: Array.isArray(plan.checkInRecords) ? plan.checkInRecords : [],
    lastCheckInAt: plan.lastCheckInAt,
    createdAt: plan.createdAt
  };
}

Page({
  data: {
    weekdayOptions: buildWeekdayOptions([1, 2, 3, 4, 5]),
    plans: [],
    showCreateForm: false,
    expandedPlanId: '',
    editingPlanId: '',
    form: {
      title: '',
      time: '20:00',
      weekdays: [1, 2, 3, 4, 5],
      targetEnabled: false,
      targetCount: '',
      dailyMax: '1'
    }
  },

  onLoad() {
    this.loadPlans();
  },

  onShow() {
    this.loadPlans();
  },

  loadPlans() {
    const plans = decoratePlans(wx.getStorageSync('checkinPlans') || []);
    this.setData({ plans });
  },

  savePlans(plans) {
    const sortedPlans = sortPlans(plans.map(stripPlan));
    wx.setStorageSync('checkinPlans', sortedPlans);
    this.setData({ plans: decoratePlans(sortedPlans) });
  },

  handleTitleInput(event) {
    this.setData({
      'form.title': event.detail.value
    });
  },

  handleTimeChange(event) {
    this.setData({
      'form.time': event.detail.value
    });
  },

  toggleWeekday(event) {
    const value = Number(event.currentTarget.dataset.value);
    const current = [...this.data.form.weekdays];
    const exists = current.includes(value);
    const weekdays = exists ? current.filter((item) => item !== value) : [...current, value].sort((a, b) => a - b);

    this.setData({
      'form.weekdays': weekdays,
      weekdayOptions: buildWeekdayOptions(weekdays)
    });
  },

  handleTargetSwitch(event) {
    const enabled = event.detail.value;
    this.setData({
      'form.targetEnabled': enabled,
      'form.targetCount': enabled ? this.data.form.targetCount : ''
    });
  },

  handleTargetCountInput(event) {
    this.setData({
      'form.targetCount': event.detail.value.replace(/[^\d]/g, '')
    });
  },

  handleDailyMaxInput(event) {
    this.setData({
      'form.dailyMax': event.detail.value.replace(/[^\d]/g, '')
    });
  },

  toggleCreateForm() {
    this.setData({
      showCreateForm: !this.data.showCreateForm
    });
  },

  handleAddPlan() {
    const { title, time, weekdays, targetEnabled, targetCount, dailyMax } = this.data.form;
    const isEditing = Boolean(this.data.editingPlanId);

    if (!title.trim()) {
      wx.showToast({
        title: '请输入打卡任务',
        icon: 'none'
      });
      return;
    }

    if (!weekdays.length) {
      wx.showToast({
        title: '至少选择一天',
        icon: 'none'
      });
      return;
    }

    if (targetEnabled && (!targetCount || Number(targetCount) <= 0)) {
      wx.showToast({
        title: '请输入目标次数',
        icon: 'none'
      });
      return;
    }

    if (!dailyMax || Number(dailyMax) <= 0) {
      wx.showToast({
        title: '请输入每天最多次数',
        icon: 'none'
      });
      return;
    }

    const plan = {
      id: this.data.editingPlanId || `${Date.now()}`,
      title: title.trim(),
      time,
      weekdays,
      targetEnabled,
      targetCount: targetEnabled ? Number(targetCount) : 0,
      dailyMax: Number(dailyMax),
      completedCount: 0,
      checkInRecords: [],
      lastCheckInAt: '',
      createdAt: Date.now()
    };

    const existingPlan = this.data.plans.find((item) => item.id === this.data.editingPlanId);
    if (existingPlan) {
      plan.checkInRecords = Array.isArray(existingPlan.checkInRecords) ? existingPlan.checkInRecords : [];
      plan.completedCount = existingPlan.completedCount || 0;
      plan.lastCheckInAt = existingPlan.lastCheckInAt || '';
      plan.createdAt = existingPlan.createdAt || Date.now();
    }

    const nextPlans = this.data.editingPlanId
      ? this.data.plans.map((item) => (item.id === this.data.editingPlanId ? plan : item))
      : [plan, ...this.data.plans];

    this.savePlans(nextPlans);
    this.setData({
      weekdayOptions: buildWeekdayOptions([1, 2, 3, 4, 5]),
      showCreateForm: false,
      editingPlanId: '',
      form: {
        title: '',
        time: '20:00',
        weekdays: [1, 2, 3, 4, 5],
        targetEnabled: false,
        targetCount: '',
        dailyMax: '1'
      }
    });

    wx.showToast({
      title: isEditing ? '已更新计划' : '已创建计划',
      icon: 'success'
    });
  },

  handleCheckIn(event) {
    const { id } = event.currentTarget.dataset;
    let blocked = false;
    let blockedBySchedule = false;
    const nowText = formatDateTime(new Date());
    const today = nowText.slice(0, 10);
    const plans = this.data.plans.map((plan) => {
      if (plan.id !== id) {
        return plan;
      }

      if (!isScheduledToday(plan.weekdays)) {
        blockedBySchedule = true;
        return plan;
      }

      const records = Array.isArray(plan.checkInRecords) ? [...plan.checkInRecords] : [];
      const todayCount = records.filter((record) => record.slice(0, 10) === today).length;
      const dailyMax = plan.dailyMax || 1;

      if (todayCount >= dailyMax) {
        blocked = true;
        return plan;
      }

      return {
        ...plan,
        completedCount: plan.completedCount + 1,
        checkInRecords: [...records, nowText],
        lastCheckInAt: nowText
      };
    });

    if (blockedBySchedule) {
      wx.showToast({
        title: '今天不是计划日',
        icon: 'none'
      });
      return;
    }

    if (blocked) {
      wx.showToast({
        title: '今天已达上限',
        icon: 'none'
      });
      return;
    }

    this.savePlans(plans);

    wx.showToast({
      title: '打卡成功',
      icon: 'success'
    });
  },

  handleDeletePlan(event) {
    const { id } = event.currentTarget.dataset;
    wx.showModal({
      title: '删除计划',
      content: '删除后这条打卡计划和记录会一起移除，确定继续吗？',
      success: (result) => {
        if (!result.confirm) {
          return;
        }

        const plans = this.data.plans.filter((plan) => plan.id !== id);
        this.savePlans(plans);

        wx.showToast({
          title: '已删除',
          icon: 'success'
        });
      }
    });
  },

  togglePlanDetail(event) {
    const { id } = event.currentTarget.dataset;
    this.setData({
      expandedPlanId: this.data.expandedPlanId === id ? '' : id
    });
  },

  handleEditPlan(event) {
    const { id } = event.currentTarget.dataset;
    const plan = this.data.plans.find((item) => item.id === id);
    if (!plan) {
      return;
    }

    this.setData({
      editingPlanId: id,
      showCreateForm: true,
      expandedPlanId: id,
      weekdayOptions: buildWeekdayOptions(plan.weekdays),
      form: {
        title: plan.title,
        time: plan.time,
        weekdays: plan.weekdays,
        targetEnabled: plan.targetEnabled,
        targetCount: plan.targetEnabled ? `${plan.targetCount}` : '',
        dailyMax: `${plan.dailyMax || 1}`
      }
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

  goToSettingsPage() {
    wx.redirectTo({
      url: '/pages/settings/settings'
    });
  }
});

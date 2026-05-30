const TASK_STORAGE_KEY = 'todoTasks';
const TASK_HISTORY_STORAGE_KEY = 'todoTaskHistory';
const ANNOUNCEMENT_READ_STORAGE_KEY = 'announcementLastReadAt';
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

const PRIORITY_OPTIONS = [
  { label: '低', value: 'low' },
  { label: '中', value: 'medium' },
  { label: '高', value: 'high' }
];

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
const PRIORITY_ORDER = {
  high: 3,
  medium: 2,
  low: 1
};
const PRIORITY_LABEL_MAP = {
  low: '低优先级',
  medium: '中优先级',
  high: '高优先级'
};
const FILTER_OPTIONS = [
  { label: '全部', value: 'all' },
  { label: '进行中', value: 'active' },
  { label: '已完成', value: 'done' }
];
const CALENDAR_VIEW_OPTIONS = [
  { label: '月', value: 'month' },
  { label: '周', value: 'week' }
];

function padNumber(value) {
  return `${value}`.padStart(2, '0');
}

function formatDate(date) {
  return `${date.getFullYear()}-${padNumber(date.getMonth() + 1)}-${padNumber(date.getDate())}`;
}

function formatTime(date) {
  return `${padNumber(date.getHours())}:${padNumber(date.getMinutes())}`;
}

function formatDateTime(date) {
  return `${formatDate(date)} ${formatTime(date)}`;
}

function parseDateString(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function parseTaskDateTime(dueDate, dueTime = '') {
  const [year, month, day] = dueDate.split('-').map(Number);

  if (!dueTime) {
    return new Date(year, month - 1, day, 23, 59, 0, 0);
  }

  const [hours, minutes] = dueTime.split(':').map(Number);
  return new Date(year, month - 1, day, hours || 0, minutes || 0, 0, 0);
}

function formatMonthDay(dateString) {
  if (!dateString) {
    return '';
  }

  const [, month, day] = dateString.split('-');
  return `${Number(month)}月${Number(day)}日`;
}

function getMonthDays(year, month) {
  return new Date(year, month, 0).getDate();
}

function shiftDate(dateString, offsetDays) {
  const date = parseDateString(dateString);
  date.setDate(date.getDate() + offsetDays);
  return formatDate(date);
}

function getWeekStart(dateString) {
  const date = parseDateString(dateString);
  const day = date.getDay();
  date.setDate(date.getDate() - day);
  return formatDate(date);
}

function getWeekRangeLabel(startDateString) {
  const endDateString = shiftDate(startDateString, 6);
  return `${formatMonthDay(startDateString)} - ${formatMonthDay(endDateString)}`;
}

function getDaysUntil(dueDate) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dueDate}T00:00:00`);
  return Math.floor((target - today) / ONE_DAY_MS);
}

function getDueDateTimeText(task) {
  return task.dueTime
    ? `${formatMonthDay(task.dueDate)} ${task.dueTime}`
    : `${formatMonthDay(task.dueDate)} 全天`;
}

function getTimeDiffText(task) {
  const targetTime = parseTaskDateTime(task.dueDate, task.dueTime);
  const diff = targetTime.getTime() - Date.now();

  if (diff <= 0) {
    return '已到期';
  }

  if (!task.dueTime) {
    const days = Math.ceil(diff / ONE_DAY_MS);
    if (days <= 1) {
      return '今天截止';
    }
    return `${days}天后截止`;
  }

  const totalMinutes = Math.floor(diff / (60 * 1000));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return `${days}天${hours}小时后截止`;
  }

  if (hours > 0) {
    return `${hours}小时${minutes}分钟后截止`;
  }

  return `${Math.max(minutes, 1)}分钟后截止`;
}

function getTaskTone(task) {
  const dueAt = parseTaskDateTime(task.dueDate, task.dueTime);
  const diff = dueAt.getTime() - Date.now();
  const priorityScore = PRIORITY_ORDER[task.priority] || 1;

  if (task.completed) {
    return {
      tone: 'done',
      toneText: '已完成'
    };
  }

  if (priorityScore === 3 && diff <= 2 * ONE_DAY_MS) {
    return {
      tone: 'critical',
      toneText: '红色 | 最急最重'
    };
  }

  if (
    (priorityScore === 3 && diff <= 7 * ONE_DAY_MS) ||
    (priorityScore === 2 && diff <= 3 * ONE_DAY_MS) ||
    diff <= ONE_DAY_MS
  ) {
    return {
      tone: 'warning',
      toneText: '橙色 | 近期关注'
    };
  }

  return {
    tone: 'calm',
    toneText: '黄色 | 从容安排'
  };
}

function normalizeTask(task = {}) {
  const dueDate = task.dueDate || formatDate(new Date());
  const dueTime = task.dueTime || '';
  const completed = Boolean(task.completed);
  const completedAt = completed ? Number(task.completedAt || task.updatedAt || task.createdAt || Date.now()) : 0;

  return {
    id: task.id || `${Date.now()}`,
    title: task.title || '',
    detail: task.detail || '',
    dueDate,
    dueTime,
    priority: task.priority || 'medium',
    completed,
    completedAt,
    createdAt: Number(task.createdAt || Date.now())
  };
}

function stripTask(task) {
  const normalizedTask = normalizeTask(task);
  return {
    id: normalizedTask.id,
    title: normalizedTask.title,
    detail: normalizedTask.detail,
    dueDate: normalizedTask.dueDate,
    dueTime: normalizedTask.dueTime,
    priority: normalizedTask.priority,
    completed: normalizedTask.completed,
    completedAt: normalizedTask.completedAt,
    createdAt: normalizedTask.createdAt
  };
}

function decorateTask(task) {
  const completed = Boolean(task.completed);
  const daysUntil = getDaysUntil(task.dueDate);
  const { tone, toneText } = getTaskTone(task);
  let deadlineText = getTimeDiffText(task);

  if (completed) {
    deadlineText = task.completedAt ? `完成于 ${formatDateTime(new Date(task.completedAt))}` : '已完成';
  }

  return {
    ...task,
    completed,
    priorityText: PRIORITY_LABEL_MAP[task.priority],
    tone,
    toneText,
    daysUntil,
    deadlineText,
    shortDate: formatMonthDay(task.dueDate),
    dueDateTimeText: getDueDateTimeText(task),
    timeDisplayText: task.dueTime || '全天'
  };
}

function sortTasks(tasks, mode = 'date') {
  return [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) {
      return Number(a.completed) - Number(b.completed);
    }

    if (mode === 'priority') {
      const priorityCompare = (PRIORITY_ORDER[b.priority] || 1) - (PRIORITY_ORDER[a.priority] || 1);
      if (priorityCompare !== 0) {
        return priorityCompare;
      }
    }

    const dueAtCompare =
      parseTaskDateTime(a.dueDate, a.dueTime).getTime() - parseTaskDateTime(b.dueDate, b.dueTime).getTime();
    if (dueAtCompare !== 0) {
      return dueAtCompare;
    }

    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}

function buildSummary(tasks) {
  const today = formatDate(new Date());
  return {
    total: tasks.length,
    active: tasks.filter((task) => !task.completed).length,
    done: tasks.filter((task) => task.completed).length,
    dueToday: tasks.filter((task) => !task.completed && task.dueDate === today).length,
    overdue: tasks.filter((task) => !task.completed && parseTaskDateTime(task.dueDate, task.dueTime).getTime() < Date.now()).length
  };
}

function buildCalendarCell({ key, day, isCurrentMonth, isToday, isSelected, date, tasks }) {
  const previewTasks = tasks.slice(0, 2).map((task) => ({
    id: task.id,
    title: task.title,
    tone: task.tone
  }));

  return {
    key,
    day,
    isCurrentMonth,
    isToday,
    isSelected,
    date,
    tasks,
    previewTasks,
    extraTaskCount: Math.max(tasks.length - previewTasks.length, 0)
  };
}

function formatAnnouncementTime(timestamp) {
  if (!timestamp) {
    return '';
  }

  const date = new Date(timestamp);
  return `${date.getFullYear()}-${padNumber(date.getMonth() + 1)}-${padNumber(date.getDate())}`;
}

function mapAnnouncement(item = {}) {
  const priorityTextMap = {
    top: '置顶公告',
    important: '重要公告',
    normal: '最新公告'
  };

  return {
    ...item,
    publishText: formatAnnouncementTime(item.publishedAt),
    priorityText: priorityTextMap[item.priority] || '最新公告'
  };
}

Page({
  data: {
    form: {
      title: '',
      detail: '',
      dueDate: '',
      dueTime: '',
      priority: 'medium'
    },
    minDate: formatDate(new Date()),
    priorityOptions: PRIORITY_OPTIONS,
    filterOptions: FILTER_OPTIONS,
    calendarViewOptions: CALENDAR_VIEW_OPTIONS,
    weekdays: WEEKDAYS,
    tasks: [],
    rawTasks: [],
    visibleTasks: [],
    historyCount: 0,
    calendarDays: [],
    selectedDateTasks: [],
    summary: {
      total: 0,
      active: 0,
      done: 0,
      dueToday: 0,
      overdue: 0
    },
    sortMode: 'date',
    filterMode: 'all',
    calendarView: 'month',
    currentYear: 0,
    currentMonth: 0,
    currentViewDate: formatDate(new Date()),
    calendarTitle: '月历视图',
    currentPeriodLabel: '',
    selectedDate: formatDate(new Date()),
    selectedDateLabel: formatMonthDay(formatDate(new Date())),
    showTaskForm: false,
    activeHomeSection: 'overview',
    cloudReady: false,
    announcementLoading: false,
    announcementError: '',
    latestAnnouncement: null,
    hasUnreadAnnouncement: false
  },

  onLoad() {
    const now = new Date();
    const today = formatDate(now);
    const app = getApp();
    const cloudReady = Boolean(app && app.globalData && app.globalData.cloudAvailable);

    this.setData(
      {
        currentYear: now.getFullYear(),
        currentMonth: now.getMonth() + 1,
        currentViewDate: today,
        calendarTitle: '月历视图',
        currentPeriodLabel: `${now.getFullYear()}年${now.getMonth() + 1}月`,
        'form.dueDate': today,
        cloudReady
      },
      () => {
        this.loadTasks();
        this.loadAnnouncements();
      }
    );
  },

  onShow() {
    this.loadTasks();
    this.loadAnnouncements();
  },

  async loadAnnouncements() {
    if (!this.data.cloudReady) {
      this.setData({
        latestAnnouncement: null,
        announcementError: '云环境未开启，公告暂不可用'
      });
      return;
    }

    this.setData({
      announcementLoading: true,
      announcementError: ''
    });

    try {
      const result = await wx.cloud.callFunction({
        name: 'announcement',
        data: {
          action: 'listPublished',
          limit: 1
        }
      });

      const announcements = ((result.result && result.result.announcements) || []).map(mapAnnouncement);
      const latestAnnouncement = announcements[0] || null;
      const lastReadAt = Number(wx.getStorageSync(ANNOUNCEMENT_READ_STORAGE_KEY) || 0);
      this.setData({
        latestAnnouncement,
        hasUnreadAnnouncement: Boolean(latestAnnouncement && latestAnnouncement.publishedAt > lastReadAt),
        announcementError: ''
      });
    } catch (error) {
      console.warn('loadAnnouncements failed:', error);
      this.setData({
        latestAnnouncement: null,
        hasUnreadAnnouncement: false,
        announcementError: '公告读取失败，请确认公告云函数已部署'
      });
    } finally {
      this.setData({
        announcementLoading: false
      });
    }
  },

  loadTasks() {
    const rawTasks = wx.getStorageSync(TASK_STORAGE_KEY) || [];
    const historyTasks = wx.getStorageSync(TASK_HISTORY_STORAGE_KEY) || [];
    const { activeTasks, visibleCompletedTasks, archivedHistory } = this.cleanupCompletedTasks(rawTasks, historyTasks);

    this.refreshView([...activeTasks, ...visibleCompletedTasks], archivedHistory);
  },

  saveTasks(tasks, historyTasks = wx.getStorageSync(TASK_HISTORY_STORAGE_KEY) || []) {
    const normalizedTasks = tasks.map(stripTask);
    const normalizedHistory = historyTasks.map(stripTask);
    wx.setStorageSync(TASK_STORAGE_KEY, normalizedTasks);
    wx.setStorageSync(TASK_HISTORY_STORAGE_KEY, normalizedHistory);
    this.refreshView(normalizedTasks, normalizedHistory);
  },

  cleanupCompletedTasks(rawTasks = [], historyTasks = []) {
    const now = Date.now();
    const normalizedTasks = rawTasks.map(stripTask);
    const normalizedHistory = historyTasks.map(stripTask);
    const activeTasks = [];
    const visibleCompletedTasks = [];
    const archivedHistory = [...normalizedHistory];
    const historyIds = new Set(archivedHistory.map((task) => task.id));

    normalizedTasks.forEach((task) => {
      if (!task.completed) {
        activeTasks.push(task);
        return;
      }

      const completedAt = Number(task.completedAt || now);
      const archivedTask = {
        ...task,
        completedAt
      };

      if (!historyIds.has(task.id)) {
        archivedHistory.push(archivedTask);
        historyIds.add(task.id);
      }

      if (now - completedAt < ONE_DAY_MS) {
        visibleCompletedTasks.push(archivedTask);
      }
    });

    if (
      normalizedTasks.length !== activeTasks.length + visibleCompletedTasks.length ||
      normalizedHistory.length !== archivedHistory.length
    ) {
      wx.setStorageSync(TASK_STORAGE_KEY, [...activeTasks, ...visibleCompletedTasks]);
      wx.setStorageSync(TASK_HISTORY_STORAGE_KEY, archivedHistory);
    }

    return {
      activeTasks,
      visibleCompletedTasks,
      archivedHistory
    };
  },

  refreshView(rawTasks, historyTasks = []) {
    const normalizedRawTasks = rawTasks.map(stripTask);
    const decoratedTasks = sortTasks(normalizedRawTasks, this.data.sortMode).map(decorateTask);
    const visibleTasks = this.getVisibleTasks(decoratedTasks, this.data.filterMode);
    const summary = buildSummary(decoratedTasks);

    this.setData({
      rawTasks: normalizedRawTasks,
      tasks: decoratedTasks,
      visibleTasks,
      historyCount: historyTasks.length,
      summary,
      selectedDateLabel: formatMonthDay(this.data.selectedDate)
    });
    this.buildCalendar();
    this.updateSelectedDateTasks();
  },

  getVisibleTasks(tasks, filterMode) {
    if (filterMode === 'active') {
      return tasks.filter((task) => !task.completed);
    }

    if (filterMode === 'done') {
      return tasks.filter((task) => task.completed);
    }

    return tasks;
  },

  updateSelectedDateTasks() {
    const selectedDateTasks = this.data.tasks.filter((task) => task.dueDate === this.data.selectedDate);
    this.setData({ selectedDateTasks });
  },

  handleSortModeChange(event) {
    const { mode } = event.currentTarget.dataset;
    if (mode === this.data.sortMode) {
      return;
    }

    this.setData({ sortMode: mode }, () => this.refreshView(this.data.rawTasks, wx.getStorageSync(TASK_HISTORY_STORAGE_KEY) || []));
  },

  handleFilterModeChange(event) {
    const { mode } = event.currentTarget.dataset;
    if (mode === this.data.filterMode) {
      return;
    }

    this.setData({
      filterMode: mode,
      visibleTasks: this.getVisibleTasks(this.data.tasks, mode)
    });
  },

  handleCalendarViewChange(event) {
    const { view } = event.currentTarget.dataset;
    if (view === this.data.calendarView) {
      return;
    }

    this.setData(
      {
        calendarView: view,
        calendarTitle: view === 'week' ? '周视图' : '月历视图',
        currentViewDate: this.data.selectedDate
      },
      () => this.buildCalendar()
    );
  },

  handleHomeSectionChange(event) {
    const { section } = event.currentTarget.dataset;

    if (!section || section === this.data.activeHomeSection) {
      return;
    }

    this.setData({
      activeHomeSection: section
    });
  },

  toggleTaskForm() {
    this.setData({
      showTaskForm: !this.data.showTaskForm
    });
  },

  handleTitleInput(event) {
    this.setData({
      'form.title': event.detail.value
    });
  },

  handleDateChange(event) {
    this.setData({
      'form.dueDate': event.detail.value
    });
  },

  handleTimeChange(event) {
    this.setData({
      'form.dueTime': event.detail.value
    });
  },

  clearTimeSelection() {
    this.setData({
      'form.dueTime': ''
    });
  },

  handleDetailInput(event) {
    this.setData({
      'form.detail': event.detail.value
    });
  },

  handlePriorityChange(event) {
    this.setData({
      'form.priority': event.currentTarget.dataset.value
    });
  },

  toggleTaskDetail(event) {
    const { id } = event.currentTarget.dataset;
    const tasks = this.data.tasks.map((task) => (
      task.id === id
        ? { ...task, expanded: !task.expanded }
        : task
    ));

    this.setData({
      tasks,
      visibleTasks: this.getVisibleTasks(tasks, this.data.filterMode),
      selectedDateTasks: tasks.filter((task) => task.dueDate === this.data.selectedDate)
    });
  },

  toggleTaskDone(event) {
    const { id } = event.currentTarget.dataset;
    const now = Date.now();
    const tasks = this.data.rawTasks.map((task) => {
      if (task.id !== id) {
        return task;
      }

      const completed = !task.completed;
      return {
        ...task,
        completed,
        completedAt: completed ? now : 0
      };
    });

    this.saveTasks(tasks, wx.getStorageSync(TASK_HISTORY_STORAGE_KEY) || []);
    wx.showToast({
      title: '状态已更新',
      icon: 'success'
    });
  },

  handleAddTask() {
    const { title, detail, dueDate, dueTime, priority } = this.data.form;

    if (!title.trim()) {
      wx.showToast({
        title: '请输入待办内容',
        icon: 'none'
      });
      return;
    }

    if (!dueDate) {
      wx.showToast({
        title: '请选择截止日期',
        icon: 'none'
      });
      return;
    }

    const task = {
      id: `${Date.now()}`,
      title: title.trim(),
      detail: detail.trim(),
      dueDate,
      dueTime,
      priority,
      completed: false,
      completedAt: 0,
      createdAt: Date.now()
    };

    const tasks = [task, ...this.data.rawTasks];
    this.saveTasks(tasks);
    this.setData({
      showTaskForm: false,
      currentYear: Number(dueDate.slice(0, 4)),
      currentMonth: Number(dueDate.slice(5, 7)),
      currentViewDate: dueDate,
      selectedDate: dueDate,
      selectedDateLabel: formatMonthDay(dueDate),
      form: {
        title: '',
        detail: '',
        dueDate: formatDate(new Date()),
        dueTime: '',
        priority: 'medium'
      }
    });
    this.buildCalendar();
    this.updateSelectedDateTasks();

    wx.showToast({
      title: '已加入日历',
      icon: 'success'
    });
  },

  handleDeleteTask(event) {
    const { id } = event.currentTarget.dataset;
    wx.showModal({
      title: '删除待办',
      content: '这条待办会被移除，确定继续吗？',
      success: (result) => {
        if (!result.confirm) {
          return;
        }

        const tasks = this.data.rawTasks.filter((task) => task.id !== id);
        const historyTasks = (wx.getStorageSync(TASK_HISTORY_STORAGE_KEY) || []).filter((task) => task.id !== id);
        this.saveTasks(tasks, historyTasks);
        wx.showToast({
          title: '已删除',
          icon: 'success'
        });
      }
    });
  },

  goToTaskHistoryPage() {
    wx.navigateTo({
      url: '/pages/task-history/task-history'
    });
  },

  goToAnnouncementPage() {
    if (this.data.latestAnnouncement && this.data.latestAnnouncement.publishedAt) {
      wx.setStorageSync(ANNOUNCEMENT_READ_STORAGE_KEY, this.data.latestAnnouncement.publishedAt);
      this.setData({
        hasUnreadAnnouncement: false
      });
    }

    wx.navigateTo({
      url: '/pages/announcements/announcements'
    });
  },

  goToCheckinPage() {
    wx.redirectTo({
      url: '/pages/checkin/checkin'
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
  },

  goToTodoPage() {},

  selectCalendarDay(event) {
    const { date } = event.currentTarget.dataset;
    if (!date) {
      return;
    }

    this.setData(
      {
        currentYear: Number(date.slice(0, 4)),
        currentMonth: Number(date.slice(5, 7)),
        currentViewDate: date,
        selectedDate: date,
        selectedDateLabel: formatMonthDay(date)
      },
      () => {
        this.buildCalendar();
        this.updateSelectedDateTasks();
      }
    );
  },

  goPrevMonth() {
    if (this.data.calendarView === 'week') {
      const currentViewDate = shiftDate(this.data.currentViewDate, -7);
      this.setData(
        {
          currentViewDate,
          currentYear: Number(currentViewDate.slice(0, 4)),
          currentMonth: Number(currentViewDate.slice(5, 7))
        },
        () => this.buildCalendar()
      );
      return;
    }

    let { currentYear, currentMonth } = this.data;
    currentMonth -= 1;
    if (currentMonth === 0) {
      currentMonth = 12;
      currentYear -= 1;
    }

    this.setData(
      {
        currentYear,
        currentMonth,
        currentViewDate: `${currentYear}-${padNumber(currentMonth)}-01`
      },
      () => this.buildCalendar()
    );
  },

  goNextMonth() {
    if (this.data.calendarView === 'week') {
      const currentViewDate = shiftDate(this.data.currentViewDate, 7);
      this.setData(
        {
          currentViewDate,
          currentYear: Number(currentViewDate.slice(0, 4)),
          currentMonth: Number(currentViewDate.slice(5, 7))
        },
        () => this.buildCalendar()
      );
      return;
    }

    let { currentYear, currentMonth } = this.data;
    currentMonth += 1;
    if (currentMonth === 13) {
      currentMonth = 1;
      currentYear += 1;
    }

    this.setData(
      {
        currentYear,
        currentMonth,
        currentViewDate: `${currentYear}-${padNumber(currentMonth)}-01`
      },
      () => this.buildCalendar()
    );
  },

  buildCalendar() {
    const { currentYear, currentMonth, tasks, selectedDate, calendarView, currentViewDate } = this.data;
    const activeTasks = tasks.filter((task) => !task.completed);
    const today = formatDate(new Date());
    const taskMap = activeTasks.reduce((accumulator, task) => {
      if (!accumulator[task.dueDate]) {
        accumulator[task.dueDate] = [];
      }
      accumulator[task.dueDate].push(task);
      return accumulator;
    }, {});

    if (calendarView === 'week') {
      const weekStart = getWeekStart(currentViewDate || selectedDate);
      const cells = [];

      for (let offset = 0; offset < 7; offset += 1) {
        const dateString = shiftDate(weekStart, offset);
        cells.push(buildCalendarCell({
          key: dateString,
          day: Number(dateString.slice(8, 10)),
          isCurrentMonth: true,
          isToday: dateString === today,
          isSelected: dateString === selectedDate,
          date: dateString,
          tasks: taskMap[dateString] || []
        }));
      }

      this.setData({
        calendarDays: cells,
        calendarTitle: '周视图',
        currentPeriodLabel: getWeekRangeLabel(weekStart)
      });
      return;
    }

    const firstDay = new Date(currentYear, currentMonth - 1, 1).getDay();
    const daysInMonth = getMonthDays(currentYear, currentMonth);
    const prevMonthDays = getMonthDays(currentYear, currentMonth - 1 <= 0 ? 12 : currentMonth - 1);
    const cells = [];

    for (let index = firstDay - 1; index >= 0; index -= 1) {
      const day = prevMonthDays - index;
      const prevMonth = currentMonth - 1 <= 0 ? 12 : currentMonth - 1;
      const prevYear = currentMonth - 1 <= 0 ? currentYear - 1 : currentYear;
      const dateString = `${prevYear}-${padNumber(prevMonth)}-${padNumber(day)}`;
      cells.push(buildCalendarCell({
        key: dateString,
        day,
        isCurrentMonth: false,
        isToday: dateString === today,
        isSelected: dateString === selectedDate,
        date: dateString,
        tasks: taskMap[dateString] || []
      }));
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateString = `${currentYear}-${padNumber(currentMonth)}-${padNumber(day)}`;
      cells.push(buildCalendarCell({
        key: dateString,
        day,
        isCurrentMonth: true,
        isToday: dateString === today,
        isSelected: dateString === selectedDate,
        date: dateString,
        tasks: taskMap[dateString] || []
      }));
    }

    const remaining = (7 - (cells.length % 7)) % 7;
    for (let day = 1; day <= remaining; day += 1) {
      const nextMonth = currentMonth + 1 >= 13 ? 1 : currentMonth + 1;
      const nextYear = currentMonth + 1 >= 13 ? currentYear + 1 : currentYear;
      const dateString = `${nextYear}-${padNumber(nextMonth)}-${padNumber(day)}`;
      cells.push(buildCalendarCell({
        key: dateString,
        day,
        isCurrentMonth: false,
        isToday: dateString === today,
        isSelected: dateString === selectedDate,
        date: dateString,
        tasks: taskMap[dateString] || []
      }));
    }

    this.setData({
      calendarDays: cells,
      calendarTitle: '月历视图',
      currentPeriodLabel: `${currentYear}年${currentMonth}月`
    });
  }
});

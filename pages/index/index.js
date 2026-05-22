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

function parseDateString(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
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
  return Math.floor((target - today) / (24 * 60 * 60 * 1000));
}

function getTaskTone(task) {
  const daysUntil = getDaysUntil(task.dueDate);
  const priorityScore = PRIORITY_ORDER[task.priority] || 1;

  if (!task.completed && priorityScore === 3 && daysUntil <= 2) {
    return {
      tone: 'critical',
      toneText: '红色 | 最急最重'
    };
  }

  if (!task.completed && ((priorityScore === 3 && daysUntil <= 7) || (priorityScore === 2 && daysUntil <= 3) || daysUntil <= 1)) {
    return {
      tone: 'warning',
      toneText: '橙色 | 近期关注'
    };
  }

  if (task.completed) {
    return {
      tone: 'done',
      toneText: '已完成'
    };
  }

  return {
    tone: 'calm',
    toneText: '黄色 | 从容安排'
  };
}

function decorateTask(task) {
  const daysUntil = getDaysUntil(task.dueDate);
  const { tone, toneText } = getTaskTone(task);
  const completed = Boolean(task.completed);

  let deadlineText = '今天截止';
  if (daysUntil > 0) {
    deadlineText = `${daysUntil} 天后截止`;
  } else if (daysUntil < 0) {
    deadlineText = `已逾期 ${Math.abs(daysUntil)} 天`;
  }

  if (completed) {
    deadlineText = '已完成';
  }

  return {
    ...task,
    completed,
    priorityText: PRIORITY_LABEL_MAP[task.priority],
    tone,
    toneText,
    daysUntil,
    deadlineText,
    shortDate: formatMonthDay(task.dueDate)
  };
}

function stripTask(task) {
  return {
    id: task.id,
    title: task.title,
    detail: task.detail || '',
    dueDate: task.dueDate,
    priority: task.priority,
    completed: Boolean(task.completed),
    createdAt: task.createdAt || Date.now()
  };
}

function sortTasks(tasks, mode = 'date') {
  return [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) {
      return Number(a.completed) - Number(b.completed);
    }

    if (mode === 'priority') {
      const priorityCompare = PRIORITY_ORDER[b.priority] - PRIORITY_ORDER[a.priority];
      if (priorityCompare !== 0) {
        return priorityCompare;
      }

      return a.dueDate.localeCompare(b.dueDate);
    }

    const dateCompare = a.dueDate.localeCompare(b.dueDate);
    if (dateCompare !== 0) {
      return dateCompare;
    }

    return PRIORITY_ORDER[b.priority] - PRIORITY_ORDER[a.priority];
  });
}

function buildSummary(tasks) {
  const today = formatDate(new Date());
  return {
    total: tasks.length,
    active: tasks.filter((task) => !task.completed).length,
    done: tasks.filter((task) => task.completed).length,
    dueToday: tasks.filter((task) => !task.completed && task.dueDate === today).length,
    overdue: tasks.filter((task) => !task.completed && task.dueDate < today).length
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

Page({
  data: {
    form: {
      title: '',
      detail: '',
      dueDate: '',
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
    showTaskForm: false
  },

  onLoad() {
    const now = new Date();
    const today = formatDate(now);
    this.setData(
      {
        currentYear: now.getFullYear(),
        currentMonth: now.getMonth() + 1,
        currentViewDate: today,
        calendarTitle: '月历视图',
        currentPeriodLabel: `${now.getFullYear()}年${now.getMonth() + 1}月`
      },
      () => {
        this.loadTasks();
      }
    );
  },

  onShow() {
    this.loadTasks();
  },

  loadTasks() {
    const rawTasks = (wx.getStorageSync('todoTasks') || []).map(stripTask);
    this.refreshView(rawTasks);
  },

  saveTasks(tasks) {
    const normalizedTasks = tasks.map(stripTask);
    wx.setStorageSync('todoTasks', normalizedTasks);
    this.refreshView(normalizedTasks);
  },

  refreshView(rawTasks) {
    const decoratedTasks = sortTasks(rawTasks, this.data.sortMode).map(decorateTask);
    const visibleTasks = this.getVisibleTasks(decoratedTasks, this.data.filterMode);
    const summary = buildSummary(decoratedTasks);
    this.setData({
      rawTasks,
      tasks: decoratedTasks,
      visibleTasks,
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

    this.setData({ sortMode: mode }, () => this.refreshView(this.data.rawTasks));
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

    this.setData({
      calendarView: view,
      calendarTitle: view === 'week' ? '周视图' : '月历视图',
      currentViewDate: this.data.selectedDate
    }, () => this.buildCalendar());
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
    const tasks = this.data.rawTasks.map((task) => (
      task.id === id
        ? { ...task, completed: !task.completed }
        : task
    ));

    this.saveTasks(tasks);
    wx.showToast({
      title: '状态已更新',
      icon: 'success'
    });
  },

  handleAddTask() {
    const { title, detail, dueDate, priority } = this.data.form;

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
      priority,
      completed: false,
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
        dueDate: '',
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
        this.saveTasks(tasks);
        wx.showToast({
          title: '已删除',
          icon: 'success'
        });
      }
    });
  },

  goToCheckinPage() {
    wx.redirectTo({
      url: '/pages/checkin/checkin'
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
      this.setData({
        currentViewDate,
        currentYear: Number(currentViewDate.slice(0, 4)),
        currentMonth: Number(currentViewDate.slice(5, 7))
      }, () => this.buildCalendar());
      return;
    }

    let { currentYear, currentMonth } = this.data;
    currentMonth -= 1;
    if (currentMonth === 0) {
      currentMonth = 12;
      currentYear -= 1;
    }

    this.setData({
      currentYear,
      currentMonth,
      currentViewDate: `${currentYear}-${padNumber(currentMonth)}-01`
    }, () => this.buildCalendar());
  },

  goNextMonth() {
    if (this.data.calendarView === 'week') {
      const currentViewDate = shiftDate(this.data.currentViewDate, 7);
      this.setData({
        currentViewDate,
        currentYear: Number(currentViewDate.slice(0, 4)),
        currentMonth: Number(currentViewDate.slice(5, 7))
      }, () => this.buildCalendar());
      return;
    }

    let { currentYear, currentMonth } = this.data;
    currentMonth += 1;
    if (currentMonth === 13) {
      currentMonth = 1;
      currentYear += 1;
    }

    this.setData({
      currentYear,
      currentMonth,
      currentViewDate: `${currentYear}-${padNumber(currentMonth)}-01`
    }, () => this.buildCalendar());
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

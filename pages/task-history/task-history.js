const TASK_STORAGE_KEY = 'todoTasks';
const TASK_HISTORY_STORAGE_KEY = 'todoTaskHistory';
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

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

function formatMonthDay(dateString) {
  if (!dateString) {
    return '';
  }

  const [, month, day] = dateString.split('-');
  return `${Number(month)}月${Number(day)}日`;
}

function normalizeTask(task = {}) {
  return {
    id: task.id || `${Date.now()}`,
    title: task.title || '',
    detail: task.detail || '',
    dueDate: task.dueDate || formatDate(new Date()),
    dueTime: task.dueTime || '',
    priority: task.priority || 'medium',
    completed: Boolean(task.completed),
    completedAt: Number(task.completedAt || 0),
    createdAt: Number(task.createdAt || Date.now())
  };
}

function getDueDateTimeText(task) {
  return task.dueTime
    ? `${formatMonthDay(task.dueDate)} ${task.dueTime}`
    : `${formatMonthDay(task.dueDate)} 全天`;
}

function syncHistoryStorage() {
  const tasks = (wx.getStorageSync(TASK_STORAGE_KEY) || []).map(normalizeTask);
  const history = (wx.getStorageSync(TASK_HISTORY_STORAGE_KEY) || []).map(normalizeTask);
  const historyIds = new Set(history.map((task) => task.id));
  const mergedHistory = [...history];
  const visibleCompletedTasks = [];
  const activeTasks = [];
  const now = Date.now();

  tasks.forEach((task) => {
    if (!task.completed) {
      activeTasks.push(task);
      return;
    }

    const nextTask = {
      ...task,
      completedAt: Number(task.completedAt || now)
    };

    if (!historyIds.has(nextTask.id)) {
      mergedHistory.push(nextTask);
      historyIds.add(nextTask.id);
    }

    if (now - nextTask.completedAt < ONE_DAY_MS) {
      visibleCompletedTasks.push(nextTask);
    }
  });

  wx.setStorageSync(TASK_STORAGE_KEY, [...activeTasks, ...visibleCompletedTasks]);
  wx.setStorageSync(TASK_HISTORY_STORAGE_KEY, mergedHistory);

  return mergedHistory;
}

Page({
  data: {
    historyTasks: []
  },

  onLoad() {
    this.loadHistoryTasks();
  },

  onShow() {
    this.loadHistoryTasks();
  },

  loadHistoryTasks() {
    const historyTasks = syncHistoryStorage()
      .sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0))
      .map((task) => ({
        ...task,
        dueDateTimeText: getDueDateTimeText(task),
        completedAtText: task.completedAt ? formatDateTime(new Date(task.completedAt)) : ''
      }));

    this.setData({ historyTasks });
  },

  goBack() {
    wx.navigateBack({
      delta: 1
    });
  }
});

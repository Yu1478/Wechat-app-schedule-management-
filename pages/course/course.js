const COURSE_STORAGE_KEY = 'courseScheduleSubjects';
const TERM_START_DATE_KEY = 'courseScheduleTermStartDate';
const TIME_ROW_HEIGHT = 72;
const IMPORT_MAX_WEEKS = 30;

const WEEKDAY_OPTIONS = [
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 },
  { label: '周日', value: 7 }
];

const WEEK_TYPE_OPTIONS = [
  { label: '全部周', value: 'all' },
  { label: '单周', value: 'odd' },
  { label: '双周', value: 'even' }
];

const START_HOURS = Array.from({ length: 14 }, (_, index) => index + 8);
const END_HOURS = Array.from({ length: 14 }, (_, index) => index + 9);
const WEEK_OPTIONS = Array.from({ length: IMPORT_MAX_WEEKS }, (_, index) => index + 1);

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function padNumber(value) {
  return `${value}`.padStart(2, '0');
}

function formatDate(date) {
  return `${date.getFullYear()}-${padNumber(date.getMonth() + 1)}-${padNumber(date.getDate())}`;
}

function parseDate(dateString) {
  const [year, month, day] = String(dateString).split('-').map(Number);
  return new Date(year, month - 1, day);
}

function addDays(date, offset) {
  const next = new Date(date);
  next.setDate(next.getDate() + offset);
  return next;
}

function getMonday(date) {
  const target = new Date(date);
  const day = target.getDay() || 7;
  target.setDate(target.getDate() - (day - 1));
  target.setHours(0, 0, 0, 0);
  return target;
}

function getTermMonday(termStartDate) {
  return getMonday(parseDate(termStartDate));
}

function getWeekStartDate(termStartDate, weekOffset) {
  return addDays(getTermMonday(termStartDate), weekOffset * 7);
}

function formatMonthDay(date) {
  return `${padNumber(date.getMonth() + 1)}/${padNumber(date.getDate())}`;
}

function formatHour(hour) {
  return `${padNumber(hour)}:00`;
}

function formatWeekRange(startWeek, endWeek) {
  if (startWeek === endWeek) {
    return `第 ${startWeek} 周`;
  }

  return `第 ${startWeek}-${endWeek} 周`;
}

function formatWeekLabel(weekNumber, weekStartDate) {
  const weekEndDate = addDays(weekStartDate, 6);
  return `第 ${weekNumber} 周 · ${formatMonthDay(weekStartDate)} - ${formatMonthDay(weekEndDate)}`;
}

function formatWeekdayLabel(weekday) {
  const match = WEEKDAY_OPTIONS.find((item) => item.value === Number(weekday));
  return match ? match.label : '';
}

function getWeekTypeLabel(weekType) {
  const match = WEEK_TYPE_OPTIONS.find((item) => item.value === weekType);
  return match ? match.label : '全部周';
}

function normalizeCourse(course) {
  const target = course || {};
  const startHour = Number(target.startHour || 8);
  const endHour = Number(target.endHour || Math.min(startHour + 1, 22));
  const startWeek = Number(target.startWeek || 1);
  const endWeek = Number(target.endWeek || startWeek);

  return {
    id: target.id || createId('course'),
    name: String(target.name || '').trim(),
    weekday: Number(target.weekday || 1),
    startHour,
    endHour: Math.max(endHour, startHour + 1),
    startWeek,
    endWeek: Math.max(endWeek, startWeek),
    weekType: target.weekType || 'all',
    location: String(target.location || '').trim(),
    teacher: String(target.teacher || '').trim(),
    notes: String(target.notes || '').trim(),
    createdAt: Number(target.createdAt || Date.now())
  };
}

function stripCourse(course) {
  const normalized = normalizeCourse(course);
  return {
    id: normalized.id,
    name: normalized.name,
    weekday: normalized.weekday,
    startHour: normalized.startHour,
    endHour: normalized.endHour,
    startWeek: normalized.startWeek,
    endWeek: normalized.endWeek,
    weekType: normalized.weekType,
    location: normalized.location,
    teacher: normalized.teacher,
    notes: normalized.notes,
    createdAt: normalized.createdAt
  };
}

function flattenStoredCourses(storageValue) {
  if (!Array.isArray(storageValue) || !storageValue.length) {
    return [];
  }

  if (storageValue[0] && Array.isArray(storageValue[0].sessions)) {
    const result = [];
    storageValue.forEach((subject) => {
      const subjectName = String(subject.name || '').trim();
      const subjectLocation = String(subject.location || '').trim();
      const subjectTeacher = String(subject.teacher || '').trim();
      const subjectNotes = String(subject.notes || '').trim();

      (subject.sessions || []).forEach((session) => {
        result.push(stripCourse({
          id: session.id,
          name: session.name || subjectName,
          weekday: session.weekday,
          startHour: session.startHour,
          endHour: session.endHour,
          startWeek: session.startWeek,
          endWeek: session.endWeek,
          weekType: session.weekType || 'all',
          location: session.location || subjectLocation,
          teacher: session.teacher || subjectTeacher,
          notes: session.notes || subjectNotes,
          createdAt: session.createdAt
        }));
      });
    });
    return result;
  }

  return storageValue.map(stripCourse);
}

function buildWeekdayPickerOptions(selectedValue) {
  return WEEKDAY_OPTIONS.map((item) => ({
    label: item.label,
    value: item.value,
    selected: item.value === selectedValue
  }));
}

function buildWeekTypePickerOptions(selectedValue) {
  return WEEK_TYPE_OPTIONS.map((item) => ({
    label: item.label,
    value: item.value,
    selected: item.value === selectedValue
  }));
}

function buildHourOptions(hours) {
  return hours.map((hour) => formatHour(hour));
}

function buildWeekOptions() {
  return WEEK_OPTIONS.map((week) => ({
    label: `第 ${week} 周`,
    value: week
  }));
}

function getPickerIndex(options, value) {
  const index = options.indexOf(value);
  return index >= 0 ? index : 0;
}

function getWeekOptionIndex(week) {
  return Math.max(Number(week) - 1, 0);
}

function buildDefaultForm() {
  return {
    name: '',
    location: '',
    teacher: '',
    notes: '',
    weekday: 1,
    weekType: 'all',
    startHourIndex: 0,
    endHourIndex: 1,
    startWeekIndex: 0,
    endWeekIndex: 15
  };
}

function isWeekTypeActive(weekType, weekNumber) {
  if (weekType === 'odd') {
    return weekNumber % 2 === 1;
  }

  if (weekType === 'even') {
    return weekNumber % 2 === 0;
  }

  return true;
}

function isCourseActive(course, weekNumber) {
  return weekNumber >= course.startWeek
    && weekNumber <= course.endWeek
    && isWeekTypeActive(course.weekType, weekNumber);
}

function decorateCourse(course) {
  const normalized = normalizeCourse(course);
  return {
    ...normalized,
    weekdayLabel: formatWeekdayLabel(normalized.weekday),
    timeText: `${formatHour(normalized.startHour)} - ${formatHour(normalized.endHour)}`,
    weekText: `${formatWeekRange(normalized.startWeek, normalized.endWeek)} · ${getWeekTypeLabel(normalized.weekType)}`
  };
}

function groupCourses(courses) {
  const map = {};
  courses
    .map(decorateCourse)
    .sort((a, b) => {
      if (a.name !== b.name) return a.name.localeCompare(b.name);
      if (a.weekday !== b.weekday) return a.weekday - b.weekday;
      if (a.startHour !== b.startHour) return a.startHour - b.startHour;
      return (b.createdAt || 0) - (a.createdAt || 0);
    })
    .forEach((course) => {
      const key = course.name || '未命名课程';
      if (!map[key]) {
        map[key] = {
          name: key,
          teacher: course.teacher,
          location: course.location,
          notes: course.notes,
          sessions: []
        };
      }

      if (!map[key].teacher && course.teacher) {
        map[key].teacher = course.teacher;
      }
      if (!map[key].location && course.location) {
        map[key].location = course.location;
      }
      if (!map[key].notes && course.notes) {
        map[key].notes = course.notes;
      }

      map[key].sessions.push(course);
    });

  return Object.keys(map).map((key) => ({
    id: key,
    name: map[key].name,
    teacher: map[key].teacher,
    location: map[key].location,
    notes: map[key].notes,
    sessionCount: map[key].sessions.length,
    sessions: map[key].sessions
  }));
}

function buildWeekColumns(courses, weekNumber, weekStartDate) {
  const normalizedCourses = courses.map(decorateCourse);

  return WEEKDAY_OPTIONS.map((day, index) => {
    const date = addDays(weekStartDate, index);
    const sessions = normalizedCourses
      .filter((course) => course.weekday === day.value && isCourseActive(course, weekNumber))
      .sort((a, b) => a.startHour - b.startHour || a.endHour - b.endHour)
      .map((course) => ({
        ...course,
        top: (course.startHour - START_HOURS[0]) * TIME_ROW_HEIGHT,
        height: Math.max((course.endHour - course.startHour) * TIME_ROW_HEIGHT, TIME_ROW_HEIGHT)
      }));

    return {
      label: day.label,
      value: day.value,
      dateText: formatMonthDay(date),
      fullDateText: formatDate(date),
      sessions
    };
  });
}

function buildSessionDetail(course, currentWeekNumber) {
  const target = decorateCourse(course);
  return {
    ...target,
    currentWeekNumber,
    location: target.location || '地点待补充',
    teacher: target.teacher || '教师待补充'
  };
}

function normalizeImportText(value) {
  return String(value || '')
    .replace(/\r/g, '')
    .replace(/\uFF1A/g, ':')
    .replace(/\uFF08/g, '(')
    .replace(/\uFF09/g, ')')
    .replace(/\uFF0C/g, ',')
    .replace(/\uFF1B/g, ';')
    .replace(/\u3001/g, ',')
    .trim();
}

function parseWeekdayValue(raw) {
  const value = normalizeImportText(raw).replace(/\s+/g, '');
  if (/^(1|周一|星期一|礼拜一)$/.test(value)) return 1;
  if (/^(2|周二|星期二|礼拜二)$/.test(value)) return 2;
  if (/^(3|周三|星期三|礼拜三)$/.test(value)) return 3;
  if (/^(4|周四|星期四|礼拜四)$/.test(value)) return 4;
  if (/^(5|周五|星期五|礼拜五)$/.test(value)) return 5;
  if (/^(6|周六|星期六|礼拜六)$/.test(value)) return 6;
  if (/^(7|周日|周天|星期日|星期天|礼拜日|礼拜天)$/.test(value)) return 7;
  return 0;
}

function parseHourRange(raw) {
  const value = normalizeImportText(raw);
  const match = value.match(/(\d{1,2})(?::\d{2})?\s*[-~到至]\s*(\d{1,2})(?::\d{2})?/);
  if (!match) {
    return null;
  }

  const startHour = Number(match[1]);
  const endHour = Number(match[2]);
  if (!startHour || !endHour || endHour <= startHour) {
    return null;
  }

  return { startHour, endHour };
}

function parseSectionRange(raw) {
  const value = normalizeImportText(raw).replace(/\s+/g, '');
  const match = value.match(/第?(\d{1,2})\s*[-~到至]\s*(\d{1,2})节/);
  if (!match) {
    return null;
  }

  const startSection = Number(match[1]);
  const endSection = Number(match[2]);
  const startHour = startSection + 7;
  const endHour = endSection + 8;
  if (endHour <= startHour) {
    return null;
  }

  return { startHour, endHour };
}

function parseWeekType(raw) {
  const value = normalizeImportText(raw);
  if (value.includes('单周')) return 'odd';
  if (value.includes('双周')) return 'even';
  return 'all';
}

function parseWeekRange(raw) {
  const value = normalizeImportText(raw).replace(/\s+/g, '');
  const rangeMatch = value.match(/第?(\d{1,2})\s*[-~到至]\s*(\d{1,2})周?/);
  if (rangeMatch) {
    const startWeek = Number(rangeMatch[1]);
    const endWeek = Number(rangeMatch[2]);
    return {
      startWeek,
      endWeek: Math.min(Math.max(endWeek, startWeek), IMPORT_MAX_WEEKS),
      weekType: parseWeekType(value)
    };
  }

  const singleMatch = value.match(/第?(\d{1,2})周?/);
  if (singleMatch && value.includes('周')) {
    const week = Number(singleMatch[1]);
    return {
      startWeek: week,
      endWeek: Math.min(week, IMPORT_MAX_WEEKS),
      weekType: parseWeekType(value)
    };
  }

  return null;
}

function extractLabelValue(block, labels) {
  const lines = normalizeImportText(block).split('\n').map((line) => line.trim()).filter(Boolean);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    for (let labelIndex = 0; labelIndex < labels.length; labelIndex += 1) {
      const label = labels[labelIndex];
      const match = line.match(new RegExp(`^${label}\\s*[:：]\\s*(.+)$`, 'i'));
      if (match) {
        return match[1].trim();
      }
    }
  }

  return '';
}

function removeMatchedSegment(text, matchText) {
  if (!matchText) {
    return text;
  }

  return text.replace(matchText, ' ');
}

function looksLikeLocation(token) {
  return /楼|室|教|实验|校区|A-|B-|C-|D-|E-|F-|G-|H-|[0-9]{2,}/i.test(token || '');
}

function looksLikeTeacher(token) {
  const value = String(token || '').trim();
  if (!value || looksLikeLocation(value)) {
    return false;
  }

  return /老师|教师/.test(value) || /^[A-Za-z.\s]{2,}$/.test(value) || /^[\u4e00-\u9fa5]{2,4}$/.test(value);
}

function inferCompactCourseMeta(line) {
  let remaining = normalizeImportText(line);
  const weekdayMatch = remaining.match(/(周[一二三四五六日天]|星期[一二三四五六日天]|礼拜[一二三四五六日天]|[1-7])/);
  const sectionMatch = remaining.match(/(第?\s*\d{1,2}\s*[-~到至]\s*\d{1,2}\s*节)/);
  const hourMatch = remaining.match(/(\d{1,2}(?::\d{2})?\s*[-~到至]\s*\d{1,2}(?::\d{2})?)/);
  const weekMatch = remaining.match(/(第?\s*\d{1,2}\s*[-~到至]\s*\d{1,2}\s*周(?:单周|双周)?|第?\s*\d{1,2}\s*周(?:单周|双周)?|单周|双周)/);

  remaining = removeMatchedSegment(remaining, weekdayMatch && weekdayMatch[0]);
  remaining = removeMatchedSegment(remaining, sectionMatch && sectionMatch[0]);
  remaining = removeMatchedSegment(remaining, hourMatch && hourMatch[0]);
  remaining = removeMatchedSegment(remaining, weekMatch && weekMatch[0]);

  const tokens = remaining
    .replace(/[;,/|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((item) => item.trim())
    .filter(Boolean);

  let teacher = '';
  let location = '';
  const list = tokens.slice();

  const teacherIndex = list.findIndex((item) => /老师|教师/.test(item));
  if (teacherIndex >= 0) {
    teacher = list.splice(teacherIndex, 1)[0];
  }

  if (!teacher && list.length > 1 && looksLikeTeacher(list[list.length - 1])) {
    teacher = list.pop();
  }

  if (list.length && looksLikeLocation(list[list.length - 1])) {
    location = list.pop();
  }

  if (!location && list.length > 1) {
    const locationIndex = list.findIndex((item) => looksLikeLocation(item));
    if (locationIndex >= 0) {
      location = list.splice(locationIndex, 1)[0];
    }
  }

  if (!teacher && list.length > 1) {
    const teacherCandidate = list[list.length - 1];
    if (looksLikeTeacher(teacherCandidate)) {
      teacher = list.pop();
    }
  }

  return {
    name: list.join(' ').trim(),
    location,
    teacher
  };
}

function parseLabeledCourseBlock(block) {
  const raw = normalizeImportText(block);
  const name = extractLabelValue(raw, ['课程名', '课程名称', '课程', '科目', '名称']);
  const weekdayRaw = extractLabelValue(raw, ['星期', '周几', '上课日']);
  const timeRaw = extractLabelValue(raw, ['时间', '上课时间']);
  const weekRaw = extractLabelValue(raw, ['周次', '上课周']);
  const location = extractLabelValue(raw, ['地点', '教室', '位置']);
  const teacher = extractLabelValue(raw, ['教师', '老师']);
  const notes = extractLabelValue(raw, ['备注', '说明']);

  const weekday = parseWeekdayValue(weekdayRaw);
  const timeRange = parseSectionRange(timeRaw) || parseHourRange(timeRaw);
  const weekRange = parseWeekRange(weekRaw) || { startWeek: 1, endWeek: 16, weekType: 'all' };

  if (!name || !weekday || !timeRange) {
    return null;
  }

  return stripCourse({
    name,
    weekday,
    startHour: timeRange.startHour,
    endHour: timeRange.endHour,
    startWeek: weekRange.startWeek,
    endWeek: weekRange.endWeek,
    weekType: weekRange.weekType,
    location,
    teacher,
    notes
  });
}

function parseCompactCourseLine(line) {
  const raw = normalizeImportText(line);
  const weekdayMatch = raw.match(/(周[一二三四五六日天]|星期[一二三四五六日天]|礼拜[一二三四五六日天]|[1-7])/);
  const sectionMatch = raw.match(/(第?\s*\d{1,2}\s*[-~到至]\s*\d{1,2}\s*节)/);
  const timeMatch = raw.match(/(\d{1,2}(?::\d{2})?\s*[-~到至]\s*\d{1,2}(?::\d{2})?)/);
  const weekMatch = raw.match(/(第?\s*\d{1,2}\s*[-~到至]\s*\d{1,2}\s*周(?:单周|双周)?|第?\s*\d{1,2}\s*周(?:单周|双周)?|单周|双周)/);

  const weekday = parseWeekdayValue(weekdayMatch ? weekdayMatch[0] : '');
  const timeRange = parseSectionRange(sectionMatch ? sectionMatch[0] : '') || parseHourRange(timeMatch ? timeMatch[0] : '');
  const weekRange = parseWeekRange(weekMatch ? weekMatch[0] : '') || { startWeek: 1, endWeek: 16, weekType: 'all' };
  const meta = inferCompactCourseMeta(raw);

  if (!meta.name || !weekday || !timeRange) {
    return null;
  }

  return stripCourse({
    name: meta.name,
    weekday,
    startHour: timeRange.startHour,
    endHour: timeRange.endHour,
    startWeek: weekRange.startWeek,
    endWeek: weekRange.endWeek,
    weekType: weekRange.weekType,
    location: meta.location,
    teacher: meta.teacher
  });
}

function parseImportedCourses(text) {
  const normalized = normalizeImportText(text);
  const blocks = normalized
    .split(/\n\s*\n+/)
    .map((item) => item.trim())
    .filter(Boolean);

  const lines = normalized
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);
  const labeledLineCount = lines.filter((line) => /^(课程名|课程名称|课程|科目|名称|星期|周几|上课日|时间|上课时间|周次|上课周|地点|教室|位置|教师|老师|备注|说明)\s*[:：]/.test(line)).length;

  let rawItems = [];
  if (blocks.length > 1) {
    rawItems = blocks;
  } else if (lines.length > 1 && labeledLineCount >= 2) {
    rawItems = [normalized];
  } else {
    rawItems = lines;
  }

  const successes = [];
  const failures = [];

  rawItems.forEach((raw, index) => {
    let parsed = null;
    if (/\n/.test(raw) || /课程名|课程名称|课程|科目|星期|周次|时间|地点|教师|老师/.test(raw)) {
      parsed = parseLabeledCourseBlock(raw);
    }

    if (!parsed) {
      parsed = parseCompactCourseLine(raw);
    }

    if (!parsed) {
      failures.push({
        index: index + 1,
        raw,
        errorText: '未识别出课程名、星期或时间'
      });
      return;
    }

    successes.push({
      raw,
      course: parsed
    });
  });

  return { successes, failures };
}

function readImportFileText(filePath) {
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().readFile({
      filePath,
      encoding: 'utf8',
      success: (result) => resolve(result.data),
      fail: reject
    });
  });
}

function getFileExtension(fileName) {
  const match = String(fileName || '').toLowerCase().match(/\.([a-z0-9]+)$/);
  return match ? match[1] : '';
}

function normalizeLookupKey(value) {
  return String(value || '').toLowerCase().replace(/[\s\-_]/g, '');
}

function getRecordField(record, aliases) {
  const entries = Object.entries(record || {});
  for (let index = 0; index < aliases.length; index += 1) {
    const aliasKey = normalizeLookupKey(aliases[index]);
    const match = entries.find(([key]) => normalizeLookupKey(key) === aliasKey);
    if (match && match[1] !== undefined && match[1] !== null && String(match[1]).trim() !== '') {
      return match[1];
    }
  }

  return '';
}

function splitDelimitedLine(line, delimiter) {
  const cells = [];
  let current = '';
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const nextChar = line[index + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        current += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (!inQuotes && char === delimiter) {
      cells.push(current.trim());
      current = '';
      continue;
    }

    current += char;
  }

  cells.push(current.trim());
  return cells.map((item) => item.replace(/^"|"$/g, '').replace(/""/g, '"'));
}

function detectDelimiter(sampleLine) {
  const candidates = ['\t', ',', ';'];
  let bestDelimiter = ',';
  let bestCount = -1;

  candidates.forEach((candidate) => {
    const count = (sampleLine.match(new RegExp(`\\${candidate}`, 'g')) || []).length;
    if (count > bestCount) {
      bestDelimiter = candidate;
      bestCount = count;
    }
  });

  return bestDelimiter;
}

function formatWeekdayValue(value) {
  const numeric = Number(value);
  if (Number.isInteger(numeric) && numeric >= 1 && numeric <= 7) {
    return WEEKDAY_OPTIONS[numeric - 1].label;
  }

  const text = String(value || '').trim();
  if (/^(周|星期|礼拜)/.test(text)) {
    return text;
  }

  return '';
}

function formatTimeValue(record) {
  const directTime = String(getRecordField(record, ['时间', '上课时间', 'time', 'timerange', 'period']) || '').trim();
  if (directTime) {
    return directTime;
  }

  const startHour = getRecordField(record, ['startHour', '开始时间', 'start']);
  const endHour = getRecordField(record, ['endHour', '结束时间', 'end']);
  if (startHour !== '' && endHour !== '') {
    return `${formatHour(Number(startHour))}-${formatHour(Number(endHour))}`;
  }

  const startSection = getRecordField(record, ['startSection', '开始节次']);
  const endSection = getRecordField(record, ['endSection', '结束节次']);
  if (startSection !== '' && endSection !== '') {
    return `第${startSection}-${endSection}节`;
  }

  return '';
}

function formatWeekValue(record) {
  const directWeek = String(getRecordField(record, ['周次', '上课周', 'week', 'weeks', 'weekrange']) || '').trim();
  if (directWeek) {
    return directWeek;
  }

  const startWeek = getRecordField(record, ['startWeek', '开始周']);
  const endWeek = getRecordField(record, ['endWeek', '结束周']);
  if (startWeek !== '' && endWeek !== '') {
    const weekType = String(getRecordField(record, ['weekType', '周类型']) || '').trim();
    const weekTypeSuffix = /单/.test(weekType) ? ' 单周' : (/双/.test(weekType) ? ' 双周' : '');
    if (String(startWeek) === String(endWeek)) {
      return `${startWeek}周${weekTypeSuffix}`;
    }
    return `${startWeek}-${endWeek}周${weekTypeSuffix}`;
  }

  return '';
}

function courseRecordToLabeledBlock(record) {
  const name = String(getRecordField(record, ['课程名', '课程名称', '课程', '科目', '名称', 'name', 'course', 'courseName', 'title']) || '').trim();
  const weekday = formatWeekdayValue(getRecordField(record, ['星期', '周几', '上课星期', 'weekday', 'day', 'dayOfWeek']));
  const time = formatTimeValue(record);
  const week = formatWeekValue(record);
  const location = String(getRecordField(record, ['地点', '教室', '位置', 'location', 'room']) || '').trim();
  const teacher = String(getRecordField(record, ['教师', '老师', 'teacher', 'instructor']) || '').trim();
  const notes = String(getRecordField(record, ['备注', '说明', 'notes', 'note']) || '').trim();

  const lines = [];
  if (name) lines.push(`课程名: ${name}`);
  if (weekday) lines.push(`星期: ${weekday}`);
  if (time) lines.push(`时间: ${time}`);
  if (week) lines.push(`周次: ${week}`);
  if (location) lines.push(`地点: ${location}`);
  if (teacher) lines.push(`教师: ${teacher}`);
  if (notes) lines.push(`备注: ${notes}`);
  return lines.join('\n');
}

function parseDelimitedImportText(content) {
  const normalized = String(content || '').replace(/\r/g, '').trim();
  if (!normalized) {
    return '';
  }

  const lines = normalized.split('\n').map((item) => item.trim()).filter(Boolean);
  if (lines.length < 2) {
    return '';
  }

  const delimiter = detectDelimiter(lines[0]);
  const headers = splitDelimitedLine(lines[0], delimiter);
  const hasUsefulHeader = headers.some((header) => /课程|科目|星期|时间|周次|地点|教师|老师|name|week|time/i.test(header));
  if (!hasUsefulHeader) {
    return '';
  }

  const blocks = [];
  for (let lineIndex = 1; lineIndex < lines.length; lineIndex += 1) {
    const row = splitDelimitedLine(lines[lineIndex], delimiter);
    if (!row.length || row.every((cell) => !String(cell || '').trim())) {
      continue;
    }

    const record = {};
    headers.forEach((header, index) => {
      record[header] = row[index] || '';
    });

    const block = courseRecordToLabeledBlock(record);
    if (block) {
      blocks.push(block);
    }
  }

  return blocks.join('\n\n');
}

function parseJsonImportText(content) {
  const normalized = String(content || '').replace(/^\uFEFF/, '').trim();
  if (!normalized) {
    return '';
  }

  let parsed = null;
  try {
    parsed = JSON.parse(normalized);
  } catch (error) {
    return '';
  }

  let records = [];
  if (Array.isArray(parsed)) {
    records = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const arrayKeys = ['courses', 'data', 'rows', 'items', 'list'];
    for (let index = 0; index < arrayKeys.length; index += 1) {
      const key = arrayKeys[index];
      if (Array.isArray(parsed[key])) {
        records = parsed[key];
        break;
      }
    }
  }

  if (!Array.isArray(records) || !records.length) {
    return '';
  }

  return records
    .map((record) => courseRecordToLabeledBlock(record))
    .filter(Boolean)
    .join('\n\n');
}

function decodeHtmlEntities(value) {
  return String(value || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function stripHtmlTags(value) {
  return decodeHtmlEntities(String(value || ''))
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseHtmlImportText(content) {
  const normalized = String(content || '').replace(/^\uFEFF/, '').trim();
  if (!/<table|<tr|<td|<th/i.test(normalized)) {
    return '';
  }

  const rowMatches = normalized.match(/<tr[\s\S]*?<\/tr>/gi) || [];
  if (rowMatches.length < 2) {
    return '';
  }

  const rows = rowMatches
    .map((row) => {
      const cellMatches = row.match(/<t[dh][\s\S]*?<\/t[dh]>/gi) || [];
      return cellMatches.map((cell) => stripHtmlTags(cell));
    })
    .filter((row) => row.length && row.some((cell) => String(cell || '').trim()));

  if (rows.length < 2) {
    return '';
  }

  const headers = rows[0];
  const hasUsefulHeader = headers.some((header) => /课程|科目|星期|时间|周次|地点|教师|老师|name|week|time/i.test(header));
  if (!hasUsefulHeader) {
    return '';
  }

  return rows
    .slice(1)
    .map((cells) => {
      const record = {};
      headers.forEach((header, index) => {
        record[header] = cells[index] || '';
      });
      return courseRecordToLabeledBlock(record);
    })
    .filter(Boolean)
    .join('\n\n');
}

function normalizeImportedFileContent(content, fileName) {
  const text = String(content || '').replace(/^\uFEFF/, '').trim();
  if (!text) {
    return '';
  }

  const extension = getFileExtension(fileName);
  if (extension === 'json' || /^[\[{]/.test(text)) {
    const jsonText = parseJsonImportText(text);
    if (jsonText) {
      return jsonText;
    }
  }

  if (extension === 'html' || extension === 'htm' || extension === 'xls' || /<table|<tr|<td|<th/i.test(text)) {
    const htmlText = parseHtmlImportText(text);
    if (htmlText) {
      return htmlText;
    }
  }

  if (extension === 'csv' || extension === 'tsv' || /\t/.test(text) || /,/.test(text)) {
    const delimitedText = parseDelimitedImportText(text);
    if (delimitedText) {
      return delimitedText;
    }
  }

  return text;
}

function chooseImportFile() {
  return new Promise((resolve, reject) => {
    if (typeof wx.chooseMessageFile !== 'function') {
      reject(new Error('当前环境不支持文件选择'));
      return;
    }

    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['txt', 'csv', 'tsv', 'json', 'html', 'htm', 'xls', 'xlsx', 'pdf', 'docx'],
      success: resolve,
      fail: reject
    });
  });
}

function shouldUseCloudImport(fileName) {
  const extension = getFileExtension(fileName);
  return ['pdf', 'docx', 'xlsx', 'xls'].includes(extension);
}

function getWeekdayValueIndex(weekday) {
  const index = WEEKDAY_OPTIONS.findIndex((item) => item.value === Number(weekday));
  return index >= 0 ? index : 0;
}

function getWeekTypeValueIndex(weekType) {
  const index = WEEK_TYPE_OPTIONS.findIndex((item) => item.value === weekType);
  return index >= 0 ? index : 0;
}

function decorateImportPreviewCourse(course, fallbackIndex) {
  const normalized = normalizeCourse({
    ...course,
    id: (course && course.id) || createId(`import-${fallbackIndex}`)
  });
  const startHour = START_HOURS.includes(normalized.startHour) ? normalized.startHour : START_HOURS[0];
  const endHour = Math.max(END_HOURS.includes(normalized.endHour) ? normalized.endHour : END_HOURS[0], startHour + 1);
  const startWeek = WEEK_OPTIONS.includes(normalized.startWeek) ? normalized.startWeek : 1;
  const endWeek = Math.max(WEEK_OPTIONS.includes(normalized.endWeek) ? normalized.endWeek : startWeek, startWeek);
  const weekday = WEEKDAY_OPTIONS.some((item) => item.value === normalized.weekday) ? normalized.weekday : 1;
  const weekType = WEEK_TYPE_OPTIONS.some((item) => item.value === normalized.weekType) ? normalized.weekType : 'all';

  return {
    ...normalized,
    weekday,
    startHour,
    endHour,
    startWeek,
    endWeek,
    weekType,
    weekdayIndex: getWeekdayValueIndex(weekday),
    weekTypeIndex: getWeekTypeValueIndex(weekType),
    startHourIndex: getPickerIndex(START_HOURS, startHour),
    endHourIndex: getPickerIndex(END_HOURS, endHour),
    startWeekIndex: getWeekOptionIndex(startWeek),
    endWeekIndex: getWeekOptionIndex(endWeek),
    weekdayLabel: formatWeekdayLabel(weekday),
    timeText: `${formatHour(startHour)} - ${formatHour(endHour)}`,
    weekText: `${formatWeekRange(startWeek, endWeek)} · ${getWeekTypeLabel(weekType)}`
  };
}

function buildImportPreviewSuccesses(successes) {
  return (successes || []).map((item, index) => ({
    raw: item.raw,
    course: decorateImportPreviewCourse(item.course, index)
  }));
}

function stripImportPreviewCourse(course) {
  return stripCourse(course);
}

function getImportPreviewCourseError(course) {
  if (!String(course.name || '').trim()) {
    return '请填写课程名';
  }

  if (!WEEKDAY_OPTIONS.some((item) => item.value === Number(course.weekday))) {
    return '请选择上课星期';
  }

  if (Number(course.endHour) <= Number(course.startHour)) {
    return '结束时间要晚于开始时间';
  }

  if (Number(course.endWeek) < Number(course.startWeek)) {
    return '结束周不能早于开始周';
  }

  return '';
}

Page({
  data: {
    courses: [],
    groupedCourses: [],
    weekColumns: [],
    currentWeekOffset: 0,
    currentWeekNumber: 1,
    currentWeekLabel: '',
    termStartDate: formatDate(getMonday(new Date())),
    weekdayOptions: buildWeekdayPickerOptions(1),
    weekTypeOptions: buildWeekTypePickerOptions('all'),
    startHourOptions: buildHourOptions(START_HOURS),
    endHourOptions: buildHourOptions(END_HOURS),
    weekOptions: buildWeekOptions(),
    importWeekdayOptions: WEEKDAY_OPTIONS.map((item) => item.label),
    importWeekTypeOptions: WEEK_TYPE_OPTIONS.map((item) => item.label),
    showCourseForm: false,
    showImportPanel: false,
    showOtherSettings: false,
    editingCourseId: '',
    importFileName: '',
    importText: '',
    importPreviewSuccesses: [],
    importPreviewFailures: [],
    activeSessionDetail: null,
    form: buildDefaultForm()
  },

  onLoad() {
    const storedTermStartDate = wx.getStorageSync(TERM_START_DATE_KEY);
    const termStartDate = storedTermStartDate || formatDate(getMonday(new Date()));
    this.setData({ termStartDate });
    this.loadCourses();
    this.updateWeekView(termStartDate, this.getCurrentWeekOffset(termStartDate));
  },

  onShow() {
    this.refreshView();
  },

  getCurrentWeekOffset(termStartDate) {
    const start = getTermMonday(termStartDate);
    const todayMonday = getMonday(new Date());
    const diffDays = Math.floor((todayMonday - start) / (24 * 60 * 60 * 1000));
    return Math.max(Math.floor(diffDays / 7), 0);
  },

  updateWeekView(termStartDate, currentWeekOffset) {
    const currentWeekNumber = currentWeekOffset + 1;
    const weekStartDate = getWeekStartDate(termStartDate, currentWeekOffset);
    this.setData({
      termStartDate,
      currentWeekOffset,
      currentWeekNumber,
      currentWeekLabel: formatWeekLabel(currentWeekNumber, weekStartDate),
      weekColumns: buildWeekColumns(this.data.courses || [], currentWeekNumber, weekStartDate)
    });
  },

  loadCourses() {
    const courses = flattenStoredCourses(wx.getStorageSync(COURSE_STORAGE_KEY) || []);
    this.setData({ courses }, () => {
      this.refreshView();
    });
  },

  refreshView() {
    const weekColumns = buildWeekColumns(
      this.data.courses,
      this.data.currentWeekNumber,
      getWeekStartDate(this.data.termStartDate, this.data.currentWeekOffset)
    );

    this.setData({
      groupedCourses: groupCourses(this.data.courses),
      weekColumns,
      weekdayOptions: buildWeekdayPickerOptions(this.data.form.weekday),
      weekTypeOptions: buildWeekTypePickerOptions(this.data.form.weekType)
    });
  },

  saveCourses(courses) {
    const normalized = courses.map(stripCourse);
    wx.setStorageSync(COURSE_STORAGE_KEY, normalized);
    this.setData({ courses: normalized }, () => {
      this.refreshView();
    });
  },

  resetForm() {
    this.setData({
      showCourseForm: false,
      showOtherSettings: false,
      editingCourseId: '',
      weekdayOptions: buildWeekdayPickerOptions(1),
      weekTypeOptions: buildWeekTypePickerOptions('all'),
      form: buildDefaultForm()
    });
  },

  toggleCourseForm() {
    if (this.data.showCourseForm) {
      this.resetForm();
      return;
    }

    this.setData({
      showCourseForm: true,
      showImportPanel: false,
      activeSessionDetail: null,
      editingCourseId: '',
      form: buildDefaultForm(),
      weekdayOptions: buildWeekdayPickerOptions(1),
      weekTypeOptions: buildWeekTypePickerOptions('all')
    });
  },

  toggleOtherSettings() {
    this.setData({
      showOtherSettings: !this.data.showOtherSettings
    });
  },

  toggleImportPanel() {
    this.setData({
      showImportPanel: !this.data.showImportPanel,
      showCourseForm: false,
      activeSessionDetail: null
    });
  },

  handleImportTextInput(event) {
    this.setData({
      importFileName: '',
      importText: event.detail.value
    });
  },

  applyImportPreview(importText, fileName) {
    const nextImportText = String(importText || '').trim();
    const nextFileName = String(fileName || '').trim();

    this.setData({
      importText: nextImportText,
      importFileName: nextFileName
    });

    if (!nextImportText) {
      wx.showToast({ title: '请先粘贴课表内容', icon: 'none' });
      return;
    }

    const result = parseImportedCourses(nextImportText);
    this.setData({
      importPreviewSuccesses: buildImportPreviewSuccesses(result.successes),
      importPreviewFailures: result.failures
    });

    if (!result.successes.length) {
      wx.showToast({ title: '暂未识别到可导入课程', icon: 'none' });
      return;
    }

    wx.showToast({
      title: `识别 ${result.successes.length} 条课程`,
      icon: 'success'
    });
  },

  async handleChooseImportFile() {
    try {
      const result = await chooseImportFile();
      const file = result && result.tempFiles && result.tempFiles[0];
      if (!file || !file.path) {
        wx.showToast({ title: '未读取到文件', icon: 'none' });
        return;
      }

      wx.showLoading({
        title: '读取文件中',
        mask: true
      });

      let rawText = '';
      if (shouldUseCloudImport(file.name || file.path)) {
        const app = typeof getApp === 'function' ? getApp() : null;
        const cloudAvailable = !!(app && app.globalData && app.globalData.cloudAvailable);
        if (!cloudAvailable || !wx.cloud || typeof wx.cloud.uploadFile !== 'function') {
          wx.hideLoading();
          wx.showToast({
            title: '这类文件需要云开发解析，请先开启云环境',
            icon: 'none'
          });
          return;
        }

        wx.showLoading({
          title: '上传解析中',
          mask: true
        });

        const cloudPath = `course-import/${Date.now()}-${Math.random().toString(36).slice(2, 10)}-${file.name || 'schedule'}`;
        const uploadResult = await wx.cloud.uploadFile({
          cloudPath,
          filePath: file.path
        });
        const functionResult = await wx.cloud.callFunction({
          name: 'courseImport',
          data: {
            action: 'parseFile',
            fileID: uploadResult.fileID,
            fileName: file.name || '',
            extension: getFileExtension(file.name || file.path)
          }
        });
        const payload = functionResult && functionResult.result ? functionResult.result : {};
        if (!payload.success || !payload.text) {
          wx.hideLoading();
          wx.showToast({
            title: payload.message || '云端解析失败，请改用文本或 CSV',
            icon: 'none'
          });
          return;
        }
        rawText = payload.text;
      } else {
        rawText = await readImportFileText(file.path);
      }

      const normalizedText = normalizeImportedFileContent(rawText, file.name || file.path);
      wx.hideLoading();

      if (!normalizedText) {
        wx.showToast({
          title: '文件内容为空或暂不支持，请改用 CSV / 文本 / 粘贴导入',
          icon: 'none'
        });
        return;
      }

      this.applyImportPreview(normalizedText, file.name || '');
    } catch (error) {
      wx.hideLoading();

      const errorMessage = error && error.errMsg ? error.errMsg : '';
      if (errorMessage.includes('chooseMessageFile:fail cancel')) {
        return;
      }

      wx.showToast({
        title: errorMessage || '读取失败，请换成 CSV / 文本 / 可复制内容后再试',
        icon: 'none'
      });
    }
  },

  handleParseImport() {
    this.applyImportPreview(this.data.importText, '');
  },

  updateImportPreviewCourse(index, patch) {
    const nextSuccesses = (this.data.importPreviewSuccesses || []).slice();
    if (!nextSuccesses[index]) {
      return;
    }

    nextSuccesses[index] = {
      raw: nextSuccesses[index].raw,
      course: decorateImportPreviewCourse({
        ...nextSuccesses[index].course,
        ...patch
      }, index)
    };

    this.setData({
      importPreviewSuccesses: nextSuccesses
    });
  },

  handleImportPreviewNameInput(event) {
    const index = Number(event.currentTarget.dataset.index);
    this.updateImportPreviewCourse(index, { name: event.detail.value });
  },

  handleImportPreviewLocationInput(event) {
    const index = Number(event.currentTarget.dataset.index);
    this.updateImportPreviewCourse(index, { location: event.detail.value });
  },

  handleImportPreviewTeacherInput(event) {
    const index = Number(event.currentTarget.dataset.index);
    this.updateImportPreviewCourse(index, { teacher: event.detail.value });
  },

  handleImportPreviewNotesInput(event) {
    const index = Number(event.currentTarget.dataset.index);
    this.updateImportPreviewCourse(index, { notes: event.detail.value });
  },

  handleImportPreviewWeekdayChange(event) {
    const index = Number(event.currentTarget.dataset.index);
    const pickerIndex = Number(event.detail.value);
    const target = WEEKDAY_OPTIONS[pickerIndex];
    if (!target) return;
    this.updateImportPreviewCourse(index, { weekday: target.value });
  },

  handleImportPreviewStartHourChange(event) {
    const index = Number(event.currentTarget.dataset.index);
    const pickerIndex = Number(event.detail.value);
    const startHour = START_HOURS[pickerIndex];
    const currentCourse = this.data.importPreviewSuccesses[index] && this.data.importPreviewSuccesses[index].course;
    if (!currentCourse || !startHour) return;
    this.updateImportPreviewCourse(index, {
      startHour,
      endHour: currentCourse.endHour <= startHour
        ? Math.min(startHour + 1, END_HOURS[END_HOURS.length - 1])
        : currentCourse.endHour
    });
  },

  handleImportPreviewEndHourChange(event) {
    const index = Number(event.currentTarget.dataset.index);
    const pickerIndex = Number(event.detail.value);
    const endHour = END_HOURS[pickerIndex];
    const currentCourse = this.data.importPreviewSuccesses[index] && this.data.importPreviewSuccesses[index].course;
    if (!currentCourse || !endHour) return;
    this.updateImportPreviewCourse(index, {
      endHour: Math.max(endHour, currentCourse.startHour + 1)
    });
  },

  handleImportPreviewStartWeekChange(event) {
    const index = Number(event.currentTarget.dataset.index);
    const pickerIndex = Number(event.detail.value);
    const startWeek = WEEK_OPTIONS[pickerIndex];
    const currentCourse = this.data.importPreviewSuccesses[index] && this.data.importPreviewSuccesses[index].course;
    if (!currentCourse || !startWeek) return;
    this.updateImportPreviewCourse(index, {
      startWeek,
      endWeek: Math.max(currentCourse.endWeek, startWeek)
    });
  },

  handleImportPreviewEndWeekChange(event) {
    const index = Number(event.currentTarget.dataset.index);
    const pickerIndex = Number(event.detail.value);
    const endWeek = WEEK_OPTIONS[pickerIndex];
    const currentCourse = this.data.importPreviewSuccesses[index] && this.data.importPreviewSuccesses[index].course;
    if (!currentCourse || !endWeek) return;
    this.updateImportPreviewCourse(index, {
      endWeek: Math.max(endWeek, currentCourse.startWeek)
    });
  },

  handleImportPreviewWeekTypeChange(event) {
    const index = Number(event.currentTarget.dataset.index);
    const pickerIndex = Number(event.detail.value);
    const target = WEEK_TYPE_OPTIONS[pickerIndex];
    if (!target) return;
    this.updateImportPreviewCourse(index, { weekType: target.value });
  },

  handleRemoveImportPreviewItem(event) {
    const index = Number(event.currentTarget.dataset.index);
    this.setData({
      importPreviewSuccesses: this.data.importPreviewSuccesses.filter((_, itemIndex) => itemIndex !== index)
    });
  },

  handleConfirmImport() {
    const importableCourses = this.data.importPreviewSuccesses.map((item) => stripImportPreviewCourse(item.course));
    if (!importableCourses.length) {
      wx.showToast({ title: '请先解析可导入内容', icon: 'none' });
      return;
    }

    for (let index = 0; index < importableCourses.length; index += 1) {
      const errorText = getImportPreviewCourseError(importableCourses[index]);
      if (errorText) {
        wx.showToast({
          title: `第 ${index + 1} 条：${errorText}`,
          icon: 'none'
        });
        return;
      }
    }

    const nextCourses = [...this.data.courses, ...importableCourses.map(stripCourse)];
    this.saveCourses(nextCourses);
    this.setData({
      showImportPanel: false,
      importFileName: '',
      importText: '',
      importPreviewSuccesses: [],
      importPreviewFailures: []
    });

    wx.showToast({
      title: `已导入 ${importableCourses.length} 条`,
      icon: 'success'
    });
  },

  clearImportDraft() {
    this.setData({
      importFileName: '',
      importText: '',
      importPreviewSuccesses: [],
      importPreviewFailures: []
    });
  },

  handleTermStartDateChange(event) {
    const termStartDate = event.detail.value;
    wx.setStorageSync(TERM_START_DATE_KEY, termStartDate);
    this.updateWeekView(termStartDate, this.getCurrentWeekOffset(termStartDate));
  },

  handleNameInput(event) {
    this.setData({ 'form.name': event.detail.value });
  },

  handleLocationInput(event) {
    this.setData({ 'form.location': event.detail.value });
  },

  handleTeacherInput(event) {
    this.setData({ 'form.teacher': event.detail.value });
  },

  handleNotesInput(event) {
    this.setData({ 'form.notes': event.detail.value });
  },

  handleWeekdayChange(event) {
    const weekday = Number(event.currentTarget.dataset.value);
    this.setData({
      'form.weekday': weekday,
      weekdayOptions: buildWeekdayPickerOptions(weekday)
    });
  },

  handleWeekTypeChange(event) {
    const weekType = event.currentTarget.dataset.value;
    this.setData({
      'form.weekType': weekType,
      weekTypeOptions: buildWeekTypePickerOptions(weekType)
    });
  },

  handleStartHourChange(event) {
    const startHourIndex = Number(event.detail.value);
    const endHourIndex = Math.max(startHourIndex, this.data.form.endHourIndex);
    this.setData({
      'form.startHourIndex': startHourIndex,
      'form.endHourIndex': endHourIndex
    });
  },

  handleEndHourChange(event) {
    const endHourIndex = Number(event.detail.value);
    this.setData({
      'form.endHourIndex': Math.max(endHourIndex, this.data.form.startHourIndex + 1)
    });
  },

  handleStartWeekChange(event) {
    const startWeekIndex = Number(event.detail.value);
    this.setData({
      'form.startWeekIndex': startWeekIndex,
      'form.endWeekIndex': Math.max(startWeekIndex, this.data.form.endWeekIndex)
    });
  },

  handleEndWeekChange(event) {
    const endWeekIndex = Number(event.detail.value);
    this.setData({
      'form.endWeekIndex': Math.max(endWeekIndex, this.data.form.startWeekIndex)
    });
  },

  handleAddCourse() {
    const form = this.data.form;
    const name = String(form.name || '').trim();

    if (!name) {
      wx.showToast({ title: '请输入课程名称', icon: 'none' });
      return;
    }

    const startHour = START_HOURS[form.startHourIndex];
    const endHour = END_HOURS[form.endHourIndex];
    const startWeek = WEEK_OPTIONS[form.startWeekIndex];
    const endWeek = WEEK_OPTIONS[form.endWeekIndex];

    if (endHour <= startHour) {
      wx.showToast({ title: '结束时间要晚于开始时间', icon: 'none' });
      return;
    }

    const nextCourse = stripCourse({
      id: this.data.editingCourseId || createId('course'),
      name,
      weekday: form.weekday,
      startHour,
      endHour,
      startWeek,
      endWeek,
      weekType: form.weekType,
      location: form.location,
      teacher: form.teacher,
      notes: form.notes,
      createdAt: this.data.editingCourseId
        ? ((this.data.courses.find((item) => item.id === this.data.editingCourseId) || {}).createdAt || Date.now())
        : Date.now()
    });

    let nextCourses = [];
    if (this.data.editingCourseId) {
      nextCourses = this.data.courses.map((item) => (item.id === this.data.editingCourseId ? nextCourse : item));
    } else {
      nextCourses = [nextCourse, ...this.data.courses];
    }

    this.saveCourses(nextCourses);
    this.resetForm();

    wx.showToast({
      title: this.data.editingCourseId ? '已更新课程' : '已加入课表',
      icon: 'success'
    });
  },

  getCourseById(courseId) {
    return this.data.courses.find((course) => course.id === courseId) || null;
  },

  openSessionDetail(event) {
    const courseId = event.currentTarget.dataset.courseId;
    const course = this.getCourseById(courseId);
    if (!course) return;

    this.setData({
      activeSessionDetail: buildSessionDetail(course, this.data.currentWeekNumber),
      showCourseForm: false
    });
  },

  closeSessionDetail() {
    this.setData({
      activeSessionDetail: null
    });
  },

  noop() {},

  startEditSession() {
    const detail = this.data.activeSessionDetail;
    if (!detail) return;

    const course = this.getCourseById(detail.id);
    if (!course) return;

    const target = normalizeCourse(course);
    this.setData({
      activeSessionDetail: null,
      showCourseForm: true,
      showOtherSettings: true,
      editingCourseId: target.id,
      weekdayOptions: buildWeekdayPickerOptions(target.weekday),
      weekTypeOptions: buildWeekTypePickerOptions(target.weekType),
      form: {
        name: target.name,
        location: target.location,
        teacher: target.teacher,
        notes: target.notes,
        weekday: target.weekday,
        weekType: target.weekType,
        startHourIndex: getPickerIndex(START_HOURS, target.startHour),
        endHourIndex: getPickerIndex(END_HOURS, target.endHour),
        startWeekIndex: getWeekOptionIndex(target.startWeek),
        endWeekIndex: getWeekOptionIndex(target.endWeek)
      }
    });
  },

  handleDeleteSession() {
    const detail = this.data.activeSessionDetail;
    if (!detail) return;

    wx.showModal({
      title: '删除课程安排',
      content: '这条课程安排会被移除，确定继续吗？',
      success: (result) => {
        if (!result.confirm) {
          return;
        }

        const nextCourses = this.data.courses.filter((item) => item.id !== detail.id);
        this.saveCourses(nextCourses);
        this.setData({
          activeSessionDetail: null
        });
        wx.showToast({
          title: '已删除',
          icon: 'success'
        });
      }
    });
  },

  handleDeleteSubject(event) {
    const name = String(event.currentTarget.dataset.name || '').trim();
    if (!name) {
      return;
    }

    wx.showModal({
      title: '删除科目',
      content: '删除后，这个科目下的全部课程安排都会被移除，确定继续吗？',
      success: (result) => {
        if (!result.confirm) {
          return;
        }

        const courses = this.data.courses.filter((course) => course.name !== name);
        this.saveCourses(courses);
        wx.showToast({ title: '已删除', icon: 'success' });
      }
    });
  },

  changeWeek(event) {
    const delta = Number(event.currentTarget.dataset.delta);
    const nextOffset = Math.max(this.data.currentWeekOffset + delta, 0);
    this.updateWeekView(this.data.termStartDate, nextOffset);
  },

  goToTodoPage() {
    wx.redirectTo({ url: '/pages/index/index' });
  },

  goToCoursePage() {},

  goToCheckinPage() {
    wx.redirectTo({ url: '/pages/checkin/checkin' });
  },

  goToSettingsPage() {
    wx.redirectTo({ url: '/pages/settings/settings' });
  }
});

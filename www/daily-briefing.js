'use strict';

(function exposeDailyBriefing(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JarvisDailyBriefing = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createDailyBriefingApi() {
  const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
  const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

  function localDateKey(value) {
    const date = value instanceof Date ? value : new Date(value);
    if (!Number.isFinite(date.getTime())) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  function eventDateTime(event) {
    if (!event || typeof event !== 'object') return null;
    const dateText = String(event.date || '').trim();
    const timeText = String(event.time || '').trim();
    const dateMatch = DATE_PATTERN.exec(dateText);
    const timeMatch = TIME_PATTERN.exec(timeText);
    if (!dateMatch || !timeMatch) return null;

    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3]);
    const hour = Number(timeMatch[1]);
    const minute = Number(timeMatch[2]);
    const result = new Date(year, month - 1, day, hour, minute, 0, 0);

    if (
      result.getFullYear() !== year ||
      result.getMonth() !== month - 1 ||
      result.getDate() !== day
    ) return null;

    return result;
  }

  function getUpcomingEvents(events, now = new Date(), windowDays = 7) {
    const current = now instanceof Date ? new Date(now.getTime()) : new Date(now);
    if (!Number.isFinite(current.getTime()) || !Array.isArray(events)) return [];
    const dayWindow = Number.isFinite(Number(windowDays))
      ? Math.min(366, Math.max(0, Math.floor(Number(windowDays))))
      : 7;
    const end = new Date(current.getTime());
    end.setDate(end.getDate() + dayWindow);

    return events
      .map(event => ({ event, when: eventDateTime(event) }))
      .filter(item => item.when && item.when >= current && item.when <= end)
      .sort((a, b) => a.when.getTime() - b.when.getTime());
  }

  function buildDailyBriefing({
    now = new Date(),
    city = '',
    weather = '',
    tasks = [],
    calendar = []
  } = {}) {
    const current = now instanceof Date ? now : new Date(now);
    const safeNow = Number.isFinite(current.getTime()) ? current : new Date();
    const todayKey = localDateKey(safeNow);
    const todayLabel = safeNow.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
    const timeLabel = safeNow.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit'
    });

    const safeTasks = Array.isArray(tasks) ? tasks : [];
    const pendingTasks = safeTasks.filter(task =>
      task && task.done !== true && String(task.text || '').trim()
    );
    const completedCount = safeTasks.filter(task => task && task.done === true).length;
    const safeCalendar = Array.isArray(calendar) ? calendar : [];
    const upcoming = getUpcomingEvents(safeCalendar, safeNow, 7);
    const todayEvents = upcoming.filter(item => localDateKey(item.when) === todayKey);
    const laterEvents = upcoming.filter(item => localDateKey(item.when) !== todayKey);
    const undatedCount = safeCalendar.filter(event => !eventDateTime(event)).length;
    const lines = [
      'DAILY BRIEFING',
      todayLabel + ' · ' + timeLabel,
      'Location: ' + (String(city || '').trim() || 'Not set'),
      'Weather: ' + (String(weather || '').trim() || 'Not loaded')
    ];

    lines.push('Tasks: ' + pendingTasks.length + ' open · ' + completedCount + ' completed');
    if (pendingTasks.length) {
      lines.push('Suggested first focus: ' + String(pendingTasks[0].text).trim());
      pendingTasks.slice(0, 5).forEach((task, index) => {
        lines.push((index + 1) + '. ' + String(task.text).trim());
      });
      if (pendingTasks.length > 5) {
        lines.push('Plus ' + (pendingTasks.length - 5) + ' more open task(s).');
      }
    } else {
      lines.push('No open tasks are saved. Add a task when something needs attention.');
    }

    if (todayEvents.length) {
      lines.push("Today's upcoming events (" + todayEvents.length + '):');
      todayEvents.slice(0, 8).forEach(item => {
        const timeText = item.when.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
        lines.push(timeText + ' · ' + String(item.event.title || 'Untitled event'));
      });
      if (todayEvents.length > 8) lines.push('Plus ' + (todayEvents.length - 8) + ' more today.');
    } else {
      lines.push('No dated calendar events remain today.');
    }

    if (laterEvents.length) {
      lines.push('Next 7 days:');
      laterEvents.slice(0, 5).forEach(item => {
        const dateLabel = item.when.toLocaleDateString(undefined, {
          weekday: 'short',
          month: 'short',
          day: 'numeric'
        });
        const timeText = item.when.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
        lines.push(dateLabel + ' ' + timeText + ' · ' + String(item.event.title || 'Untitled event'));
      });
      if (laterEvents.length > 5) lines.push('Plus ' + (laterEvents.length - 5) + ' more upcoming event(s).');
    }

    if (undatedCount) {
      lines.push(undatedCount + ' saved calendar item(s) do not have a valid date and 24-hour time, so they are excluded from the upcoming schedule.');
    }

    lines.push('Privacy: task and calendar entries remain on this device; no task or calendar details are uploaded. Weather is requested from Open-Meteo only when a location is configured.');
    return lines.join('\n');
  }

  return { buildDailyBriefing, eventDateTime, getUpcomingEvents, localDateKey };
});

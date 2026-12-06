'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  buildDailyBriefing,
  eventDateTime,
  getUpcomingEvents,
  localDateKey
} = require('../www/daily-briefing.js');

test('localDateKey uses local calendar fields without UTC date drift', () => {
  const date = new Date(2026, 11, 6, 23, 45, 0);
  assert.equal(localDateKey(date), '2026-12-06');
});

test('eventDateTime accepts valid local dates and 24-hour times only', () => {
  const valid = eventDateTime({ date: '2026-12-06', time: '16:30' });
  assert.ok(valid instanceof Date);
  assert.equal(valid.getFullYear(), 2026);
  assert.equal(valid.getMonth(), 11);
  assert.equal(valid.getDate(), 6);
  assert.equal(valid.getHours(), 16);
  assert.equal(valid.getMinutes(), 30);
  assert.equal(eventDateTime({ date: '2026-02-31', time: '10:00' }), null);
  assert.equal(eventDateTime({ date: '2026-12-06', time: '25:00' }), null);
  assert.equal(eventDateTime({ date: '06-12-2026', time: '10:00' }), null);
  assert.equal(eventDateTime({ date: '2026-12-06', time: '9:00' }), null);
  assert.equal(eventDateTime({ time: '10:00' }), null);
});

test('getUpcomingEvents sorts future dated events and excludes past or undated entries', () => {
  const now = new Date(2026, 11, 6, 9, 0, 0);
  const events = [
    { id: 1, date: '2026-12-06', time: '13:00', title: 'Afternoon' },
    { id: 2, date: '2026-12-06', time: '08:00', title: 'Already passed' },
    { id: 3, date: '2026-12-07', time: '09:00', title: 'Tomorrow' },
    { id: 4, time: '15:00', title: 'Undated old record' }
  ];
  const upcoming = getUpcomingEvents(events, now, 7);
  assert.deepEqual(upcoming.map(item => item.event.id), [1, 3]);
});

test('daily briefing distinguishes today, next days, open tasks and undated legacy calendar items', () => {
  const now = new Date(2026, 11, 6, 9, 0, 0);
  const today = localDateKey(now);
  const tomorrowDate = new Date(now.getTime());
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = localDateKey(tomorrowDate);
  const briefing = buildDailyBriefing({
    now,
    city: 'Surat',
    weather: '28°C, clear, source Open-Meteo',
    tasks: [
      { id: 1, text: 'Finish commerce revision', done: false },
      { id: 2, text: 'Review project plan', done: false },
      { id: 3, text: 'Old task', done: true }
    ],
    calendar: [
      { id: 10, date: today, time: '10:30', title: 'Study session' },
      { id: 11, date: tomorrow, time: '09:00', title: 'Project review' },
      { id: 12, time: '15:00', title: 'Legacy item without date' }
    ]
  });

  assert.match(briefing, /DAILY BRIEFING/);
  assert.match(briefing, /Location: Surat/);
  assert.match(briefing, /Weather: 28°C/);
  assert.match(briefing, /2 open · 1 completed/);
  assert.match(briefing, /Suggested first focus: Finish commerce revision/);
  assert.match(briefing, /Study session/);
  assert.match(briefing, /Project review/);
  assert.match(briefing, /1 saved calendar item\(s\) do not have a valid date/);
  assert.doesNotMatch(briefing, /Legacy item without date/);
  assert.match(briefing, /not uploaded/);
});

test('daily briefing tolerates missing collections and missing location/weather', () => {
  const briefing = buildDailyBriefing({
    now: new Date(2026, 11, 6, 9, 0, 0),
    tasks: null,
    calendar: null
  });
  assert.match(briefing, /Location: Not set/);
  assert.match(briefing, /Weather: Not loaded/);
  assert.match(briefing, /0 open · 0 completed/);
  assert.match(briefing, /No open tasks are saved/);
  assert.match(briefing, /No dated calendar events remain today/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeSessions,
  addSession,
  getTodayStats,
  getLast7Days,
  exportSessionsCsv,
} from '../src/history.js';

test('sanitizeSessions filters malformed entries safely', () => {
  assert.deepEqual(sanitizeSessions(null), []);
  assert.deepEqual(sanitizeSessions('bad'), []);
  const cleaned = sanitizeSessions([
    null,
    { bad: true },
    { completedAt: '2026-12-16T08:00:00.000Z', date: '2026-12-16', minutes: 25, intention: '  Write docs  ' },
  ]);
  assert.equal(cleaned.length, 1);
  assert.equal(cleaned[0].intention, 'Write docs');
});

test('addSession, getTodayStats, and getLast7Days compute focus rhythm accurately', () => {
  const day1 = new Date(2026, 11, 15, 10, 0, 0);
  const day2a = new Date(2026, 11, 16, 9, 30, 0);
  const day2b = new Date(2026, 11, 16, 11, 0, 0);

  let sessions = [];
  sessions = addSession(sessions, { presetId: 'focus', minutes: 25, intention: 'Design', now: day1 });
  sessions = addSession(sessions, { presetId: 'deep', minutes: 50, intention: 'Refactor audio', now: day2a });
  sessions = addSession(sessions, { presetId: 'focus', minutes: 25, intention: 'Ship release', now: day2b });

  const today = getTodayStats(sessions, day2b);
  assert.equal(today.count, 2);
  assert.equal(today.totalMinutes, 75);

  const last7 = getLast7Days(sessions, day2b);
  assert.equal(last7.length, 7);
  assert.equal(last7[6].isToday, true);
  assert.equal(last7[6].minutes, 75);
  assert.equal(last7[5].minutes, 25);
  assert.equal(last7[0].minutes, 0);
});

test('exportSessionsCsv escapes quotes and commas cleanly', () => {
  const csv = exportSessionsCsv([
    {
      date: '2026-12-16',
      completedAt: '2026-12-16T10:00:00.000Z',
      presetId: 'focus',
      minutes: 25,
      intention: 'Review "PR #12", fix bug',
    },
  ]);
  const lines = csv.split('\n');
  assert.equal(lines[0], 'date,completed_at,preset,minutes,intention');
  assert.equal(
    lines[1],
    '2026-12-16,2026-12-16T10:00:00.000Z,focus,25,"Review ""PR #12"", fix bug"'
  );
});

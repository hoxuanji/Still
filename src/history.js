import { getDateKey } from './timer.js';

const MAX_SESSIONS = 200;

export function sanitizeSessions(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === 'object' && typeof item.completedAt === 'string')
    .map((item) => ({
      id: typeof item.id === 'string' ? item.id : String(item.completedAt),
      date: typeof item.date === 'string' ? item.date : getDateKey(new Date(item.completedAt)),
      completedAt: item.completedAt,
      presetId: typeof item.presetId === 'string' ? item.presetId : 'focus',
      minutes: Math.max(1, Math.round(Number(item.minutes) || 25)),
      intention: typeof item.intention === 'string' ? item.intention.trim().slice(0, 80) : '',
    }))
    .slice(0, MAX_SESSIONS);
}

export function addSession(sessions, { presetId, minutes, intention = '', now = new Date() }) {
  const entry = {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    date: getDateKey(now),
    completedAt: now.toISOString(),
    presetId,
    minutes: Math.max(1, Math.round(minutes)),
    intention: String(intention || '').trim().slice(0, 80),
  };
  return [entry, ...sanitizeSessions(sessions)].slice(0, MAX_SESSIONS);
}

export function getTodayStats(sessions, now = new Date()) {
  const today = getDateKey(now);
  const todaySessions = sessions.filter((s) => s.date === today);
  const totalMinutes = todaySessions.reduce((sum, s) => sum + s.minutes, 0);
  return {
    date: today,
    count: todaySessions.length,
    totalMinutes,
    sessions: todaySessions,
  };
}

export function getLast7Days(sessions, now = new Date()) {
  const countsByDate = new Map();
  for (const s of sessions) {
    const prev = countsByDate.get(s.date) || { count: 0, minutes: 0 };
    countsByDate.set(s.date, { count: prev.count + 1, minutes: prev.minutes + s.minutes });
  }

  const days = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const key = getDateKey(d);
    const label = d.toLocaleDateString('en-US', { weekday: 'narrow' });
    const entry = countsByDate.get(key) || { count: 0, minutes: 0 };
    days.push({
      date: key,
      label,
      count: entry.count,
      minutes: entry.minutes,
      isToday: offset === 0,
    });
  }
  return days;
}

export function exportSessionsCsv(sessions) {
  const header = 'date,completed_at,preset,minutes,intention';
  const rows = sessions.map((s) => {
    const escaped = `"${String(s.intention || '').replace(/"/g, '""')}"`;
    return `${s.date},${s.completedAt},${s.presetId},${s.minutes},${escaped}`;
  });
  return [header, ...rows].join('\n');
}

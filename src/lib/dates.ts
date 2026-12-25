export function toDateStr(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function toMonthKey(d: Date | string = new Date()): string {
  if (typeof d === 'string') return d.slice(0, 7);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toDateStr(dt);
}

export function advanceCycleDate(dateStr: string, cycle: 'once' | 'weekly' | 'monthly' | 'quarterly' | 'yearly', dueDay: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (cycle === 'weekly') {
    dt.setDate(dt.getDate() + 7);
    return toDateStr(dt);
  }
  if (cycle === 'monthly') {
    const next = new Date(dt.getFullYear(), dt.getMonth() + 1, 1);
    const maxDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(dueDay, maxDay));
    return toDateStr(next);
  }
  if (cycle === 'quarterly') {
    const next = new Date(dt.getFullYear(), dt.getMonth() + 3, 1);
    const maxDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(dueDay, maxDay));
    return toDateStr(next);
  }
  if (cycle === 'yearly') {
    const next = new Date(dt.getFullYear() + 1, dt.getMonth(), 1);
    const maxDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(dueDay, maxDay));
    return toDateStr(next);
  }
  return dateStr;
}

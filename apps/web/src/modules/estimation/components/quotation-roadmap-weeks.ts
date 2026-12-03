/**
 * The roadmap uses relative weeks, not calendar dates. Each week starts at
 * (week - 1) / horizon, the same coordinate system as its phase bars.
 * Fractional horizons (e.g. 3.5) expose the partially occupied final week.
 */
export function quotationRoadmapWeekTicks(horizon: number): number[] {
  if (!Number.isFinite(horizon) || horizon <= 0) return [1];
  const last = Math.max(1, Math.ceil(horizon));
  const interval = last <= 12 ? 1
    : last <= 24 ? 2
    : last <= 52 ? 4
    : last <= 104 ? 8
    : last <= 208 ? 16
    : last <= 416 ? 32 : 52;
  const weeks: number[] = [];
  for (let week = 1; week <= last; week += interval) weeks.push(week);
  if (weeks[weeks.length - 1] !== last) {
    // Avoid two nearly coincident labels near the right edge.
    if (last - weeks[weeks.length - 1]! <= interval / 2 && weeks.length > 1)
      weeks.pop();
    weeks.push(last);
  }
  return weeks;
}

export function quotationRoadmapWeekOffset(week: number, horizon: number): number {
  if (!Number.isFinite(horizon) || horizon <= 0) return 0;
  return Math.max(0, Math.min(100, (week - 1) / horizon * 100));
}

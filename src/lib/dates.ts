const DAY_MS = 24 * 60 * 60 * 1000;

const shortDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});

function parseDay(day: string) {
  return new Date(`${day}T00:00:00`);
}

export function formatDay(day: string) {
  return shortDate.format(parseDay(day));
}

export function formatRange(start: string, end: string) {
  return `${formatDay(start)} – ${formatDay(end)}`;
}

export function daysUntil(day: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parseDay(day).getTime() - today.getTime()) / DAY_MS);
}

export function daysBetween(start: string, end: string) {
  return Math.round(
    (parseDay(end).getTime() - parseDay(start).getTime()) / DAY_MS
  );
}

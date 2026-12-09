const COLOMBO_TIME_ZONE = "Asia/Colombo";
const COLOMBO_OFFSET_MINUTES = 5 * 60 + 30;

function toDate(value: Date | string | number): Date {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00+05:30`);
  }
  return value instanceof Date ? value : new Date(value);
}

/** Formats a date using the Asia/Colombo calendar date. */
export function formatDate(value: Date | string | number): string {
  return new Intl.DateTimeFormat("en-LK", {
    day: "2-digit",
    month: "short",
    timeZone: COLOMBO_TIME_ZONE,
    year: "numeric",
  }).format(toDate(value));
}

/** Formats an HH:mm wall-clock value as a 12-hour Asia/Colombo time. */
export function formatTime(value: string): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) {
    throw new RangeError(`Invalid time value: ${value}`);
  }

  const [, hour, minute] = match;
  const utcMilliseconds =
    Date.UTC(2020, 0, 1, Number(hour), Number(minute)) -
    COLOMBO_OFFSET_MINUTES * 60_000;

  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: COLOMBO_TIME_ZONE,
  }).format(utcMilliseconds);
}

/** Formats a date and time together in Asia/Colombo. */
export function formatDateTime(value: Date | string | number): string {
  return new Intl.DateTimeFormat("en-LK", {
    day: "2-digit",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    timeZone: COLOMBO_TIME_ZONE,
    year: "numeric",
  }).format(toDate(value));
}

/** Formats a LKR amount with two decimal places. */
export function formatLkr(value: number): string {
  const amount = new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

  return `Rs. ${amount}`;
}

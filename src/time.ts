// Firebase server timestamps are Unix milliseconds. Never invent a missing date.
function validTime(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value > 0 &&
    value <= 8640000000000000
  );
}

export function relativeTime(
  value: unknown,
  mn: boolean,
  now = Date.now(),
): string {
  if (!validTime(value) || !validTime(now)) return "—";
  const minutes = Math.floor((now - value) / 60000);
  if (minutes < 1) return mn ? "Саяхан" : "Just now";
  const unit = minutes < 60 ? "minute" : minutes < 1440 ? "hour" : "day";
  const count = Math.floor(
    minutes / (unit === "minute" ? 1 : unit === "hour" ? 60 : 1440),
  );
  // Use consistent Mongolian wording even on runtimes with English-only locale data.
  if (mn) {
    const words = { minute: "минутын", hour: "цагийн", day: "өдрийн" };
    return count + " " + words[unit] + " өмнө";
  }
  try {
    if (
      typeof Intl !== "undefined" &&
      typeof Intl.RelativeTimeFormat === "function"
    ) {
      return new Intl.RelativeTimeFormat("en").format(-count, unit);
    }
  } catch {
    // Some partial Intl implementations expose a constructor without locale support.
  }
  return count + " " + unit + (count === 1 ? "" : "s") + " ago";
}

export function calendarDate(
  value: unknown,
  mn: boolean,
  long = false,
): string {
  const iso = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (!iso && !validTime(value)) return "";
  const date = new Date(iso ? value + "T12:00:00" : Number(value));
  if (!Number.isFinite(date.getTime())) return "";
  const year = date.getFullYear(),
    month = date.getMonth() + 1,
    day = date.getDate();
  if (
    iso &&
    (month !== Number(value.slice(5, 7)) || day !== Number(value.slice(8)))
  )
    return "";
  try {
    if (
      typeof Intl !== "undefined" &&
      typeof Intl.DateTimeFormat === "function"
    ) {
      const formatter = new Intl.DateTimeFormat(mn ? "mn-MN" : "en-US", {
        year: "numeric",
        month: long ? "long" : "numeric",
        day: "numeric",
      });
      if (formatter.resolvedOptions().locale.startsWith(mn ? "mn" : "en"))
        return formatter.format(date);
    }
  } catch {
    // The local calendar components remain available without Intl.
  }
  return mn
    ? year + " оны " + month + "-р сарын " + day
    : month + "/" + day + "/" + year;
}

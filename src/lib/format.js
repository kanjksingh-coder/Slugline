// Date/time formatting helpers. Display in viewer's timezone; retain source timezone in details.
import { format, formatDistanceToNow, isToday, isTomorrow, isThisYear, parseISO } from "date-fns";

export function formatTimeEntry(entry, viewerTimezone) {
  if (!entry) return null;
  if (entry.precision === "unknown" || (!entry.starts_at && !entry.local_date)) {
    return { label: "Date unspecified", detail: entry.raw_text || "", kind: entry.kind };
  }
  if (entry.precision === "date_only" || (entry.local_date && !entry.starts_at)) {
    const d = parseISO(entry.local_date);
    const label = format(d, "MMM d, yyyy");
    return { label, detail: "Time unspecified", kind: entry.kind, dateOnly: true };
  }
  // exact
  const d = parseISO(entry.starts_at);
  const label = format(d, "EEE, MMM d · h:mm a");
  let detail = "";
  if (entry.ends_at) {
    const e = parseISO(entry.ends_at);
    detail = `${format(e, "h:mm a")}`;
    return { label: `${label} – ${detail}`, detail: entry.timezone || "", kind: entry.kind };
  }
  return { label, detail: entry.timezone || "", kind: entry.kind };
}

export function deadlineLabel(entry) {
  if (!entry) return "";
  const f = formatTimeEntry(entry);
  if (!f) return "";
  const kindMap = {
    registration_deadline: "RSVP deadline",
    application_deadline: "Apply by",
    registration_opens: "Registration opens",
    event_session: "Event",
  };
  return `${kindMap[entry.kind] || "Deadline"}: ${f.label}`;
}

export function relativeDate(iso) {
  if (!iso) return "";
  try {
    const d = parseISO(iso);
    if (isToday(d)) return "Today";
    if (isTomorrow(d)) return "Tomorrow";
    if (!isThisYear(d)) return format(d, "MMM d, yyyy");
    return format(d, "MMM d");
  } catch {
    return "";
  }
}

export function timeUntil(iso) {
  if (!iso) return "";
  try {
    return formatDistanceToNow(parseISO(iso), { addSuffix: true });
  } catch {
    return "";
  }
}

export function isDatePassed(entry) {
  if (!entry) return false;
  if (entry.precision === "unknown") return false;
  if (entry.precision === "date_only" || (entry.local_date && !entry.starts_at)) {
    // passed only after local date ends
    const d = parseISO(entry.local_date);
    d.setDate(d.getDate() + 1);
    return d < new Date();
  }
  if (entry.starts_at) return new Date(entry.starts_at) < new Date();
  return false;
}
// ICS export — deterministic serialization. No invented durations.
// Date-only entries use VALUE=DATE; exact instants use UTC (Z). Deadlines carry no end.
function escapeIcs(text) {
  if (!text) return "";
  return String(text)
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

function toIcsDateUTC(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

function toIcsDateOnly(dateStr) {
  // dateStr is YYYY-MM-DD
  return dateStr.replace(/-/g, "");
}

function nextDay(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + 1);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
}

// entry: { kind, precision, starts_at, ends_at, local_date, timezone, raw_text }
// opportunity: { title, summary }
export function buildIcs(entry, opportunity) {
  const uid = `campus-signal-${opportunity.id}-${entry.id}@campus-signal`;
  const dtstamp = toIcsDateUTC(new Date().toISOString());
  const isDeadline = entry.kind === "registration_deadline" || entry.kind === "application_deadline";
  const isDateOnly = entry.precision === "date_only" || (entry.local_date && !entry.starts_at);
  const isUnknown = entry.precision === "unknown" || (!entry.starts_at && !entry.local_date);

  if (isUnknown) {
    // Cannot export unresolved entries
    return null;
  }

  let lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Campus Signal//EN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${dtstamp}`,
    `SUMMARY:${escapeIcs(opportunity.title)}`,
  ];

  if (opportunity.summary) {
    let desc = opportunity.summary;
    if (isDeadline) desc = `Deadline: ${desc}`;
    if (entry.raw_text) desc += `\n\nSource text: ${entry.raw_text}`;
    lines.push(`DESCRIPTION:${escapeIcs(desc)}`);
  }

  if (isDateOnly) {
    lines.push(`DTSTART;VALUE=DATE:${toIcsDateOnly(entry.local_date)}`);
    // Date-only deadline: no invented end. If it's an event with an end date, emit exclusive next-day end.
    if (entry.end_local_date && !isDeadline) {
      lines.push(`DTEND;VALUE=DATE:${toIcsDateOnly(entry.end_local_date)}`);
    }
  } else {
    // Exact instant in UTC
    lines.push(`DTSTART:${toIcsDateUTC(entry.starts_at)}`);
    if (entry.ends_at && !isDeadline) {
      lines.push(`DTEND:${toIcsDateUTC(entry.ends_at)}`);
    }
  }

  lines.push("SEQUENCE:0");
  lines.push("END:VEVENT");
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function downloadIcs(entry, opportunity) {
  const ics = buildIcs(entry, opportunity);
  if (!ics) return false;
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const safeTitle = (opportunity.title || "event").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  a.download = `${safeTitle}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}
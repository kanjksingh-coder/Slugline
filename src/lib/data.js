// Data-loading helpers — batch-load opportunities with their related records.
// Server does the filtering; we join client-side by opportunity_id.
import { base44 } from "@/api/base44Client";

// Retry a read on rate-limit errors with exponential backoff so concurrent
// bursts (several pages each firing multiple filter calls) don't surface as
// hard errors to the user.
async function withRetry(fn, retries = 3) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      const rateLimited = /rate limit/i.test(e?.message || "");
      if (attempt >= retries || !rateLimited) throw e;
      await new Promise((r) => setTimeout(r, 800 * Math.pow(2, attempt)));
    }
  }
}

// Load a page of opportunities with their time entries and locations attached.
export async function loadOpportunitiesWithRelations(query = {}, options = {}) {
  const oppsResp = await withRetry(() => base44.entities.Opportunity.filter(query, {
    sort: options.sort || "-created_date",
    limit: options.limit || 50,
    ...options.cursorOpts,
  }));
  const opps = oppsResp.items || [];
  if (opps.length === 0) return { items: [], next_cursor: oppsResp.next_cursor, has_more: oppsResp.has_more };

  const ids = opps.map((o) => o.id);
  const [timesResp, locsResp, actionsResp] = await Promise.all([
    withRetry(() => base44.entities.TimeEntry.filter({ opportunity_id: { $in: ids } }, { limit: 500 })),
    withRetry(() => base44.entities.Location.filter({ opportunity_id: { $in: ids } }, { limit: 500 })),
    withRetry(() => base44.entities.ActionLink.filter({ opportunity_id: { $in: ids } }, { limit: 500 })),
  ]);

  const timesByOpp = {};
  (timesResp.items || []).forEach((t) => {
    (timesByOpp[t.opportunity_id] = timesByOpp[t.opportunity_id] || []).push(t);
  });
  const locsByOpp = {};
  (locsResp.items || []).forEach((l) => {
    locsByOpp[l.opportunity_id] = l;
  });
  const linksByOpp = {};
  (actionsResp.items || []).forEach((l) => {
    (linksByOpp[l.opportunity_id] = linksByOpp[l.opportunity_id] || []).push(l);
  });

  const items = opps.map((o) => ({
    ...o,
    time_entries: (timesByOpp[o.id] || []).sort(sortTimeEntries),
    location: locsByOpp[o.id] || null,
    action_links: linksByOpp[o.id] || [],
  }));

  return { items, next_cursor: oppsResp.next_cursor, has_more: oppsResp.has_more };
}

function sortTimeEntries(a, b) {
  const order = { event_session: 0, registration_deadline: 1, application_deadline: 2, registration_opens: 3 };
  const oa = order[a.kind] ?? 9;
  const ob = order[b.kind] ?? 9;
  if (oa !== ob) return oa - ob;
  const da = a.starts_at || a.local_date || "9999";
  const db = b.starts_at || b.local_date || "9999";
  return da.localeCompare(db);
}

// Load a single opportunity's full detail.
export async function loadOpportunityDetail(id) {
  const opp = await withRetry(() => base44.entities.Opportunity.get(id));
  if (!opp) return null;
  const [timesResp, locsResp, linksResp, evidenceResp, reviewsResp, actionResp] = await Promise.all([
    withRetry(() => base44.entities.TimeEntry.filter({ opportunity_id: id }, { limit: 100 })),
    withRetry(() => base44.entities.Location.filter({ opportunity_id: id }, { limit: 10 })),
    withRetry(() => base44.entities.ActionLink.filter({ opportunity_id: id }, { limit: 50 })),
    withRetry(() => base44.entities.Evidence.filter({ opportunity_id: id }, { limit: 100 })),
    withRetry(() => base44.entities.Review.filter({ opportunity_id: id }, { limit: 50 })),
    withRetry(() => base44.entities.UserAction.filter({ opportunity_id: id }, { limit: 5 })),
  ]);
  return {
    ...opp,
    time_entries: (timesResp.items || []).sort(sortTimeEntries),
    location: (locsResp.items || [])[0] || null,
    action_links: linksResp.items || [],
    evidence: evidenceResp.items || [],
    reviews: reviewsResp.items || [],
    user_action: (actionResp.items || [])[0] || null,
  };
}

// Get the next actionable date for an opportunity (earliest future time entry).
export function getNextActionDate(timeEntries) {
  if (!timeEntries || !timeEntries.length) return null;
  const now = Date.now();
  const future = timeEntries
    .filter((t) => {
      const d = t.starts_at || (t.local_date ? `${t.local_date}T23:59:59` : null);
      return d && new Date(d).getTime() >= now - 86400000;
    })
    .sort((a, b) => {
      const da = new Date(a.starts_at || `${a.local_date}T23:59:59`).getTime();
      const db = new Date(b.starts_at || `${b.local_date}T23:59:59`).getTime();
      return da - db;
    });
  return future[0] || null;
}

export function getDeadline(timeEntries) {
  if (!timeEntries || !timeEntries.length) return null;
  return timeEntries.find((t) => t.kind === "registration_deadline" || t.kind === "application_deadline") || null;
}

export function getEventSession(timeEntries) {
  if (!timeEntries || !timeEntries.length) return null;
  return timeEntries.find((t) => t.kind === "event_session") || null;
}

// Load user actions (saved/hidden) for a set of opportunities.
export async function loadUserActions(opportunityIds) {
  if (!opportunityIds.length) return {};
  const resp = await withRetry(() => base44.entities.UserAction.filter({ opportunity_id: { $in: opportunityIds } }, { limit: 500 }));
  const map = {};
  (resp.items || []).forEach((a) => { map[a.opportunity_id] = a; });
  return map;
}

// Toggle saved state.
export async function toggleSaved(opportunityId, currentAction) {
  if (currentAction) {
    const updated = await base44.entities.UserAction.update(currentAction.id, { saved: !currentAction.saved });
    return updated;
  }
  return await base44.entities.UserAction.create({ opportunity_id: opportunityId, saved: true });
}

export async function toggleHidden(opportunityId, currentAction) {
  if (currentAction) {
    const updated = await base44.entities.UserAction.update(currentAction.id, { hidden: !currentAction.hidden });
    return updated;
  }
  return await base44.entities.UserAction.create({ opportunity_id: opportunityId, hidden: true });
}
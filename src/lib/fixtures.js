// Synthetic fixtures — clearly labeled as synthetic. Used for repeatable demos.
// Each fixture is a pasted announcement with a source label, plus the EXPECTED extracted result
// so the demo can seed without calling the LLM.
import { base44 } from "@/api/base44Client";
import { resolveLocationFromCandidate } from "./venues";

export const FIXTURES = [
  {
    source_label: "#robotics-club (synthetic)",
    source_url: "https://example.slack.com/channels/robotics",
    published_at: "2026-10-08T14:30:00Z",
    source_timezone: "America/Los_Angeles",
    text: `🤖 Robotics Workshop: Intro to ROS2

Hey everyone! The Robotics Club is hosting an intro workshop on ROS2 next Thursday, October 15 at 6:00 PM in Baskin Engineering, Room 101. We'll cover nodes, topics, and build a simple publisher.

RSVP by October 13 so we know how much pizza to order. Sign up at https://robotics-club.ucsc.edu/rsvp

See you there!
— Jamie (Robotics Club officer)`,
    expected: {
      title: "Intro to ROS2 Workshop",
      kind: "event",
      summary: "The Robotics Club hosts an intro workshop on ROS2 covering nodes, topics, and building a simple publisher.",
      hosts: ["Robotics Club"],
      tags: ["robotics", "workshop", "ROS2"],
      time_entries: [
        { kind: "event_session", raw_text: "next Thursday, October 15 at 6:00 PM", local_date: "2026-10-15", local_time: "18:00", timezone: "America/Los_Angeles", precision: "exact", resolution_status: "explicit" },
        { kind: "registration_deadline", raw_text: "RSVP by October 13", local_date: "2026-10-13", precision: "date_only", resolution_status: "explicit" },
      ],
      location: { mode: "physical", venue_name: "Baskin Engineering", room: "101" },
      action_links: [
        { kind: "register", label: "RSVP", url: "https://robotics-club.ucsc.edu/rsvp" },
      ],
      evidence: [
        { field_path: "title", quote: "Intro to ROS2 Workshop" },
        { field_path: "summary", quote: "The Robotics Club is hosting an intro workshop on ROS2" },
        { field_path: "time_entries[0]", quote: "next Thursday, October 15 at 6:00 PM in Baskin Engineering" },
        { field_path: "time_entries[1]", quote: "RSVP by October 13" },
        { field_path: "location", quote: "Baskin Engineering, Room 101" },
        { field_path: "action_links[0]", quote: "Sign up at https://robotics-club.ucsc.edu/rsvp" },
      ],
      uncertainty_reasons: [],
    },
  },
  {
    source_label: "#internships (synthetic)",
    source_url: "https://example.slack.com/channels/internships",
    published_at: "2026-10-09T17:00:00Z",
    source_timezone: "America/Los_Angeles",
    text: `NASA Internship Program — Summer 2027 applications open!

Applications for the NASA Summer 2027 internship are now open. Apply by November 1. This is a 10-week paid internship at Ames Research Center. Open to US citizens currently enrolled in a STEM degree.

Apply here: https://intern.nasa.gov/apply

No specific event date — this is an application opportunity.`,
    expected: {
      title: "NASA Summer 2027 Internship",
      kind: "application",
      summary: "10-week paid internship at Ames Research Center, open to US citizens enrolled in a STEM degree.",
      hosts: ["NASA"],
      tags: ["internships", "research", "STEM", "career"],
      eligibility_text: "Open to US citizens currently enrolled in a STEM degree.",
      time_entries: [
        { kind: "application_deadline", raw_text: "Apply by November 1", local_date: "2026-11-01", precision: "date_only", resolution_status: "explicit" },
      ],
      location: { mode: "physical", venue_name: "Ames Research Center" },
      action_links: [
        { kind: "apply", label: "Apply", url: "https://intern.nasa.gov/apply" },
      ],
      evidence: [
        { field_path: "title", quote: "NASA Internship Program — Summer 2027 applications open" },
        { field_path: "summary", quote: "10-week paid internship at Ames Research Center" },
        { field_path: "eligibility_text", quote: "Open to US citizens currently enrolled in a STEM degree" },
        { field_path: "time_entries[0]", quote: "Apply by November 1" },
        { field_path: "action_links[0]", quote: "Apply here: https://intern.nasa.gov/apply" },
      ],
      uncertainty_reasons: [],
    },
  },
  {
    source_label: "#career (synthetic)",
    source_url: "https://example.slack.com/channels/career",
    published_at: "2026-10-10T15:00:00Z",
    source_timezone: "America/Los_Angeles",
    text: `Tech Career Fair — this Friday!

The Career Center is hosting the annual Tech Career Fair this Friday from 10 AM to 3 PM at the West Field House. 40+ companies attending. Bring resumes!

Register at https://careers.ucsc.edu/fair — registration closes Thursday at midnight.

Online option: https://careers.ucsc.edu/virtual-fair`,
    expected: {
      title: "Tech Career Fair",
      kind: "event",
      summary: "Annual tech career fair with 40+ companies attending, hosted by the Career Center.",
      hosts: ["Career Center"],
      tags: ["career", "career fair", "internships"],
      time_entries: [
        { kind: "event_session", raw_text: "this Friday from 10 AM to 3 PM", local_date: "2026-10-16", local_time: "10:00", end_local_date: "2026-10-16", end_local_time: "15:00", timezone: "America/Los_Angeles", precision: "exact", resolution_status: "inferred" },
        { kind: "registration_deadline", raw_text: "registration closes Thursday at midnight", local_date: "2026-10-15", local_time: "23:59", timezone: "America/Los_Angeles", precision: "exact", resolution_status: "inferred" },
      ],
      location: { mode: "hybrid", venue_name: "West Field House", online_url: "https://careers.ucsc.edu/virtual-fair" },
      action_links: [
        { kind: "register", label: "Register", url: "https://careers.ucsc.edu/fair" },
        { kind: "join_online", label: "Join online", url: "https://careers.ucsc.edu/virtual-fair" },
      ],
      evidence: [
        { field_path: "title", quote: "Tech Career Fair" },
        { field_path: "summary", quote: "40+ companies attending" },
        { field_path: "time_entries[0]", quote: "this Friday from 10 AM to 3 PM at the West Field House" },
        { field_path: "time_entries[1]", quote: "registration closes Thursday at midnight" },
        { field_path: "location", quote: "West Field House" },
        { field_path: "action_links[0]", quote: "Register at https://careers.ucsc.edu/fair" },
      ],
      uncertainty_reasons: ["'this Friday' inferred from publication date — please confirm"],
    },
  },
  {
    source_label: "#research (synthetic)",
    source_url: "https://example.slack.com/channels/research",
    published_at: "2026-10-07T20:00:00Z",
    source_timezone: "America/Los_Angeles",
    text: `Anyone know when the bio lab study group meets? Just wondering.`,
    expected: null, // non-event chat — should be ignored
  },
];

// Persist a fixture's expected result directly (no LLM call) — for demo seeding.
export async function seedFixture(fixture, campusId = "ucsc") {
  if (!fixture.expected) {
    // ignored — record the source message only
    await base44.entities.SourceMessage.create({
      source_label: fixture.source_label,
      text: fixture.text,
      source_url: fixture.source_url,
      published_at: fixture.published_at,
      source_timezone: fixture.source_timezone,
    });
    return { created: 0, ignored: true };
  }

  const e = fixture.expected;
  const sourceMsg = await base44.entities.SourceMessage.create({
    source_label: fixture.source_label,
    text: fixture.text,
    source_url: fixture.source_url,
    published_at: fixture.published_at,
    source_timezone: fixture.source_timezone,
  });

  // Find or create host
  const existing = await base44.entities.Host.filter({ name: { $regex: e.hosts[0], $options: "i" } }, { limit: 1 });
  let host;
  if (existing.items && existing.items.length) {
    host = existing.items[0];
  } else {
    host = await base44.entities.Host.create({ name: e.hosts[0], verified: true });
  }

  const reviewStatus = e.uncertainty_reasons && e.uncertainty_reasons.length ? "needs_review" : "ready";
  const opp = await base44.entities.Opportunity.create({
    title: e.title,
    kind: e.kind,
    summary: e.summary,
    tags: e.tags,
    eligibility_text: e.eligibility_text || null,
    lifecycle: "active",
    review_status: reviewStatus,
    version: 1,
    source_label: fixture.source_label,
    source_url: fixture.source_url,
    published_at: fixture.published_at,
    host_names: e.hosts,
    uncertainty_reasons: e.uncertainty_reasons || [],
  });

  for (const te of e.time_entries) {
    let starts_at = null, ends_at = null;
    if (te.precision === "exact" && te.local_date && te.local_time) {
      starts_at = new Date(`${te.local_date}T${te.local_time}`).toISOString();
      if (te.end_local_date && te.end_local_time) {
        ends_at = new Date(`${te.end_local_date}T${te.end_local_time}`).toISOString();
      }
    }
    await base44.entities.TimeEntry.create({
      opportunity_id: opp.id,
      kind: te.kind,
      starts_at,
      ends_at,
      local_date: te.local_date || null,
      local_time: te.local_time || null,
      end_local_date: te.end_local_date || null,
      end_local_time: te.end_local_time || null,
      timezone: te.timezone || null,
      precision: te.precision,
      raw_text: te.raw_text,
      resolution_status: te.resolution_status,
    });
  }

  if (e.location) {
    const loc = resolveLocationFromCandidate(e.location, campusId);
    await base44.entities.Location.create({ opportunity_id: opp.id, ...loc });
  }

  for (const link of e.action_links || []) {
    if (link.url && /^https?:\/\//i.test(link.url)) {
      await base44.entities.ActionLink.create({
        opportunity_id: opp.id,
        kind: link.kind,
        label: link.label,
        url: link.url,
      });
    }
  }

  for (const ev of e.evidence || []) {
    await base44.entities.Evidence.create({
      opportunity_id: opp.id,
      field_path: ev.field_path,
      quote: ev.quote,
      source_message_id: sourceMsg.id,
    });
  }

  if (e.uncertainty_reasons) {
    for (const reason of e.uncertainty_reasons) {
      await base44.entities.Review.create({
        opportunity_id: opp.id,
        field_path: "general",
        proposed_value: "",
        reason,
        status: "pending",
      });
    }
  }

  return { created: 1, ignored: false, opportunity_id: opp.id };
}
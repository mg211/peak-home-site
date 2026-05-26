/**
 * Attribution Store (In-Memory)
 * ==============================
 *
 * WHAT IS AN ATTRIBUTION STORE?
 * This module stores all the attribution data and events received from the
 * frontend. In a production system, this data would go into a database
 * (PostgreSQL, BigQuery, or a CDP like Segment). Here we use an in-memory
 * array for simplicity — it's perfect for demos and learning.
 *
 * WHAT DATA DO WE STORE?
 * Every event received by our tracking endpoints gets a full record including:
 *   - The event name (phone_click, generate_lead, etc.)
 *   - Attribution data: utm_source, utm_medium, utm_campaign, gclid, fbclid
 *   - The landing page (which page the visitor first saw)
 *   - A session ID to group events from the same visit
 *   - Timestamp of the event
 *   - The page the user was on when they converted
 *
 * WHY IS THIS VALUABLE?
 * With this data you can answer questions like:
 *   - Which Google Ads campaigns generate the most phone calls?
 *   - Do Facebook visitors convert at a higher rate than organic search?
 *   - What's the most common landing page before a lead form submission?
 *   - How long does it take from landing to lead on average?
 *
 * PRIVACY NOTE:
 * In production, be sure to comply with GDPR/CCPA. Don't store PII
 * (names, emails, phone numbers) in the attribution log without consent.
 * Store only the tracking/session data in this table.
 */

export interface StoredEvent {
  id: string;
  event_name: string;
  page: string;
  timestamp: string;
  user_agent?: string;
  attribution: {
    utm_source?: string | null;
    utm_medium?: string | null;
    utm_campaign?: string | null;
    utm_content?: string | null;
    utm_term?: string | null;
    gclid?: string | null;
    fbclid?: string | null;
    landing_page?: string | null;
    referrer?: string | null;
    session_id?: string | null;
  } | null;
  payload: Record<string, unknown>;
}

/**
 * In-memory event store.
 * Resets on server restart — acceptable for a demo/training environment.
 * In production: insert into PostgreSQL, BigQuery, or push to a message queue.
 */
const eventLog: StoredEvent[] = [];

/**
 * Maximum number of events to keep in memory.
 * Prevents unbounded memory growth in long-running demo sessions.
 */
const MAX_EVENTS = 1000;

/**
 * Generate a simple unique ID for each stored event.
 */
function generateId(): string {
  return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Save an incoming event to the in-memory store.
 *
 * @param eventName - The event type (e.g., "phone_click", "generate_lead")
 * @param payload   - The full request body from the frontend
 * @returns The saved StoredEvent record
 */
export function saveEvent(
  eventName: string,
  payload: Record<string, unknown>
): StoredEvent {
  const record: StoredEvent = {
    id: generateId(),
    event_name: eventName,
    page: (payload.page as string) ?? "unknown",
    timestamp: (payload.timestamp as string) ?? new Date().toISOString(),
    user_agent: payload.user_agent as string | undefined,
    attribution: (payload.attribution as StoredEvent["attribution"]) ?? null,
    payload: {
      ...payload,
      // Remove fields we've already promoted to top-level
      attribution: undefined,
      page: undefined,
      timestamp: undefined,
      user_agent: undefined,
    },
  };

  eventLog.push(record);

  // Rotate out old events if we hit the limit (FIFO)
  if (eventLog.length > MAX_EVENTS) {
    eventLog.shift();
  }

  return record;
}

/**
 * Retrieve all stored events.
 * Used by the debug endpoint GET /api/attribution-data.
 */
export function getAllEvents(): StoredEvent[] {
  return [...eventLog]; // Return a copy to prevent external mutation
}

/**
 * Retrieve events filtered by event name.
 * Useful for seeing only leads, or only phone clicks.
 */
export function getEventsByType(eventName: string): StoredEvent[] {
  return eventLog.filter((e) => e.event_name === eventName);
}

/**
 * Get a summary of event counts grouped by source.
 * This is a simple attribution report — how many events came from each channel.
 */
export function getAttributionSummary(): Record<string, number> {
  const summary: Record<string, number> = {};

  for (const event of eventLog) {
    const source = event.attribution?.utm_source ?? "direct";
    summary[source] = (summary[source] ?? 0) + 1;
  }

  return summary;
}

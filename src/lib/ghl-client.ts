/**
 * GoHighLevel (GHL) API client.
 *
 * Uses the Location-level API (v1) which is the simplest auth model:
 *   - GHL_API_KEY      — the Location API Key from GHL (Settings → Business Info → API Key)
 *   - GHL_LOCATION_ID  — optional; some endpoints need it, others don't for v1 Location keys
 *
 * If/when we move to Agency / OAuth tokens, swap this for the v2 endpoints.
 */

export interface GhlContact {
  id: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  email?: string;
  phone?: string;
  companyName?: string;
  website?: string;
  address1?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  source?: string;
  tags?: string[];
  dateAdded?: string;
  dateUpdated?: string;
  customField?: Array<{ id: string; value: string }>;
}

interface GhlListResponse {
  contacts: GhlContact[];
  meta?: {
    total?: number;
    nextPageUrl?: string | null;
    startAfter?: number;
    startAfterId?: string;
  };
}

const GHL_BASE = "https://rest.gohighlevel.com/v1";

function getAuth(): { apiKey: string } {
  const apiKey = process.env.GHL_API_KEY;
  if (!apiKey) {
    throw new Error("GHL_API_KEY is not set. Add it to your Railway env vars.");
  }
  return { apiKey };
}

/**
 * Fetch contacts created/updated since `since` (inclusive).
 * Returns the raw list; caller decides what to do with them.
 */
export async function fetchGhlContactsSince(since: Date | null): Promise<GhlContact[]> {
  const { apiKey } = getAuth();
  const params = new URLSearchParams();
  params.set("limit", "100");
  // GHL v1 supports startDate as a unix-ms timestamp. Omit if no `since` to grab the latest 100.
  if (since) {
    params.set("startDate", String(since.getTime()));
  }

  const url = `${GHL_BASE}/contacts/?${params.toString()}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
    },
    // Prevent Next from caching
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`GHL API error ${res.status}: ${text.slice(0, 300)}`);
  }

  const data = (await res.json()) as GhlListResponse;
  return Array.isArray(data.contacts) ? data.contacts : [];
}

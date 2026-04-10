/**
 * GoHighLevel (GHL) API client.
 *
 * Supports both GHL API versions:
 *   - v2 (default) — https://services.leadconnectorhq.com  (Private Integration Tokens, OAuth, Agency tokens)
 *   - v1           — https://rest.gohighlevel.com/v1       (legacy Location API Key)
 *
 * Env vars:
 *   GHL_API_KEY       — required. Bearer token (v1 Location Key or v2 PIT / OAuth token)
 *   GHL_LOCATION_ID   — required for v2; optional for v1
 *   GHL_API_VERSION   — optional, "v1" or "v2" (default: "v2")
 *
 * If you're not sure which version your key is: v2 PIT keys start with "pit-" and
 * v1 Location Keys are long JWT-looking strings. Both work with Bearer auth but
 * hit different base URLs, so this client defaults to v2 and falls back cleanly
 * if you set GHL_API_VERSION=v1.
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

const V1_BASE = "https://rest.gohighlevel.com/v1";
const V2_BASE = "https://services.leadconnectorhq.com";
const V2_VERSION_HEADER = "2021-07-28";

function getConfig() {
  const apiKey = process.env.GHL_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GHL_API_KEY is not set. Add it to your Railway env vars."
    );
  }
  const version = (process.env.GHL_API_VERSION || "v2").toLowerCase();
  const locationId = process.env.GHL_LOCATION_ID;
  if (version === "v2" && !locationId) {
    throw new Error(
      "GHL_LOCATION_ID is required when using the v2 API. Add it to your Railway env vars, or set GHL_API_VERSION=v1."
    );
  }
  return { apiKey, version, locationId };
}

async function fetchV1(since: Date | null, apiKey: string): Promise<GhlContact[]> {
  const params = new URLSearchParams();
  params.set("limit", "100");
  if (since) params.set("startDate", String(since.getTime()));

  const res = await fetch(`${V1_BASE}/contacts/?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`GHL v1 error ${res.status}: ${text.slice(0, 300)}`);
  }

  const data = (await res.json()) as GhlListResponse;
  return Array.isArray(data.contacts) ? data.contacts : [];
}

async function fetchV2(
  since: Date | null,
  apiKey: string,
  locationId: string
): Promise<GhlContact[]> {
  // v2 uses the /contacts/search endpoint with a JSON body and cursor-based
  // pagination via searchAfter. We keep paging until we get an empty page or
  // hit the advertised `total`.
  // See: https://highlevel.stoplight.io/docs/integrations/dbc85e4e82d17-search-contacts
  const all: GhlContact[] = [];
  let searchAfter: unknown[] | undefined;
  const pageLimit = 100;
  const maxPages = 50; // 50 * 100 = 5,000 contacts hard cap

  for (let page = 0; page < maxPages; page++) {
    const body: Record<string, unknown> = {
      locationId,
      pageLimit,
      sort: [{ field: "dateUpdated", direction: "desc" }],
    };

    if (since) {
      body.filters = [
        {
          field: "dateUpdated",
          operator: "range",
          value: { gte: since.toISOString() },
        },
      ];
    }

    if (searchAfter) body.searchAfter = searchAfter;

    const res = await fetch(`${V2_BASE}/contacts/search`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        Version: V2_VERSION_HEADER,
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`GHL v2 error ${res.status}: ${text.slice(0, 400)}`);
    }

    const data = (await res.json()) as {
      contacts?: GhlContact[];
      total?: number;
    } & Record<string, unknown>;

    const contacts = Array.isArray(data.contacts) ? data.contacts : [];
    if (contacts.length === 0) break;
    all.push(...contacts);

    // If we got fewer than a full page, we're done.
    if (contacts.length < pageLimit) break;

    // Use the last contact's dateUpdated + id as the next cursor.
    const last = contacts[contacts.length - 1] as GhlContact & { dateUpdated?: string };
    if (!last?.dateUpdated || !last?.id) break;
    searchAfter = [last.dateUpdated, last.id];

    // Safety: stop if we've already fetched everything.
    if (typeof data.total === "number" && all.length >= data.total) break;
  }

  return all;
}

/**
 * Fetch contacts created or updated since `since`.
 * Dispatches to v1 or v2 based on GHL_API_VERSION (defaults to v2).
 */
export async function fetchGhlContactsSince(since: Date | null): Promise<GhlContact[]> {
  const { apiKey, version, locationId } = getConfig();
  if (version === "v1") return fetchV1(since, apiKey);
  return fetchV2(since, apiKey, locationId!);
}

/**
 * Quick connectivity test — useful for debugging env-var issues.
 * Returns a short summary of the config actually being used.
 */
export async function testGhlConnection(): Promise<{
  version: string;
  baseUrl: string;
  locationId: string | null;
  sample: number;
}> {
  const { apiKey, version, locationId } = getConfig();
  const contacts =
    version === "v1"
      ? await fetchV1(null, apiKey)
      : await fetchV2(null, apiKey, locationId!);
  return {
    version,
    baseUrl: version === "v1" ? V1_BASE : V2_BASE,
    locationId: locationId || null,
    sample: contacts.length,
  };
}

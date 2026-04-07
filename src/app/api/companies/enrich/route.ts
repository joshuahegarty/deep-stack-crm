import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";
import Anthropic from "@anthropic-ai/sdk";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function normaliseUrl(raw: string): string {
  let url = raw.trim();
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  return url;
}

/** Fetch a page, following redirects, with a short timeout */
async function fetchPage(url: string): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timeout);
  }
}

// ─── Structured scraper (Phase 1 — fast, rule-based) ─────────────────────────

interface ScrapedData {
  title: string;
  metaDescription: string;
  headings: string[];
  bodyText: string;        // trimmed to ~8000 chars for AI
  emails: string[];
  phones: string[];
  socialLinks: Record<string, string>;
  schemaOrg: unknown[];
  ecommercePlatformHints: string[];
  addressSnippets: string[];
  companyNumbers: string[];  // Potential Companies House numbers found on page
  vatNumbers: string[];      // VAT numbers found on page
  brandName: string;         // Best guess at the trading/brand name from the page
}

/** Extract the brand/trading name from the page — not the SEO page title */
function extractBrandName($: cheerio.CheerioAPI, title: string): string {
  // Priority 1: og:site_name (most reliable brand indicator)
  const ogSiteName = $('meta[property="og:site_name"]').attr("content")?.trim();
  if (ogSiteName) return ogSiteName;

  // Priority 2: last segment of the page title (common pattern: "SEO keywords | Brand Name")
  const titleParts = title.split(/[|\-–—]/).map(s => s.trim()).filter(Boolean);
  if (titleParts.length > 1) {
    const last = titleParts[titleParts.length - 1];
    // The last segment is likely the brand if it's short (under 30 chars)
    if (last.length < 30) return last;
  }

  // Priority 3: domain name cleaned up (e.g. "moovparcel.co.uk" → "Moov Parcel")
  // Not perfect but better than an SEO page title
  if (titleParts.length === 1) return titleParts[0];

  return title;
}

function scrape(html: string, url: string): ScrapedData {
  const $ = cheerio.load(html);

  // Title & meta
  const title = $("title").first().text().trim();
  const metaDescription = $('meta[name="description"]').attr("content")?.trim() || "";

  // Headings (h1–h3)
  const headings: string[] = [];
  $("h1, h2, h3").each((_, el) => {
    const t = $(el).text().trim();
    if (t) headings.push(t);
  });

  // Body text — strip scripts/styles, take first ~8000 chars
  $("script, style, nav, footer, header, noscript, svg, iframe").remove();
  let bodyText = $("body").text().replace(/\s+/g, " ").trim();
  bodyText = bodyText.slice(0, 8000);

  // Emails
  const emailSet = new Set<string>();
  const emailRegex = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;
  const emailMatches = html.match(emailRegex) || [];
  for (const e of emailMatches) {
    const lower = e.toLowerCase();
    if (!lower.includes("example.com") && !lower.includes("wixpress") && !lower.includes("sentry")) {
      emailSet.add(lower);
    }
  }

  // Phones (UK-focused) — match against visible text only, not raw HTML
  // This avoids false positives from URLs, image paths, and hex strings
  const phoneSet = new Set<string>();
  const visibleText = $("body").text();
  // Also extract from tel: links which are reliable
  $('a[href^="tel:"]').each((_, el) => {
    const tel = $(el).attr("href")?.replace("tel:", "").trim();
    if (tel) phoneSet.add(tel.replace(/\s+/g, " ").trim());
  });
  // Match UK phone patterns in visible text: landlines (01x/02x/03x), mobiles (07x), +44
  const phoneRegex = /(?:\+44\s*\(?\d\)?\s*\d{3,4}\s*\d{3,4}|\b0[1-37]\d{2,3}\s*\d{3,4}\s*\d{3,4}\b)/g;
  const phoneMatches = visibleText.match(phoneRegex) || [];
  for (const p of phoneMatches) {
    phoneSet.add(p.replace(/\s+/g, " ").trim());
  }

  // Social links
  const socialLinks: Record<string, string> = {};
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    if (href.includes("linkedin.com/")) socialLinks.linkedIn = href;
    if (href.includes("twitter.com/") || href.includes("x.com/")) socialLinks.twitter = href;
    if (href.includes("facebook.com/")) socialLinks.facebook = href;
    if (href.includes("instagram.com/")) socialLinks.instagram = href;
  });

  // Schema.org JSON-LD
  const schemaOrg: unknown[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      schemaOrg.push(JSON.parse($(el).html() || ""));
    } catch { /* skip malformed */ }
  });

  // Ecommerce platform hints
  const ecommercePlatformHints: string[] = [];
  const htmlLower = html.toLowerCase();
  if (htmlLower.includes("shopify") || htmlLower.includes("cdn.shopify.com")) ecommercePlatformHints.push("Shopify");
  if (htmlLower.includes("woocommerce") || htmlLower.includes("wp-content")) ecommercePlatformHints.push("WooCommerce");
  if (htmlLower.includes("magento")) ecommercePlatformHints.push("Magento");
  if (htmlLower.includes("bigcommerce")) ecommercePlatformHints.push("BigCommerce");
  if (htmlLower.includes("squarespace")) ecommercePlatformHints.push("Squarespace");
  if (htmlLower.includes("wix.com")) ecommercePlatformHints.push("Wix");
  if (htmlLower.includes("prestashop")) ecommercePlatformHints.push("PrestaShop");

  // Address snippets — look for UK postcodes near surrounding text
  const addressSnippets: string[] = [];
  const postcodeRegex = /[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}/gi;
  const postcodeMatches = bodyText.match(postcodeRegex) || [];
  for (const pc of postcodeMatches) {
    // Grab surrounding context
    const idx = bodyText.indexOf(pc);
    const start = Math.max(0, idx - 120);
    const end = Math.min(bodyText.length, idx + pc.length + 40);
    addressSnippets.push(bodyText.slice(start, end).trim());
  }

  // Companies House numbers — 8 digit numbers (or 7 with leading zero padded)
  // Look in footer and full HTML for patterns like "Company No: 12345678" or just standalone 8-digit numbers
  const companyNumbers: string[] = [];
  const fullText = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  // Explicit patterns: "Company No 12345678", "Reg No: 12345678", "Company Reg Number - 15521657"
  // Skip VAT numbers — they match the same pattern but are prefixed with "VAT"
  const explicitRegex = /(?:company|registration|registered|reg)\s*(?:number|no\.?|#)?\s*[-:.#]?\s*(\d{7,8})/gi;
  const vatRegex = /vat\s*(?:reg|registration)?\s*(?:number|no\.?|#)?\s*[-:.#]?\s*(\d{7,8})/gi;
  const vatNumbers = new Set<string>();
  let vatMatch;
  while ((vatMatch = vatRegex.exec(fullText)) !== null) {
    vatNumbers.add(vatMatch[1].padStart(8, "0"));
  }
  let match;
  while ((match = explicitRegex.exec(fullText)) !== null) {
    const num = match[1].padStart(8, "0");
    // Skip if this number was identified as a VAT number
    if (!companyNumbers.includes(num) && !vatNumbers.has(num)) companyNumbers.push(num);
  }
  // Fallback: any 8-digit number in the footer area
  if (companyNumbers.length === 0) {
    const footerText = $("footer").text();
    const footerNums = footerText.match(/\b\d{7,8}\b/g);
    if (footerNums) {
      for (const n of footerNums) {
        const padded = n.padStart(8, "0");
        if (!companyNumbers.includes(padded)) companyNumbers.push(padded);
      }
    }
  }
  // Also check meta tags and schema.org for registration numbers
  for (const schema of schemaOrg) {
    const str = JSON.stringify(schema);
    const schemaMatch = str.match(/"(?:taxID|leiCode|registrationNumber|identifier)":\s*"(\d{7,8})"/);
    if (schemaMatch) {
      const num = schemaMatch[1].padStart(8, "0");
      if (!companyNumbers.includes(num)) companyNumbers.push(num);
    }
  }

  return {
    title,
    metaDescription,
    headings: headings.slice(0, 20),
    bodyText,
    emails: [...emailSet].slice(0, 5),
    phones: [...phoneSet].slice(0, 5),
    socialLinks,
    schemaOrg,
    ecommercePlatformHints,
    addressSnippets: addressSnippets.slice(0, 3),
    companyNumbers: companyNumbers.slice(0, 3),
    vatNumbers: [...vatNumbers].slice(0, 2),
    brandName: extractBrandName($, title),
  };
}

// ─── AI enrichment (Phase 2 — Claude API) ────────────────────────────────────

interface EnrichedCompany {
  name?: string;
  tradingName?: string;
  industry?: string;
  description?: string;
  mainPhone?: string;
  mainEmail?: string;
  website?: string;
  linkedIn?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  county?: string;
  postcode?: string;
  ecommercePlatforms?: string[];
  currentCouriers?: string[];
  registrationNumber?: string;
  vatNumber?: string;
  size?: string;
  confidence: Record<string, "high" | "medium" | "low">;
}

async function aiEnrich(scraped: ScrapedData, url: string): Promise<EnrichedCompany> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    // Fallback: return what the scraper found without AI
    return buildFallback(scraped, url);
  }

  const anthropic = new Anthropic({ apiKey });

  const prompt = `You are a data extraction assistant for a UK B2B courier/logistics sales CRM. Analyse the following website data and extract structured company information.

WEBSITE URL: ${url}

PAGE TITLE: ${scraped.title}
META DESCRIPTION: ${scraped.metaDescription}

HEADINGS: ${scraped.headings.join(" | ")}

EMAILS FOUND: ${scraped.emails.join(", ") || "none"}
PHONES FOUND: ${scraped.phones.join(", ") || "none"}
SOCIAL LINKS: ${JSON.stringify(scraped.socialLinks)}

SCHEMA.ORG DATA: ${JSON.stringify(scraped.schemaOrg).slice(0, 2000)}

ECOMMERCE PLATFORM INDICATORS: ${scraped.ecommercePlatformHints.join(", ") || "none detected"}

COMPANY REGISTRATION NUMBERS FOUND ON PAGE: ${scraped.companyNumbers.join(", ") || "none"}
VAT NUMBERS FOUND ON PAGE: ${scraped.vatNumbers.join(", ") || "none"}

ADDRESS SNIPPETS (text near UK postcodes): ${scraped.addressSnippets.join(" /// ") || "none"}

PAGE BODY TEXT (first 8000 chars):
${scraped.bodyText}

---

Extract the following fields. Only include a field if you have reasonable confidence. For ecommercePlatforms, only use values from this list: Shopify, Amazon, eBay, TikTok Shop, WooCommerce, Magento, BigCommerce, Etsy, Wix, Squarespace, PrestaShop, OpenCart, Not On The High Street, Faire, Not Applicable.

For currentCouriers, only use: Royal Mail, DPD, DHL, Hermes / Evri, UPS, FedEx, Yodel, ParcelForce, Amazon Logistics, TNT, DX Delivery, Collect+.

For size, use one of: SOLE_TRADER, MICRO, SMALL, MEDIUM, LARGE, ENTERPRISE (based on any employee count or company size indicators).

For each field you populate, rate your confidence as high, medium, or low.

Respond ONLY with valid JSON matching this exact schema (no markdown, no explanation):
{
  "name": "string or null",
  "tradingName": "string or null",
  "industry": "string or null",
  "description": "one-sentence summary of what the company does, or null",
  "mainPhone": "string or null",
  "mainEmail": "general/info email, not personal, or null",
  "linkedIn": "full URL or null",
  "addressLine1": "string or null",
  "addressLine2": "string or null",
  "city": "string or null",
  "county": "string or null",
  "postcode": "UK postcode or null",
  "ecommercePlatforms": ["array of platforms from the allowed list, or empty array"],
  "currentCouriers": ["array of couriers from the allowed list mentioned on site, or empty array"],
  "registrationNumber": "Companies House number if found, or null",
  "vatNumber": "string or null",
  "size": "enum value or null",
  "confidence": {
    "fieldName": "high|medium|low"
  }
}`;

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1500,
    messages: [{ role: "user", content: prompt }],
  });

  // Extract text from response
  const text = message.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");

  try {
    const parsed = JSON.parse(text);
    // Add the website URL
    parsed.website = url;
    // Clean nulls
    for (const [k, v] of Object.entries(parsed)) {
      if (v === null || v === "null") delete parsed[k];
    }
    return parsed as EnrichedCompany;
  } catch {
    console.error("AI response was not valid JSON:", text);
    return buildFallback(scraped, url);
  }
}

function buildFallback(scraped: ScrapedData, url: string): EnrichedCompany {
  const result: EnrichedCompany = {
    website: url,
    confidence: {},
  };
  if (scraped.title) {
    result.name = scraped.title.split(/[|\-–—]/).shift()?.trim();
    result.confidence.name = "low";
  }
  if (scraped.emails.length > 0) {
    result.mainEmail = scraped.emails[0];
    result.confidence.mainEmail = "medium";
  }
  if (scraped.phones.length > 0) {
    result.mainPhone = scraped.phones[0];
    result.confidence.mainPhone = "medium";
  }
  if (scraped.socialLinks.linkedIn) {
    result.linkedIn = scraped.socialLinks.linkedIn;
    result.confidence.linkedIn = "high";
  }
  if (scraped.metaDescription) {
    result.description = scraped.metaDescription;
    result.confidence.description = "medium";
  }
  if (scraped.ecommercePlatformHints.length > 0) {
    result.ecommercePlatforms = scraped.ecommercePlatformHints;
    result.confidence.ecommercePlatforms = "medium";
  }
  return result;
}

// ─── Phase 3: Companies House lookup ─────────────────────────────────────────

interface CompaniesHouseData {
  registeredName?: string;
  registrationNumber?: string;
  registeredAddress?: {
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    county?: string;
    postcode?: string;
    country?: string;
  };
  companyStatus?: string;
  dateOfCreation?: string;
  sicCodes?: string[];
}

/** Build auth headers for CH API */
function chHeaders(): Record<string, string> {
  const apiKey = process.env.COMPANIES_HOUSE_API_KEY;
  const h: Record<string, string> = { Accept: "application/json" };
  if (apiKey) {
    h.Authorization = "Basic " + Buffer.from(apiKey + ":").toString("base64");
  }
  return h;
}

/** Fetch with timeout helper */
async function fetchWithTimeout(url: string, headers: Record<string, string>, ms = 10_000): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { headers, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

/** Parse a CH company profile into our data structure */
function parseChCompany(company: Record<string, unknown>): CompaniesHouseData {
  const addr = (company.address || company.registered_office_address || {}) as Record<string, string>;
  return {
    registeredName: (company.title || company.company_name || undefined) as string | undefined,
    registrationNumber: (company.company_number || undefined) as string | undefined,
    registeredAddress: {
      addressLine1: addr.address_line_1 || undefined,
      addressLine2: addr.address_line_2 || undefined,
      city: addr.locality || undefined,
      county: addr.region || undefined,
      postcode: addr.postal_code || undefined,
      country: addr.country || undefined,
    },
    companyStatus: (company.company_status || undefined) as string | undefined,
    dateOfCreation: (company.date_of_creation || undefined) as string | undefined,
    sicCodes: (company.sic_codes || undefined) as string[] | undefined,
  };
}

/** Direct lookup by company number — most reliable */
async function lookupByNumber(companyNumber: string): Promise<CompaniesHouseData | null> {
  try {
    const url = `https://api.company-information.service.gov.uk/company/${companyNumber}`;
    const res = await fetchWithTimeout(url, chHeaders());
    if (!res.ok) {
      console.log(`Companies House direct lookup returned ${res.status} for ${companyNumber}`);
      return null;
    }
    const data = await res.json();
    return parseChCompany(data);
  } catch (err) {
    console.error("Companies House direct lookup error:", err);
    return null;
  }
}

/** Search by company name — fallback when no number found */
async function lookupByName(companyName: string): Promise<CompaniesHouseData | null> {
  try {
    const searchTerm = companyName
      .replace(/\s*(Ltd|Limited|PLC|LLP|Inc|\.co\.uk|\.com)\s*/gi, "")
      .trim();

    if (searchTerm.length < 2) return null;

    const url = `https://api.company-information.service.gov.uk/search/companies?q=${encodeURIComponent(searchTerm)}&items_per_page=5`;
    const res = await fetchWithTimeout(url, chHeaders());

    if (!res.ok) {
      console.log(`Companies House search returned ${res.status} for "${searchTerm}"`);
      return null;
    }

    const data = await res.json();
    const items = data.items;
    if (!items || items.length === 0) return null;

    // Prefer active companies whose name contains our search term
    const searchLower = searchTerm.toLowerCase();
    const bestMatch = items.find(
      (item: Record<string, unknown>) =>
        (item.company_status === "active") &&
        (String(item.title || "").toLowerCase().includes(searchLower) ||
         searchLower.includes(String(item.title || "").toLowerCase().replace(/\s*(ltd|limited|plc|llp)\s*/gi, "").trim()))
    ) || items[0];

    return parseChCompany(bestMatch);
  } catch (err) {
    console.error("Companies House name search error:", err);
    return null;
  }
}

/** Main CH lookup — tries direct number lookup first, then name search */
async function lookupCompaniesHouse(
  companyName: string,
  companyNumbers: string[],
  aiRegistrationNumber?: string,
): Promise<CompaniesHouseData | null> {
  // Priority 1: direct lookup by number found on the website or by AI
  const numbersToTry = [...companyNumbers];
  if (aiRegistrationNumber && !numbersToTry.includes(aiRegistrationNumber)) {
    numbersToTry.push(aiRegistrationNumber);
  }

  for (const num of numbersToTry) {
    const result = await lookupByNumber(num);
    if (result) return result;
  }

  // Priority 2: search by name
  if (companyName) {
    return lookupByName(companyName);
  }

  return null;
}

// ─── Route handler ───────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    const { url: rawUrl } = await request.json();

    if (!rawUrl || typeof rawUrl !== "string") {
      return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    const url = normaliseUrl(rawUrl);

    // Phase 1: scrape
    let html: string;
    try {
      html = await fetchPage(url);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      return NextResponse.json(
        { error: `Could not fetch website: ${msg}` },
        { status: 422 }
      );
    }

    const scraped = scrape(html, url);

    // Phase 2: AI enrichment
    const enriched = await aiEnrich(scraped, url);

    // Fill in scraper-found numbers if AI missed them
    if (!enriched.registrationNumber && scraped.companyNumbers.length > 0) {
      enriched.registrationNumber = scraped.companyNumbers[0];
      enriched.confidence.registrationNumber = "high";
    }
    if (!enriched.vatNumber && scraped.vatNumbers.length > 0) {
      enriched.vatNumber = scraped.vatNumbers[0];
      enriched.confidence.vatNumber = "high";
    }
    // Ensure VAT number has GB prefix
    if (enriched.vatNumber) {
      const vatClean = enriched.vatNumber.replace(/\s+/g, "");
      if (/^\d+$/.test(vatClean)) {
        enriched.vatNumber = "GB" + vatClean;
      } else if (/^gb\d+$/i.test(vatClean) && !vatClean.startsWith("GB")) {
        enriched.vatNumber = "GB" + vatClean.slice(2);
      }
    }

    // Phase 3: Companies House lookup
    // Prefer direct number lookup (from scraper or AI), fall back to name search
    const searchName = enriched.name || enriched.tradingName || scraped.title.split(/[|\-–—]/).shift()?.trim() || "";
    const chData = await lookupCompaniesHouse(searchName, scraped.companyNumbers, enriched.registrationNumber);

    if (chData) {
      // The registered name from CH is the legal entity name
      if (chData.registeredName) {
        // Use the clean brand name from the page as the trading name
        // (not the AI name, which is often an SEO page title)
        if (scraped.brandName && scraped.brandName !== chData.registeredName) {
          enriched.tradingName = scraped.brandName;
          enriched.confidence.tradingName = "high";
        }
        enriched.name = chData.registeredName;
        enriched.confidence.name = "high";
      }

      if (chData.registrationNumber && !enriched.registrationNumber) {
        enriched.registrationNumber = chData.registrationNumber;
        enriched.confidence.registrationNumber = "high";
      }

      // Use CH registered address if we don't already have one from the website
      if (chData.registeredAddress) {
        const addr = chData.registeredAddress;
        if (!enriched.addressLine1 && addr.addressLine1) {
          enriched.addressLine1 = addr.addressLine1;
          enriched.confidence.addressLine1 = "high";
        }
        if (!enriched.addressLine2 && addr.addressLine2) {
          enriched.addressLine2 = addr.addressLine2;
          enriched.confidence.addressLine2 = "high";
        }
        if (!enriched.city && addr.city) {
          enriched.city = addr.city;
          enriched.confidence.city = "high";
        }
        if (!enriched.county && addr.county) {
          enriched.county = addr.county;
          enriched.confidence.county = "high";
        }
        if (!enriched.postcode && addr.postcode) {
          enriched.postcode = addr.postcode;
          enriched.confidence.postcode = "high";
        }
      }
    }

    return NextResponse.json({
      success: true,
      data: enriched,
      meta: {
        scrapedEmails: scraped.emails,
        scrapedPhones: scraped.phones,
        socialLinks: scraped.socialLinks,
        ecommerceHints: scraped.ecommercePlatformHints,
        companiesHouse: chData ? {
          registeredName: chData.registeredName,
          registrationNumber: chData.registrationNumber,
          status: chData.companyStatus,
          dateOfCreation: chData.dateOfCreation,
        } : null,
      },
    });
  } catch (error) {
    console.error("Enrichment error:", error);
    return NextResponse.json(
      { error: "Enrichment failed unexpectedly" },
      { status: 500 }
    );
  }
}

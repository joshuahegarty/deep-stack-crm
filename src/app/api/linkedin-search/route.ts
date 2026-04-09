import { NextRequest, NextResponse } from "next/server";

/**
 * LinkedIn profile URL predictor & search URL generator.
 *
 * Since all search engines (Google, DuckDuckGo, Bing) block requests from
 * cloud server IPs, we take a practical approach:
 *
 * 1. Generate predicted LinkedIn profile URLs based on common slug patterns
 * 2. Return a LinkedIn people search URL the user can open in their browser
 * 3. Let the user verify & select the correct profile
 *
 * Accepts: ?name=John+Doe&company=Acme+Corp&jobTitle=Head+of+Sales
 */

interface PredictedProfile {
  url: string;
  slug: string;
  pattern: string;
}

function generateSlugs(firstName: string, lastName: string): PredictedProfile[] {
  const f = firstName.toLowerCase().replace(/[^a-z]/g, "");
  const l = lastName.toLowerCase().replace(/[^a-z]/g, "");

  if (!f || !l) return [];

  // Common LinkedIn URL patterns — ordered by likelihood
  const patterns: Array<{ slug: string; pattern: string }> = [
    { slug: `${f}-${l}`, pattern: "firstname-lastname" },
    { slug: `${f}${l}`, pattern: "firstnamelastname" },
    { slug: `${l}-${f}`, pattern: "lastname-firstname" },
    { slug: `${f[0]}${l}`, pattern: "initialLastname" },
    { slug: `${f}-${l}-${f[0]}${l[0]}`, pattern: "firstname-lastname-initials" },
  ];

  const seen = new Set<string>();
  const results: PredictedProfile[] = [];

  for (const { slug, pattern } of patterns) {
    if (!seen.has(slug)) {
      seen.add(slug);
      results.push({
        url: `https://www.linkedin.com/in/${slug}`,
        slug,
        pattern,
      });
    }
  }

  return results;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const name = searchParams.get("name")?.trim();
  const company = searchParams.get("company")?.trim();
  const jobTitle = searchParams.get("jobTitle")?.trim();

  if (!name) {
    return NextResponse.json(
      { error: "name parameter is required" },
      { status: 400 }
    );
  }

  const nameParts = name.split(/\s+/);
  const firstName = nameParts[0] || "";
  const lastName = nameParts.slice(1).join(" ") || "";

  // Generate predicted profile URLs
  const predictions = generateSlugs(firstName, lastName);

  // Build LinkedIn people search URL (opens in user's browser where they're logged in)
  const searchKeywords = [name, company, jobTitle].filter(Boolean).join(" ");
  const linkedInSearchUrl = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(searchKeywords)}`;

  // Build a Google search URL as backup (also opens in browser)
  const googleSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(
    `site:linkedin.com/in/ "${name}"${company ? ` "${company}"` : ""}${jobTitle ? ` ${jobTitle}` : ""}`
  )}`;

  return NextResponse.json({
    predictions,
    searchUrl: linkedInSearchUrl,
    googleSearchUrl,
    name: { first: firstName, last: lastName },
    company: company || null,
    jobTitle: jobTitle || null,
  });
}

import { NextRequest, NextResponse } from "next/server";

/**
 * LinkedIn profile search via DuckDuckGo.
 *
 * Accepts: ?name=John+Doe&company=Acme+Corp&jobTitle=Head+of+Sales
 * Returns: Array of { name, title, url, snippet, confidence } candidates.
 *
 * Uses DuckDuckGo's HTML search (site:linkedin.com/in/) which works
 * reliably from cloud servers — unlike Google which blocks/CAPTCHAs
 * requests from cloud provider IPs.
 */

interface LinkedInResult {
  name: string;
  title: string;
  url: string;
  snippet: string;
  confidence: "high" | "medium" | "low";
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

  // Build a DuckDuckGo search query scoped to LinkedIn profiles
  const parts = [`site:linkedin.com/in/`, `"${name}"`];
  if (company) parts.push(`"${company}"`);
  if (jobTitle) parts.push(jobTitle);

  const query = parts.join(" ");
  const ddgUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;

  const linkedInSearchUrl = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
    [name, company, jobTitle].filter(Boolean).join(" ")
  )}`;

  try {
    const res = await fetch(ddgUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-GB,en;q=0.9",
      },
    });

    if (!res.ok) {
      return NextResponse.json({
        results: [],
        searchUrl: linkedInSearchUrl,
        fallback: true,
      });
    }

    const html = await res.text();
    const results: LinkedInResult[] = [];

    // DuckDuckGo HTML results have this structure:
    // <a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fuk.linkedin.com%2Fin%2F...">Title</a>
    // <a class="result__snippet" href="...">Snippet text</a>
    //
    // Extract URL from the uddg parameter, title from the link text, snippet from result__snippet

    // Find all result blocks containing LinkedIn profile URLs
    const resultPattern =
      /class="result__a"[^>]*href="[^"]*uddg=(https?%3A%2F%2F(?:[a-z]+\.)?linkedin\.com%2Fin%2F[^&"]+)[^"]*"[^>]*>(.*?)<\/a>/gi;
    const snippetPattern =
      /class="result__snippet"[^>]*>(.*?)<\/a>/gi;

    // Collect all results and snippets
    const rawResults: Array<{ url: string; rawTitle: string }> = [];
    let match;

    while ((match = resultPattern.exec(html)) !== null) {
      const encodedUrl = decodeURIComponent(match[1]);
      const rawTitle = match[2].replace(/<[^>]*>/g, "").trim();
      rawResults.push({ url: encodedUrl, rawTitle });
    }

    // Also try a broader URL extraction as backup
    if (rawResults.length === 0) {
      const urlPattern =
        /uddg=(https?%3A%2F%2F(?:[a-z]+\.)?linkedin\.com%2Fin%2F[^&"]+)/gi;
      while ((match = urlPattern.exec(html)) !== null) {
        const encodedUrl = decodeURIComponent(match[1]);
        if (!rawResults.find((r) => r.url === encodedUrl)) {
          rawResults.push({ url: encodedUrl, rawTitle: "" });
        }
      }
    }

    // Extract all snippets in order
    const snippets: string[] = [];
    while ((match = snippetPattern.exec(html)) !== null) {
      const text = match[1]
        .replace(/<[^>]*>/g, "")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&#x27;/g, "'")
        .replace(/&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .trim();
      snippets.push(text);
    }

    // Process each result
    for (let i = 0; i < Math.min(rawResults.length, 6); i++) {
      const { url, rawTitle } = rawResults[i];
      const snippet = snippets[i] || "";

      // Parse the title: "Callum Houston - The Despatch Company | LinkedIn"
      const titleClean = rawTitle
        .replace(/\s*[\|·–—]\s*LinkedIn.*$/i, "")
        .trim();
      const titleParts = titleClean.split(/\s*[-–—]\s*/);
      const personName = titleParts[0] || "";
      const personTitle = titleParts.slice(1).join(" - ");

      // Calculate confidence
      const nameLower = name.toLowerCase();
      const resultNameLower = personName.toLowerCase();
      const nameMatch =
        resultNameLower.includes(nameLower) ||
        nameLower.includes(resultNameLower);
      const companyMatch = company
        ? (personTitle + " " + snippet)
            .toLowerCase()
            .includes(company.toLowerCase().replace(/\s*ltd\.?$/, "").replace(/\s*limited$/, "").trim())
        : false;

      const confidence: "high" | "medium" | "low" =
        nameMatch && companyMatch
          ? "high"
          : nameMatch || companyMatch
            ? "medium"
            : "low";

      if (personName || url) {
        results.push({
          name: personName || "LinkedIn Member",
          title: personTitle || "LinkedIn Member",
          url: url.startsWith("http") ? url : `https://${url}`,
          snippet: snippet.slice(0, 250),
          confidence,
        });
      }
    }

    // Sort by confidence (high first)
    const order = { high: 0, medium: 1, low: 2 };
    results.sort((a, b) => order[a.confidence] - order[b.confidence]);

    return NextResponse.json({
      results,
      searchUrl: linkedInSearchUrl,
      fallback: false,
      debug: {
        htmlLength: html.length,
        hasLinkedIn: html.includes("linkedin.com/in/"),
        hasResultA: html.includes('class="result__a"'),
        hasUddg: html.includes("uddg="),
        statusCode: res.status,
        sample: html.slice(0, 2000),
        linkedinContext: (() => {
          const idx = html.indexOf("linkedin.com/in/");
          return idx >= 0 ? html.slice(Math.max(0, idx - 200), idx + 200) : "not found";
        })(),
      },
    });
  } catch (error) {
    console.error("LinkedIn search error:", error);
    return NextResponse.json({
      results: [],
      searchUrl: linkedInSearchUrl,
      fallback: true,
    });
  }
}

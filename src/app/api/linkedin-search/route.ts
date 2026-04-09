import { NextRequest, NextResponse } from "next/server";

/**
 * LinkedIn profile search via Google.
 *
 * Accepts: ?name=John+Doe&company=Acme+Corp&jobTitle=Head+of+Sales
 * Returns: Array of { name, title, url, snippet } candidates.
 *
 * Uses Google's public search (site:linkedin.com/in/) and parses the
 * HTML result page.  No API key needed, but heavy use will hit
 * Google's rate-limit / CAPTCHA.  Good enough for occasional CRM lookups.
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

  // Build a Google search query scoped to LinkedIn profiles
  const parts = [`site:linkedin.com/in/`, `"${name}"`];
  if (company) parts.push(`"${company}"`);
  if (jobTitle) parts.push(jobTitle);

  const query = parts.join(" ");
  const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}&num=8&hl=en`;

  try {
    const res = await fetch(googleUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-GB,en;q=0.9",
      },
    });

    if (!res.ok) {
      // Fallback: return a constructed LinkedIn search URL instead
      return NextResponse.json({
        results: [],
        searchUrl: `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
          [name, company, jobTitle].filter(Boolean).join(" ")
        )}`,
        fallback: true,
      });
    }

    const html = await res.text();

    // Parse Google results — look for LinkedIn profile URLs and snippets
    const results: LinkedInResult[] = [];

    // Match result blocks: <a href="/url?q=https://uk.linkedin.com/in/..."
    // Google wraps results in <div class="g"> blocks with <a> and <h3> tags
    const linkPattern =
      /href="\/url\?q=(https?:\/\/(?:\w+\.)?linkedin\.com\/in\/[^&"]+)/g;
    const allLinks: string[] = [];
    let linkMatch;
    while ((linkMatch = linkPattern.exec(html)) !== null) {
      const url = decodeURIComponent(linkMatch[1]).split("&")[0];
      if (!allLinks.includes(url)) allLinks.push(url);
    }

    // Also try direct href patterns (sometimes Google uses these)
    const directPattern =
      /href="(https?:\/\/(?:\w+\.)?linkedin\.com\/in\/[^"?]+)/g;
    while ((linkMatch = directPattern.exec(html)) !== null) {
      const url = linkMatch[1];
      if (!allLinks.includes(url)) allLinks.push(url);
    }

    // Extract titles and snippets from the HTML near each link
    // Google result blocks typically have: <h3>Name - Title - Company | LinkedIn</h3>
    // and a snippet in a nearby <span> or <div>
    for (const url of allLinks.slice(0, 6)) {
      // Find the surrounding context for this URL
      const urlIndex = html.indexOf(url);
      if (urlIndex === -1) continue;

      // Grab a chunk of HTML around the URL to extract info
      const start = Math.max(0, urlIndex - 500);
      const end = Math.min(html.length, urlIndex + 1000);
      const chunk = html.slice(start, end);

      // Extract the <h3> title (usually "Name - Title - Company | LinkedIn")
      const h3Match = chunk.match(/<h3[^>]*>(.*?)<\/h3>/);
      const rawTitle = h3Match
        ? h3Match[1].replace(/<[^>]+>/g, "").trim()
        : "";

      // Parse the title: "John Doe - Head of Sales - Acme Corp | LinkedIn"
      const titleClean = rawTitle
        .replace(/\s*[\|·–—]\s*LinkedIn.*$/i, "")
        .trim();
      const titleParts = titleClean.split(/\s*[-–—]\s*/);
      const personName = titleParts[0] || "";
      const personTitle = titleParts.slice(1).join(" - ");

      // Extract snippet text
      const snippetMatch = chunk.match(
        /<(?:span|div)[^>]*class="[^"]*(?:st|VwiC3b|IsZvec)[^"]*"[^>]*>(.*?)<\/(?:span|div)>/
      );
      const snippet = snippetMatch
        ? snippetMatch[1]
            .replace(/<[^>]+>/g, "")
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&#39;/g, "'")
            .replace(/&quot;/g, '"')
            .trim()
        : "";

      // Calculate confidence based on how well the result matches
      const nameLower = name.toLowerCase();
      const resultNameLower = personName.toLowerCase();
      const nameMatch =
        resultNameLower.includes(nameLower) ||
        nameLower.includes(resultNameLower);
      const companyMatch = company
        ? (personTitle + " " + snippet)
            .toLowerCase()
            .includes(company.toLowerCase())
        : false;

      const confidence: "high" | "medium" | "low" = nameMatch && companyMatch
        ? "high"
        : nameMatch || companyMatch
          ? "medium"
          : "low";

      if (personName) {
        results.push({
          name: personName,
          title: personTitle || "LinkedIn Member",
          url,
          snippet: snippet.slice(0, 200),
          confidence,
        });
      }
    }

    // Sort by confidence (high first)
    const order = { high: 0, medium: 1, low: 2 };
    results.sort((a, b) => order[a.confidence] - order[b.confidence]);

    return NextResponse.json({
      results,
      searchUrl: `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
        [name, company, jobTitle].filter(Boolean).join(" ")
      )}`,
      fallback: false,
    });
  } catch (error) {
    console.error("LinkedIn search error:", error);
    // Return fallback with LinkedIn search URL
    return NextResponse.json({
      results: [],
      searchUrl: `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
        [name, company, jobTitle].filter(Boolean).join(" ")
      )}`,
      fallback: true,
    });
  }
}

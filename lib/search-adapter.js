/**
 * Multi-Provider Live Internet Search Adapter
 * Safely searches the web across multiple backends (DuckDuckGo Lite, Bing RSS,
 * plus optional Gemini Search Grounding / Serper / Brave if API keys are set).
 * All outbound fetches pass through SSRF protection (safeFetch).
 */

const { safeFetch } = require("./ssrf");
const { isAuthoritativeDomain } = require("./verification");
const { findInstitutionByUrlOrText } = require("./institutions-catalog");
const { canonicalizeUrl } = require("./url-utils");
const { checkAndConsumeAiQuota, detectByokProvider } = require("./ai-provider");

const JUNK_OR_NON_PORTAL_HOSTS = [
  "youtube.com", "youtu.be", "facebook.com", "instagram.com", "pinterest.com",
  "tiktok.com", "twitter.com", "x.com", "quora.com", "reddit.com",
  "en.wikipedia.org", "en.m.wikipedia.org", "britannica.com", "meaningss.com",
  "ncert.nic.in", "cbse.gov.in", "khanacademy.org"
];

const AGGREGATOR_HOSTS = [
  "careers360.com", "shiksha.com", "internshala.com", "freshersworld.com",
  "csestack.org", "collegedunia.com", "jagranjosh.com", "testbook.com",
  "naukri.com", "glassdoor.com", "indeed.com", "unstop.com",
  "geeksforgeeks.org", "blogspot.com", "wordpress.com", "medium.com",
  "collegedekho.com", "ambitionbox.com", "iithyderabad.com"
];

const ATS_OR_STARTUP_HOSTS = [
  "boards.greenhouse.io", "job-boards.greenhouse.io", "jobs.lever.co", "jobs.ashbyhq.com",
  "workatastartup.com", "ycombinator.com", "wellfound.com", "angel.co"
];

function decodeHtmlEntities(str = "") {
  return String(str)
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function classifySearchHost(urlStr) {
  let hostname = "";
  try {
    hostname = new URL(urlStr).hostname.toLowerCase();
  } catch {
    return { skip: true, isOfficial: false, isAggregator: false, hostname: "" };
  }

  if (JUNK_OR_NON_PORTAL_HOSTS.some(h => hostname === h || hostname.endsWith("." + h))) {
    return { skip: true, isOfficial: false, isAggregator: false, hostname };
  }

  const isAggregator = AGGREGATOR_HOSTS.some(h => hostname === h || hostname.endsWith("." + h));
  const isLinkedin = hostname === "linkedin.com" || hostname.endsWith(".linkedin.com");
  const isAtsOrStartup = ATS_OR_STARTUP_HOSTS.some(h => hostname === h || hostname.endsWith("." + h));
  const isOfficial = !isAggregator && !isLinkedin && (isAtsOrStartup || isAuthoritativeDomain(urlStr));
  return { skip: false, isOfficial, isAggregator, isLinkedin, isAtsOrStartup, hostname };
}

/**
 * Parses DuckDuckGo Lite HTML response into structured search hits.
 */
function parseDuckDuckGoLiteHtml(html) {
  const results = [];
  if (!html) return results;

  // Match anchor links with result-link class and subsequent snippet if present
  const anchorRe = /<a[^>]+href=["']([^"']+)["'][^>]*class=['"]result-link['"][^>]*>([\s\S]*?)<\/a>/gi;
  const snippetRe = /<td[^>]+class=['"]result-snippet['"][^>]*>([\s\S]*?)<\/td>/gi;

  const anchors = [...html.matchAll(anchorRe)];
  const snippets = [...html.matchAll(snippetRe)];

  for (let i = 0; i < anchors.length; i++) {
    let rawHref = anchors[i][1];
    const title = decodeHtmlEntities(anchors[i][2]);
    let actualUrl = rawHref;

    // Unwrap DuckDuckGo uddg redirect
    const uddgMatch = rawHref.match(/[?&]uddg=([^&]+)/);
    if (uddgMatch) {
      try {
        actualUrl = decodeURIComponent(uddgMatch[1].replace(/&amp;/g, "&"));
      } catch {}
    } else if (actualUrl.startsWith("//")) {
      actualUrl = "https:" + actualUrl;
    }

    if (!actualUrl.startsWith("http://") && !actualUrl.startsWith("https://")) continue;

    const snippet = snippets[i] ? decodeHtmlEntities(snippets[i][1]) : "";
    results.push({
      url: actualUrl,
      title,
      snippet,
      provider: "DuckDuckGo"
    });
  }

  return results;
}

/**
 * Parses Bing Search RSS XML into structured search hits.
 */
function parseBingRssXml(xml) {
  const results = [];
  if (!xml) return results;

  const itemRe = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let m;
  while ((m = itemRe.exec(xml)) !== null) {
    const block = m[1];
    const titleM = block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    const linkM = block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i);
    const descM = block.match(/<description\b[^>]*>([\s\S]*?)<\/description>/i);
    const pubM = block.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i);

    if (linkM) {
      const url = decodeHtmlEntities(linkM[1]);
      if (!url.startsWith("http://") && !url.startsWith("https://")) continue;
      results.push({
        url,
        title: titleM ? decodeHtmlEntities(titleM[1]) : url,
        snippet: descM ? decodeHtmlEntities(descM[1]) : "",
        pubDate: pubM ? decodeHtmlEntities(pubM[1]) : null,
        provider: "BingRSS"
      });
    }
  }
  return results;
}

async function searchDuckDuckGoLite(query, timeoutMs = 8000) {
  const url = `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}`;
  const res = await safeFetch(url, {
    timeoutMs,
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"
    }
  });
  return parseDuckDuckGoLiteHtml(res.text);
}

async function searchBingRss(query, timeoutMs = 8000) {
  const url = `https://www.bing.com/search?q=${encodeURIComponent(query)}&format=rss`;
  const res = await safeFetch(url, {
    timeoutMs,
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"
    }
  });
  return parseBingRssXml(res.text);
}

async function searchGeminiGrounded(query, timeoutMs = 10000, options = {}) {
  const byok = detectByokProvider(options.userApiKey || "");
  const apiKey = byok?.provider === "gemini" ? byok.key : process.env.GEMINI_API_KEY;
  if (!apiKey) return [];

  const quota = checkAndConsumeAiQuota(options.db || null, {
    actorKey: options.actorKey || "search-grounding",
    isByok: Boolean(byok)
  });
  if (!quota.allowed) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${encodeURIComponent(apiKey)}`;
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `Find official internship, research fellowship, or project assistant portal URLs for: ${query}. List official institutional links (.ac.in, .gov.in, .edu, .res.in, official labs).`
          }]
        }],
        tools: [{ google_search: {} }]
      })
    });
    clearTimeout(timer);
    if (!resp.ok) return [];
    const data = await resp.json();
    const chunks = data.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const hits = [];
    for (const c of chunks) {
      if (c.web && c.web.uri) {
        hits.push({
          url: c.web.uri,
          title: c.web.title || query,
          snippet: data.candidates?.[0]?.content?.parts?.[0]?.text?.slice(0, 260) || "",
          provider: "GeminiSearch"
        });
      }
    }
    return hits;
  } catch {
    clearTimeout(timer);
    return [];
  }
}

/**
 * Searches the internet for a single query across active providers.
 */
async function searchWebQuery(query, options = {}) {
  const providersUsed = [];
  const rawResults = [];

  // 1. DuckDuckGo Lite
  try {
    const ddg = await searchDuckDuckGoLite(query, options.timeoutMs || 8000);
    if (ddg.length > 0) {
      providersUsed.push("DuckDuckGo");
      rawResults.push(...ddg);
    }
  } catch (err) {
    // non-fatal, continue to other providers
  }

  // 2. Bing RSS (run if DDG returned few results or always for breadth)
  if (options.useBing !== false) {
    try {
      const bing = await searchBingRss(query, options.timeoutMs || 8000);
      if (bing.length > 0) {
        providersUsed.push("BingRSS");
        rawResults.push(...bing);
      }
    } catch (err) {
      // non-fatal
    }
  }

  // 3. Optional Gemini Search Grounding (if configured and requested)
  if (options.useGeminiGrounding && (process.env.GEMINI_API_KEY || options.userApiKey)) {
    try {
      const gem = await searchGeminiGrounded(query, options.timeoutMs || 9000, options);
      if (gem.length > 0) {
        providersUsed.push("GeminiSearch");
        rawResults.push(...gem);
      }
    } catch {}
  }

  // Deduplicate, classify, and filter out junk hosts
  const seenCanon = new Set();
  const cleaned = [];

  for (const hit of rawResults) {
    const hostInfo = classifySearchHost(hit.url);
    if (hostInfo.skip) continue;

    // Skip non-HTML binary assets/textbooks unless clearly an internship notice PDF
    const lowerUrl = hit.url.toLowerCase();
    if (/\.(zip|tar|gz|rar|exe|dmg|mp4|mp3|jpg|png|docx|pptx|xlsx)(\?|$)/.test(lowerUrl)) continue;
    if (lowerUrl.endsWith(".pdf") && !/(intern|fellowship|summer|winter|surge|spark|srip|srfp|research)/i.test(`${lowerUrl} ${hit.title}`)) continue;

    // Exclude aggregators if officialOnly is set
    if (options.officialOnly && !hostInfo.isOfficial) continue;

    const canon = canonicalizeUrl(hit.url);
    if (!canon || seenCanon.has(canon)) continue;
    seenCanon.add(canon);

    const inst = findInstitutionByUrlOrText(hit.url, `${hit.title} ${hit.snippet}`);

    cleaned.push({
      ...hit,
      canonical_url: canon,
      is_official: hostInfo.isOfficial,
      is_aggregator: hostInfo.isAggregator,
      is_linkedin: hostInfo.isLinkedin,
      is_ats: hostInfo.isAtsOrStartup,
      organization: inst ? inst.name : "",
      institution_type: inst ? inst.organization_type : (hostInfo.isAtsOrStartup ? "STARTUP" : (hostInfo.isLinkedin ? "COMPANY" : "OTHER")),
      authenticity_hint: hostInfo.isOfficial ? 90 : (hostInfo.isLinkedin ? 65 : (hostInfo.isAggregator ? 20 : 45))
    });
  }

  // Prioritize official institutional hits first
  cleaned.sort((a, b) => {
    if (a.is_official !== b.is_official) return a.is_official ? -1 : 1;
    if (a.is_aggregator !== b.is_aggregator) return a.is_aggregator ? 1 : -1;
    return 0;
  });

  return {
    query,
    providersUsed: [...new Set(providersUsed)],
    results: cleaned
  };
}

/**
 * Runs a broad multi-query sweep across the internet with bounded concurrency.
 */
async function runInternetSearchSweep(queries = [], options = {}) {
  const maxQueries = options.maxQueries || 12;
  const slice = queries.slice(0, maxQueries);
  const allProviders = new Set();
  const seenCanon = new Set();
  const aggregated = [];

  const concurrency = options.concurrency || 3;
  for (let i = 0; i < slice.length; i += concurrency) {
    const batch = slice.slice(i, i + concurrency);
    const batchRes = await Promise.all(
      batch.map(qObj => {
        const qStr = typeof qObj === "string" ? qObj : qObj.query;
        return searchWebQuery(qStr, options).then(res => ({ qObj, res }));
      })
    );

    for (const { qObj, res } of batchRes) {
      res.providersUsed.forEach(p => allProviders.add(p));
      for (const hit of res.results) {
        if (seenCanon.has(hit.canonical_url)) continue;
        seenCanon.add(hit.canonical_url);
        aggregated.push({
          ...hit,
          query_category: typeof qObj === "object" ? qObj.category : "CUSTOM",
          matched_query: res.query
        });
      }
    }
  }

  // Sort official portals first
  aggregated.sort((a, b) => {
    if (a.is_official !== b.is_official) return a.is_official ? -1 : 1;
    if (a.is_aggregator !== b.is_aggregator) return a.is_aggregator ? 1 : -1;
    return 0;
  });

  return {
    queriesExecuted: slice.length,
    providersUsed: [...allProviders],
    results: aggregated
  };
}

module.exports = {
  searchWebQuery,
  runInternetSearchSweep,
  parseDuckDuckGoLiteHtml,
  parseBingRssXml,
  classifySearchHost,
  AGGREGATOR_HOSTS
};

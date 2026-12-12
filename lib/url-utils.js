/**
 * URL Normalization & Deduplication Helpers
 */

function canonicalizeUrl(rawUrl) {
  if (!rawUrl) return "";
  try {
    const parsed = new URL(String(rawUrl).trim());
    // Normalize scheme to https for canonical comparison
    parsed.protocol = "https:";
    // Strip www. prefix on hostname for dedup comparison
    let host = parsed.hostname.toLowerCase();
    if (host.startsWith("www.")) host = host.slice(4);
    parsed.hostname = host;

    // Strip common tracking parameters
    const trackingParams = [
      "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
      "fbclid", "gclid", "ref", "source"
    ];
    for (const p of trackingParams) {
      parsed.searchParams.delete(p);
    }

    // Remove hash fragment
    parsed.hash = "";

    // Normalize trailing slash (keep "/" for root)
    let path = parsed.pathname.replace(/\/+$/, "");
    if (!path) path = "/";
    parsed.pathname = path;

    return parsed.toString();
  } catch {
    return String(rawUrl).trim().toLowerCase();
  }
}

module.exports = { canonicalizeUrl };

export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[c]));

export function formatEnum(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, c => c.toUpperCase());
}

export function formatFundingLabel(val) {
  const map = {
    FULLY_FUNDED: "Fully Funded",
    SUBSTANTIALLY_FUNDED: "Substantially Funded",
    PARTIALLY_FUNDED: "Partially Funded",
    STIPEND_ONLY: "Stipend Only",
    UNFUNDED: "Unfunded",
    UNKNOWN: "Funding Unstated"
  };
  return map[val] || formatEnum(val || "Funding Unstated");
}

export function formatShortDate(iso) {
  if (!iso) return "Rolling / TBA";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function normalizePercent(val) {
  if (!val) return 0;
  return val <= 1 ? Math.round(val * 100) : Math.round(val);
}

export function initialsFromName(name) {
  const parts = String(name || "SR").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "SR";
  return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
}

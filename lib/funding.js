/**
 * Funding Intelligence Engine for Opportunity Radar
 * Handles structured funding analysis, component breakdown, and rigorous classification.
 */

const FUNDING_COMPONENTS = [
  "STIPEND",
  "TUITION",
  "TRAVEL",
  "ACCOMMODATION",
  "MEALS",
  "VISA",
  "RELOCATION",
  "OTHER"
];

const FUNDING_CLASSIFICATIONS = {
  FULLY_FUNDED: "FULLY_FUNDED",
  SUBSTANTIALLY_FUNDED: "SUBSTANTIALLY_FUNDED",
  PARTIALLY_FUNDED: "PARTIALLY_FUNDED",
  STIPEND_ONLY: "STIPEND_ONLY",
  UNFUNDED: "UNFUNDED",
  UNKNOWN: "UNKNOWN"
};

/**
 * Evaluates structured funding components to produce a defensible classification.
 * Rule: NEVER label an opportunity FULLY_FUNDED unless major cost categories
 * (stipend/living + housing + travel/visa/tuition) are supported by evidence.
 */
function classifyFunding(components = [], generalText = "") {
  if (!components || components.length === 0) {
    const textLower = (generalText || "").toLowerCase();
    if (textLower.includes("unpaid") || textLower.includes("no stipend") || textLower.includes("volunteer")) {
      return {
        classification: FUNDING_CLASSIFICATIONS.UNFUNDED,
        score: 0.05,
        reasons: ["Explicitly marked as unpaid / unfunded"]
      };
    }
    return {
      classification: FUNDING_CLASSIFICATIONS.UNKNOWN,
      score: 0.25,
      reasons: ["No verified funding components listed"]
    };
  }

  const compMap = {};
  for (const c of components) {
    compMap[c.component] = c;
  }

  const hasCovered = (type) => compMap[type] && compMap[type].is_covered === 1 && compMap[type].is_unknown === 0;
  const isKnown = (type) => compMap[type] && compMap[type].is_unknown === 0;

  const hasStipend = hasCovered("STIPEND");
  const hasAccommodation = hasCovered("ACCOMMODATION");
  const hasTravel = hasCovered("TRAVEL");
  const hasTuitionWaiver = hasCovered("TUITION");
  const hasVisa = hasCovered("VISA");
  const hasMeals = hasCovered("MEALS");

  const reasons = [];

  // 1. Check for Fully Funded
  // Requirements: Stipend + Accommodation + (Travel or Tuition or Visa or Meals) all confirmed covered
  if (hasStipend && hasAccommodation && (hasTravel || hasTuitionWaiver || hasMeals || hasVisa)) {
    reasons.push("Comprehensive coverage confirmed: Stipend, housing, and travel/tuition/living allowances supported by evidence.");
    return {
      classification: FUNDING_CLASSIFICATIONS.FULLY_FUNDED,
      score: 1.0,
      reasons
    };
  }

  // 2. Substantially Funded
  // Examples: Stipend + Housing covered (even if travel is unconfirmed), or High Stipend + Travel
  if ((hasStipend && hasAccommodation) || (hasStipend && hasTravel)) {
    reasons.push("Substantial coverage confirmed: Major living and stipend expenses provided.");
    return {
      classification: FUNDING_CLASSIFICATIONS.SUBSTANTIALLY_FUNDED,
      score: 0.8,
      reasons
    };
  }

  // 3. Stipend Only
  if (hasStipend && !hasAccommodation && !hasTravel) {
    reasons.push("Stipend or living allowance confirmed; housing/travel not covered or unstated.");
    return {
      classification: FUNDING_CLASSIFICATIONS.STIPEND_ONLY,
      score: 0.5,
      reasons
    };
  }

  // 4. Partially Funded
  // Has travel or accommodation or tuition without full stipend
  if (hasTravel || hasAccommodation || hasTuitionWaiver || hasVisa) {
    reasons.push("Partial financial support (travel grant, tuition waiver, or housing assistance).");
    return {
      classification: FUNDING_CLASSIFICATIONS.PARTIALLY_FUNDED,
      score: 0.55,
      reasons
    };
  }

  // 5. Unfunded check
  const allUncovered = components.every(c => c.is_covered === 0 && c.is_unknown === 0);
  if (allUncovered) {
    reasons.push("All monitored funding components confirmed uncovered (unpaid).");
    return {
      classification: FUNDING_CLASSIFICATIONS.UNFUNDED,
      score: 0.05,
      reasons
    };
  }

  // 6. Unknown / Insufficient information
  reasons.push("Funding details incomplete or unverified in published announcement.");
  return {
    classification: FUNDING_CLASSIFICATIONS.UNKNOWN,
    score: 0.25,
    reasons
  };
}

/**
 * Extracts candidate funding components and quotes from page text.
 */
function extractFundingComponentsFromText(text, sourceUrl = "") {
  if (!text) return [];
  const clean = text.replace(/\s+/g, " ");
  const lower = clean.toLowerCase();
  const components = [];

  // Stipend
  const stipendRegex = /(?:stipend|fellowship|remuneration|allowance|honorarium)[:\s]+(?:rs\.?|inr|\$|€|chf|£)?\s*([0-9,]+(?:\s*(?:per month|\/month|pm|weekly|\/week|total|stipend))?)/i;
  const stipendMatch = clean.match(stipendRegex);
  if (stipendMatch) {
    components.push({
      component: "STIPEND",
      amount: stipendMatch[1].trim(),
      currency: clean.includes("Rs.") || clean.includes("INR") ? "INR" : (clean.includes("$") ? "USD" : (clean.includes("€") ? "EUR" : (clean.includes("CHF") ? "CHF" : ""))),
      frequency: lower.includes("per month") || lower.includes("/month") || lower.includes("pm") ? "MONTHLY" : (lower.includes("week") ? "WEEKLY" : "TOTAL"),
      is_covered: 1,
      is_unknown: 0,
      evidence_snippet: stipendMatch[0],
      source_url: sourceUrl
    });
  } else if (lower.includes("unpaid") || lower.includes("no stipend")) {
    components.push({
      component: "STIPEND",
      amount: "0",
      currency: "",
      frequency: "",
      is_covered: 0,
      is_unknown: 0,
      evidence_snippet: "Notice specifies unpaid / no stipend",
      source_url: sourceUrl
    });
  }

  // Accommodation
  if (lower.includes("accommodation provided") || lower.includes("free accommodation") || lower.includes("housing provided") || lower.includes("hostel accommodation") || lower.includes("subsidized accommodation")) {
    const accMatch = clean.match(/(?:free|subsidized|hostel|campus)?\s*(?:accommodation|housing)[^.]{0,80}/i);
    components.push({
      component: "ACCOMMODATION",
      amount: "",
      currency: "",
      frequency: "",
      is_covered: 1,
      is_unknown: 0,
      evidence_snippet: accMatch ? accMatch[0].trim() : "Accommodation provided",
      source_url: sourceUrl
    });
  } else if (lower.includes("no accommodation") || lower.includes("accommodation will not be provided") || lower.includes("own accommodation")) {
    components.push({
      component: "ACCOMMODATION",
      amount: "0",
      currency: "",
      frequency: "",
      is_covered: 0,
      is_unknown: 0,
      evidence_snippet: "Students must arrange their own accommodation",
      source_url: sourceUrl
    });
  }

  // Travel / Airfare
  if (lower.includes("travel reimbursement") || lower.includes("airfare") || lower.includes("travel allowance") || lower.includes("travel grant") || lower.includes("sleeper class railway fare") || lower.includes("return travel")) {
    const travMatch = clean.match(/(?:travel reimbursement|airfare|travel allowance|travel grant|sleeper class|return travel)[^.]{0,80}/i);
    components.push({
      component: "TRAVEL",
      amount: "",
      currency: "",
      frequency: "",
      is_covered: 1,
      is_unknown: 0,
      evidence_snippet: travMatch ? travMatch[0].trim() : "Travel allowance / reimbursement provided",
      source_url: sourceUrl
    });
  }

  // Tuition / Program Fee
  if (lower.includes("no tuition fee") || lower.includes("tuition waiver") || lower.includes("free of cost") || lower.includes("no registration fee") || lower.includes("no application fee")) {
    components.push({
      component: "TUITION",
      amount: "0",
      currency: "",
      frequency: "",
      is_covered: 1, // Covered / Free
      is_unknown: 0,
      evidence_snippet: "No programme or tuition fee charged",
      source_url: sourceUrl
    });
  } else if (lower.includes("fee:") || lower.includes("course fee") || lower.includes("programme fee")) {
    const feeMatch = clean.match(/(?:fee|course fee|programme fee)[:\s]+([^.]{5,50})/i);
    components.push({
      component: "TUITION",
      amount: feeMatch ? feeMatch[1].trim() : "",
      currency: "",
      frequency: "",
      is_covered: 0,
      is_unknown: 0,
      evidence_snippet: feeMatch ? feeMatch[0].trim() : "Programme fee required",
      source_url: sourceUrl
    });
  }

  // Visa support
  if (lower.includes("visa support") || lower.includes("visa assistance") || lower.includes("invitation letter for visa") || lower.includes("swiss visa") || lower.includes("work permit")) {
    components.push({
      component: "VISA",
      amount: "",
      currency: "",
      frequency: "",
      is_covered: 1,
      is_unknown: 0,
      evidence_snippet: "Visa support / invitation letter provided for international participants",
      source_url: sourceUrl
    });
  }

  // Meals / Food
  if (lower.includes("meals provided") || lower.includes("meal allowance") || lower.includes("food included") || lower.includes("mess facility")) {
    components.push({
      component: "MEALS",
      amount: "",
      currency: "",
      frequency: "",
      is_covered: 1,
      is_unknown: 0,
      evidence_snippet: "Meal allowance or mess facility provided",
      source_url: sourceUrl
    });
  }

  return components;
}

module.exports = {
  FUNDING_COMPONENTS,
  FUNDING_CLASSIFICATIONS,
  classifyFunding,
  extractFundingComponentsFromText
};

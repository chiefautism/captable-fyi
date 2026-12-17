// Delaware / California Charter Clause Parser & Exact Liquidation Waterfall Engine

export const PRESET_SCENARIOS = [
  {
    id: "dirty-2x-participating",
    name: "Series C Dirty Bridge (2x Participating)",
    jurisdiction: "DELAWARE",
    summary: "2x senior participating Series C + 1.5x Series B. 0.2% equity is worth $0 below $405M.",
    tranches: [
      { name: "Series C", raised: 120_000_000, ownershipPct: 24, multiple: 2.0, participating: true, capMultiple: 0, seniority: 1 },
      { name: "Series B", raised: 80_000_000, ownershipPct: 20, multiple: 1.5, participating: true, capMultiple: 3.0, seniority: 2 },
      { name: "Series A", raised: 45_000_000, ownershipPct: 18, multiple: 1.0, participating: false, capMultiple: 0, seniority: 3 }
    ],
    sampleCharter: `ARTICLE IV — AMENDED AND RESTATED CERTIFICATE OF INCORPORATION (DELAWARE)
Section 2.1. Senior Liquidation Preference. In the event of any Liquidation Event, the holders of Series C Preferred Stock shall be entitled to be paid out of the assets of the Corporation available for distribution, prior and in preference to any distribution to Series B, Series A, or Common Stock, an amount per share equal to two times (2x) the Series C Original Issue Price ($120,000,000 aggregate).
Section 2.2. Participation. After payment of the Series C and Series B (1.5x) Liquidation Preferences, the remaining assets shall be distributed ratably among the holders of Common Stock and the holders of Series C Preferred Stock and Series B Preferred Stock (up to a 3x participation cap) on an as-converted basis.`
  },
  {
    id: "clean-1x",
    name: "Clean Standard (1x Non-Participating)",
    jurisdiction: "DELAWARE",
    summary: "Standard YC / clean Series A–B. 1x non-participating pari passu. Preferred converts to common on upside.",
    tranches: [
      { name: "Series B", raised: 45_000_000, ownershipPct: 18, multiple: 1.0, participating: false, capMultiple: 0, seniority: 1 },
      { name: "Series A", raised: 15_000_000, ownershipPct: 20, multiple: 1.0, participating: false, capMultiple: 0, seniority: 1 }
    ],
    sampleCharter: `ARTICLE IV — AMENDED AND RESTATED CERTIFICATE OF INCORPORATION (DELAWARE)
Section 2. Liquidation Preference. In the event of any voluntary or involuntary liquidation, dissolution or winding up of the Corporation, the holders of shares of Series A and Series B Preferred Stock then outstanding shall be entitled to be paid on a pari passu basis out of the assets of the Corporation available for distribution, before any payment shall be made to the holders of Common Stock, an amount per share equal to the greater of (i) one times (1x) the Original Issue Price, or (ii) such amount per share as would have been payable had all shares of Preferred Stock been converted into Common Stock.`
  },
  {
    id: "zirp-unicorn",
    name: "2021 ZIRP Unicorn ($420M Raised)",
    jurisdiction: "DELAWARE",
    summary: "$420M raised at peak valuation with 1.5x senior Series D + 8% accruing dividend. Common underwater below $490M.",
    tranches: [
      { name: "Series D", raised: 180_000_000, ownershipPct: 18, multiple: 1.5, participating: false, capMultiple: 0, seniority: 1 },
      { name: "Series C", raised: 140_000_000, ownershipPct: 16, multiple: 1.0, participating: false, capMultiple: 0, seniority: 2 },
      { name: "Series B", raised: 75_000_000, ownershipPct: 18, multiple: 1.0, participating: false, capMultiple: 0, seniority: 2 },
      { name: "Series A", raised: 25_000_000, ownershipPct: 18, multiple: 1.0, participating: false, capMultiple: 0, seniority: 2 }
    ],
    sampleCharter: `ARTICLE IV — RESTATED CERTIFICATE OF INCORPORATION (DELAWARE)
Section 2.1. Series D Preference. Holders of Series D Preferred Stock shall receive, senior and prior to all other classes, an amount equal to 1.5x the Series D Original Issue Price plus accrued cumulative dividends at 8% per annum.
Section 2.2. Junior Preferred. Thereafter, Series C, Series B, and Series A Preferred Stock shall receive 1x Original Issue Price pari passu prior to Common Stock.`
  }
];

export function parseCharterText(text = "") {
  const clean = text.trim();
  if (!clean) return { flags: [], verdict: "No text provided", detected: {} };

  const flags = [];

  // Detect multiple > 1x
  const multMatch = clean.match(
    /\b(1\.5x|2x|2\.5x|3x|two times|three times|one and one[- ]half times|1\.5 times|2 times|3 times)\b/i
  );
  let maxMultiple = 1.0;
  if (multMatch) {
    const raw = multMatch[0].toLowerCase();
    if (raw.includes("3") || raw.includes("three")) maxMultiple = 3.0;
    else if (raw.includes("2.5")) maxMultiple = 2.5;
    else if (raw.includes("2") || raw.includes("two")) maxMultiple = 2.0;
    else if (raw.includes("1.5") || raw.includes("half")) maxMultiple = 1.5;

    flags.push({
      severity: "high",
      code: "MULTIPLE_PREF",
      title: `${maxMultiple}x Liquidation Preference Multiple`,
      detail: `Investors take ${maxMultiple}x their invested capital back before common stockholders see $1.`
    });
  }

  // Detect participating preferred
  const participating =
    /\b(participating preferred|shall also participate|participate.+pro\s*rata.+common|distributed ratably among the holders of common stock and the holders of.+preferred)\b/i.test(
      clean
    ) && !/non[- ]participating/i.test(clean);

  if (participating) {
    const capMatch = clean.match(/\b(\d(?:\.\d)?x|two times|three times)\s*(?:participation\s*)?cap\b/i);
    flags.push({
      severity: "high",
      code: "PARTICIPATING",
      title: capMatch
        ? `Participating Preferred (${capMatch[1]} cap)`
        : "Uncapped Participating Preferred (Double-Dip)",
      detail:
        "Investors take their full cash preference first AND then double-dip on their pro-rata share of what's left for common."
    });
  }

  // Detect seniority / stacked preference
  const stacked =
    /\b(senior and prior|prior and in preference to any distribution to series|senior liquidation preference)\b/i.test(
      clean
    );
  if (stacked) {
    flags.push({
      severity: "medium",
      code: "SENIOR_STACK",
      title: "Senior Stacked Preferences",
      detail:
        "Later-stage investors get paid in full before earlier preferred rounds and common stock."
    });
  }

  // Detect cumulative dividends
  const divMatch = clean.match(/\b(\d{1,2}%)\s*(?:per annum)?\s*(?:accruing|cumulative)\s*dividends?\b/i) ||
    clean.match(/\b(?:accruing|cumulative)\s*dividends?\s*(?:at|of)\s*(\d{1,2}%)/i);
  if (divMatch) {
    flags.push({
      severity: "medium",
      code: "CUMULATIVE_DIV",
      title: `${divMatch[1]} Cumulative Dividend`,
      detail:
        "The liquidation stack grows every year the company stays private, quietly pushing common further underwater."
    });
  }

  // Detect jurisdiction
  const jurisdiction = /\bcalifornia\b/i.test(clean)
    ? "CALIFORNIA"
    : /\bdelaware\b/i.test(clean)
    ? "DELAWARE"
    : "UNKNOWN";

  const highCount = flags.filter((f) => f.severity === "high").length;
  const verdict =
    highCount >= 2
      ? "Dirty term sheet"
      : highCount === 1
      ? "Investor-heavy"
      : flags.length > 0
      ? "Caution"
      : "Clean 1x standard";

  return {
    verdict,
    jurisdiction,
    detected: { maxMultiple, participating, stacked, hasDividend: Boolean(divMatch) },
    flags
  };
}

/**
 * Exact liquidation waterfall calculation for an exit valuation.
 * Handles senior tiers, non-participating conversion decisions, and participating preferred with optional caps.
 */
export function evaluateExit(tranches, exitValuation, employeeEquityPct = 0.2, strikeCost = 0) {
  const exit = Math.max(0, Number(exitValuation) || 0);
  const cleanTranches = (tranches || []).map((t) => ({
    name: t.name || "Preferred",
    raised: Math.max(0, Number(t.raised) || 0),
    ownershipPct: Math.max(0, Number(t.ownershipPct) || 0),
    multiple: Math.max(1, Number(t.multiple) || 1),
    participating: Boolean(t.participating),
    capMultiple: Math.max(0, Number(t.capMultiple) || 0),
    seniority: Number(t.seniority) || 1
  }));

  const totalPrefOwnership = cleanTranches.reduce((s, t) => s + t.ownershipPct, 0);
  const commonPoolPct = Math.max(1, 100 - totalPrefOwnership);

  // Determine which non-participating tranches choose to convert to common at this exit
  // Iterative best-response (converges in <= tranches.length steps)
  const converted = new Set();
  for (let iter = 0; iter < cleanTranches.length + 1; iter++) {
    const payout = simulateWithConversionSet(cleanTranches, exit, commonPoolPct, converted);
    let changed = false;
    for (let i = 0; i < cleanTranches.length; i++) {
      const t = cleanTranches[i];
      if (t.participating) {
        // Capped participating converts if unconverted cap payout < pure pro-rata conversion
        if (t.capMultiple > 0 && !converted.has(i)) {
          const testSet = new Set(converted);
          testSet.add(i);
          const testPayout = simulateWithConversionSet(cleanTranches, exit, commonPoolPct, testSet);
          if (testPayout.tranchePayouts[i] > payout.tranchePayouts[i] + 1) {
            converted.add(i);
            changed = true;
          }
        }
        continue;
      }
      if (!converted.has(i)) {
        const testSet = new Set(converted);
        testSet.add(i);
        const testPayout = simulateWithConversionSet(cleanTranches, exit, commonPoolPct, testSet);
        if (testPayout.tranchePayouts[i] > payout.tranchePayouts[i] + 1) {
          converted.add(i);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  const finalSim = simulateWithConversionSet(cleanTranches, exit, commonPoolPct, converted);
  const commonPoolPayout = finalSim.commonPayout;
  const employeeShareOfCommon = (employeeEquityPct / commonPoolPct);
  const grossEmployeePayout = commonPoolPayout * employeeShareOfCommon;
  const netEmployeePayout = Math.max(0, grossEmployeePayout - Math.max(0, Number(strikeCost) || 0));
  const headlineValue = exit * (employeeEquityPct / 100);
  const haircutPct =
    headlineValue > 0 ? ((netEmployeePayout - headlineValue) / headlineValue) * 100 : 0;

  return {
    exitValuation: exit,
    commonPoolPct,
    commonPoolPayout,
    headlineValue,
    grossEmployeePayout,
    netEmployeePayout,
    haircutPct,
    trancheBreakdown: cleanTranches.map((t, i) => ({
      name: t.name,
      preferenceDue: t.raised * t.multiple,
      payout: finalSim.tranchePayouts[i],
      converted: converted.has(i)
    }))
  };
}

function simulateWithConversionSet(tranches, exit, commonPoolPct, converted) {
  let remaining = exit;
  const tranchePayouts = new Array(tranches.length).fill(0);

  // 1. Pay preference stack in seniority order (lowest number = most senior)
  const tiers = [...new Set(tranches.map((t) => t.seniority))].sort((a, b) => a - b);
  for (const tier of tiers) {
    const idxs = tranches
      .map((t, i) => ({ t, i }))
      .filter(({ t, i }) => t.seniority === tier && !converted.has(i));

    const tierDue = idxs.reduce((s, { t }) => s + t.raised * t.multiple, 0);
    if (tierDue <= 0 || remaining <= 0) continue;

    if (remaining >= tierDue) {
      for (const { t, i } of idxs) {
        tranchePayouts[i] += t.raised * t.multiple;
      }
      remaining -= tierDue;
    } else {
      const ratio = remaining / tierDue;
      for (const { t, i } of idxs) {
        tranchePayouts[i] += t.raised * t.multiple * ratio;
      }
      remaining = 0;
    }
  }

  // 2. Distribute remaining proceeds among Common + Converted Preferred + Participating Preferred
  if (remaining <= 0) {
    return { tranchePayouts, commonPayout: 0 };
  }

  const participatingIdxs = tranches
    .map((t, i) => ({ t, i }))
    .filter(({ t, i }) => t.participating && !converted.has(i));
  const convertedIdxs = tranches
    .map((t, i) => ({ t, i }))
    .filter(({ i }) => converted.has(i));

  // Iterative distribution to handle participation caps accurately
  let poolLeft = remaining;
  let commonPayout = 0;
  const activePart = new Set(participatingIdxs.map(({ i }) => i));

  for (let step = 0; step < 6 && poolLeft > 0.5; step++) {
    let denomPct = commonPoolPct;
    for (const { i } of convertedIdxs) denomPct += tranches[i].ownershipPct;
    for (const i of activePart) denomPct += tranches[i].ownershipPct;

    if (denomPct <= 0) break;

    let overflow = 0;
    commonPayout += poolLeft * (commonPoolPct / denomPct);
    for (const { i } of convertedIdxs) {
      tranchePayouts[i] += poolLeft * (tranches[i].ownershipPct / denomPct);
    }

    for (const i of [...activePart]) {
      const t = tranches[i];
      const share = poolLeft * (t.ownershipPct / denomPct);
      if (t.capMultiple > 0) {
        const capTotal = t.raised * t.capMultiple;
        const room = Math.max(0, capTotal - tranchePayouts[i]);
        if (share >= room) {
          tranchePayouts[i] += room;
          overflow += share - room;
          activePart.delete(i);
        } else {
          tranchePayouts[i] += share;
        }
      } else {
        tranchePayouts[i] += share;
      }
    }

    poolLeft = overflow;
  }

  return { tranchePayouts, commonPayout };
}

export function computeWaterfallAnalysis({
  tranches,
  exitValuation = 350_000_000,
  employeeEquityPct = 0.2,
  strikeCost = 0
}) {
  const totalRaised = tranches.reduce((s, t) => s + (Number(t.raised) || 0), 0);
  const totalPreferenceStack = tranches.reduce(
    (s, t) => s + (Number(t.raised) || 0) * Math.max(1, Number(t.multiple) || 1),
    0
  );

  // Zero-value ceiling: exact exit where common stock starts receiving > $0
  const zeroValueCeiling = totalPreferenceStack;

  const current = evaluateExit(tranches, exitValuation, employeeEquityPct, strikeCost);

  const maxChartExit = Math.max(
    1_000_000_000,
    Math.ceil((Math.max(exitValuation, totalPreferenceStack * 2.5) / 100_000_000)) * 100_000_000
  );

  const steps = 40;
  const curve = [];
  for (let i = 0; i <= steps; i++) {
    const ex = Math.round((maxChartExit * i) / steps);
    const pt = evaluateExit(tranches, ex, employeeEquityPct, strikeCost);
    curve.push({
      exit: ex,
      headline: Math.round(pt.headlineValue),
      actual: Math.round(pt.netEmployeePayout)
    });
  }

  return {
    totalRaised,
    totalPreferenceStack,
    zeroValueCeiling,
    maxChartExit,
    current,
    curve
  };
}

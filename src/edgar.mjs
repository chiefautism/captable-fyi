// Live SEC EDGAR Form D searcher & XML parser (free, unauthenticated, polite User-Agent)

const SEC_HEADERS = {
  "User-Agent": "CapTableFyi/1.0 (audit@captable.fyi)",
  Accept: "application/json, application/xml, text/xml"
};

function xmlTag(xml, tag) {
  const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  return m ? m[1].trim() : null;
}

function xmlNum(xml, tag) {
  const raw = xmlTag(xml, tag);
  if (!raw || /indefinite/i.test(raw)) return null;
  const n = Number(raw.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function isLikelySpv(name = "") {
  return /\b(spv|series\s+[ivx0-9]+\s+a\s+series\s+of|a\s+series\s+of|fund|partners|lp|l\.p\.|llc|feeder|capital\s+fund|ventures|holdings\s+llc)\b/i.test(
    name
  );
}

export async function searchEdgarFormD(query, { includeSpvs = false } = {}) {
  const q = (query || "").trim();
  if (!q) return { query: "", filings: [] };

  const searchUrl = `https://efts.sec.gov/LATEST/search-index?q=${encodeURIComponent(
    `"${q}"`
  )}&forms=D`;

  const res = await fetch(searchUrl, { headers: SEC_HEADERS });
  if (!res.ok) throw new Error(`SEC EDGAR HTTP ${res.status}`);
  const data = await res.json();

  const rawHits = (data.hits?.hits || []).slice(0, 24);

  // Deduplicate by accession and prioritize operating corporations
  const seen = new Set();
  const candidates = [];
  for (const h of rawHits) {
    const id = h._id || "";
    if (!id.includes(":") || seen.has(id)) continue;
    seen.add(id);

    const displayName = h._source?.display_names?.[0] || "";
    const spv = isLikelySpv(displayName);
    if (!includeSpvs && spv) continue;

    candidates.push({
      id,
      cik: h._source?.ciks?.[0] || "",
      form: h._source?.form || "D",
      fileDate: h._source?.file_date || "",
      displayName,
      isSpv: spv
    });
  }

  // Fallback: if filtering SPVs left 0 hits, include top raw hits so user still sees results
  const finalCandidates = (candidates.length > 0 ? candidates : rawHits.slice(0, 6).map((h) => ({
    id: h._id || "",
    cik: h._source?.ciks?.[0] || "",
    form: h._source?.form || "D",
    fileDate: h._source?.file_date || "",
    displayName: h._source?.display_names?.[0] || "",
    isSpv: isLikelySpv(h._source?.display_names?.[0] || "")
  }))).slice(0, 8);

  const filings = await Promise.all(
    finalCandidates.map(async (c) => {
      try {
        const cikNum = String(parseInt(c.cik, 10));
        const [acc, file] = c.id.split(":");
        const accNoDash = acc.replace(/-/g, "");
        const xmlUrl = `https://www.sec.gov/Archives/edgar/data/${cikNum}/${accNoDash}/${file}`;
        const viewerUrl = `https://www.sec.gov/Archives/edgar/data/${cikNum}/${accNoDash}/xslFormDX01/${file}`;

        const r = await fetch(xmlUrl, { headers: SEC_HEADERS });
        if (!r.ok) return null;
        const xml = await r.text();

        const entityName = xmlTag(xml, "entityName") || c.displayName;
        const jurisdiction = xmlTag(xml, "jurisdictionOfInc") || "Unknown";
        const entityType = xmlTag(xml, "entityType") || "";
        const city = xmlTag(xml, "city") || "";
        const state = xmlTag(xml, "stateOrCountryDescription") || xmlTag(xml, "stateOrCountry") || "";
        const offeringAmount = xmlNum(xml, "totalOfferingAmount");
        const amountSold = xmlNum(xml, "totalAmountSold");
        const investors = xmlNum(xml, "totalNumberAlreadyInvested");
        const isEquity = /<isEquityType>\s*true\s*<\/isEquityType>/i.test(xml);
        const isDebt = /<isDebtType>\s*true\s*<\/isDebtType>/i.test(xml);

        return {
          accession: acc,
          cik: cikNum,
          entityName,
          form: c.form,
          fileDate: c.fileDate,
          jurisdiction,
          entityType,
          location: [city, state].filter(Boolean).join(", "),
          offeringAmount,
          amountSold,
          investors,
          securityType: isEquity ? "Equity" : isDebt ? "Debt / Convertible" : "Other",
          isSpv: c.isSpv,
          secUrl: viewerUrl,
          xmlUrl
        };
      } catch {
        return null;
      }
    })
  );

  const valid = filings
    .filter(Boolean)
    .sort((a, b) => (b.fileDate || "").localeCompare(a.fileDate || ""));

  return { query: q, filings: valid };
}

// Fetches real operating-company SEC EDGAR Form D filings and builds data/leaderboard.json
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.join(__dirname, "..", "data", "leaderboard.json");
const HEADERS = { "User-Agent": "CapTableFyi/1.0 (audit@captable.fyi)" };

const TARGETS = [
  { label: "Databricks", match: /^databricks,?\s*inc/i },
  { label: "Anthropic", match: /^anthropic,?\s*(pbc|inc)/i },
  { label: "Harvey", match: /^harvey ai corp/i },
  { label: "Anduril", match: /^anduril industries,?\s*inc/i },
  { label: "Scale AI", match: /^scale ai,?\s*inc/i },
  { label: "Figma", match: /^figma,?\s*inc/i },
  { label: "Ramp", match: /^ramp business corp/i },
  { label: "Notion", match: /^notion labs,?\s*inc/i },
  { label: "Mercury", match: /^mercury technologies,?\s*inc/i },
  { label: "Vanta", match: /^vanta,?\s*inc/i },
  { label: "Airtable", match: /^formagrid,?\s*inc/i },
  { label: "Vercel", match: /^vercel,?\s*inc/i },
  { label: "Perplexity", match: /^perplexity ai,?\s*inc/i },
  { label: "Deel", match: /^deel,?\s*inc/i },
  { label: "Brex", match: /^brex,?\s*inc/i },
  { label: "Rippling", match: /^rippling people center,?\s*inc/i },
  { label: "Cognition", match: /^cognition ai,?\s*inc/i },
  { label: "Replit", match: /^replit,?\s*inc/i }
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

async function findOperatingCik(target) {
  const q = target.label === "Airtable" ? "Formagrid" : target.label;
  const r = await fetch(
    `https://efts.sec.gov/LATEST/search-index?q=${encodeURIComponent(`"${q}"`)}&forms=D`,
    { headers: HEADERS }
  );
  if (!r.ok) return null;
  const d = await r.json();
  for (const h of d.hits?.hits || []) {
    const dn = (h._source?.display_names?.[0] || "").replace(/\s*\(CIK.*\)$/i, "").trim();
    if (target.match.test(dn)) {
      return { cik: h._source.ciks[0], entityName: dn };
    }
  }
  return null;
}

async function fetchCikFormDs(cik) {
  const padded = String(cik).padStart(10, "0");
  const cikNum = String(parseInt(cik, 10));
  const sub = await fetch(`https://data.sec.gov/submissions/CIK${padded}.json`, {
    headers: HEADERS
  }).then((r) => (r.ok ? r.json() : null));
  if (!sub) return null;

  const recent = sub.filings?.recent || {};
  const forms = recent.form || [];
  const accessions = recent.accessionNumber || [];
  const dates = recent.filingDate || [];
  const docs = recent.primaryDocument || [];

  const formDEntries = [];
  for (let i = 0; i < forms.length; i++) {
    if (forms[i] === "D" || forms[i] === "D/A") {
      formDEntries.push({
        form: forms[i],
        accession: accessions[i],
        date: dates[i],
        doc: (docs[i] || "primary_doc.xml").replace(/^xslFormDX01\//i, "")
      });
    }
  }

  const rounds = [];
  let jurisdiction = "DELAWARE";
  let location = "";

  // Fetch up to 8 most recent Form D filings per company
  for (const entry of formDEntries.slice(0, 8)) {
    const accNoDash = entry.accession.replace(/-/g, "");
    const xmlUrl = `https://www.sec.gov/Archives/edgar/data/${cikNum}/${accNoDash}/${entry.doc}`;
    const secUrl = `https://www.sec.gov/Archives/edgar/data/${cikNum}/${accNoDash}/xslFormDX01/${entry.doc}`;
    const xml = await fetch(xmlUrl, { headers: HEADERS }).then((r) => (r.ok ? r.text() : ""));
    if (!xml) continue;

    jurisdiction = xmlTag(xml, "jurisdictionOfInc") || jurisdiction;
    const city = xmlTag(xml, "city") || "";
    const st = xmlTag(xml, "stateOrCountry") || "";
    if (city) location = [city, st].filter(Boolean).join(", ");

    const sold = xmlNum(xml, "totalAmountSold");
    const offering = xmlNum(xml, "totalOfferingAmount");
    const amount = sold || offering;
    if (!amount || amount < 1_000_000) {
      await sleep(110);
      continue;
    }

    // Deduplicate D/A amendments that report the same year/offering size
    const year = entry.date.slice(0, 4);
    const dupIdx = rounds.findIndex(
      (r) =>
        r.year === year &&
        Math.abs(r.amount - amount) / Math.max(r.amount, amount) < 0.25
    );
    if (dupIdx >= 0) {
      if (amount > rounds[dupIdx].amount) {
        rounds[dupIdx] = { ...rounds[dupIdx], amount, sold, offering, date: entry.date, form: entry.form, secUrl };
      }
    } else {
      rounds.push({
        year,
        date: entry.date,
        form: entry.form,
        amount,
        sold,
        offering,
        secUrl
      });
    }
    await sleep(110);
  }

  return {
    cik: cikNum,
    entityName: sub.name,
    jurisdiction,
    location,
    rounds: rounds.sort((a, b) => b.date.localeCompare(a.date))
  };
}

async function main() {
  const rows = [];
  for (const t of TARGETS) {
    try {
      const found = await findOperatingCik(t);
      if (!found) {
        console.log(`Skip ${t.label}: no operating Form D CIK`);
        await sleep(120);
        continue;
      }
      const details = await fetchCikFormDs(found.cik);
      if (!details || details.rounds.length === 0) {
        await sleep(120);
        continue;
      }
      const totalSecDisclosed = details.rounds.reduce((s, r) => s + r.amount, 0);
      rows.push({
        label: t.label,
        entityName: details.entityName || found.entityName,
        cik: details.cik,
        jurisdiction: details.jurisdiction,
        location: details.location,
        filingsCount: details.rounds.length,
        latestFilingDate: details.rounds[0].date,
        totalSecDisclosed,
        latestSecUrl: details.rounds[0].secUrl,
        rounds: details.rounds
      });
      console.log(
        `OK ${t.label} (${details.entityName}): ${details.rounds.length} rounds, $${(
          totalSecDisclosed / 1e6
        ).toFixed(1)}M`
      );
      await sleep(120);
    } catch (err) {
      console.error(`ERR ${t.label}:`, err.message);
    }
  }

  rows.sort((a, b) => b.totalSecDisclosed - a.totalSecDisclosed);
  await fs.mkdir(path.dirname(OUT_PATH), { recursive: true });
  await fs.writeFile(
    OUT_PATH,
    JSON.stringify({ updatedAt: new Date().toISOString(), companies: rows }, null, 2)
  );
  console.log(`\nSaved ${rows.length} startups to ${OUT_PATH}`);
}

main();

const TIER_ORDER = ["SSS", "S", "A", "B", "C", "D", "F"];
const HUBS = ["All CA", "San Francisco", "Palo Alto", "Menlo Park", "Los Angeles", "San Diego", "Mountain View"];

const state = {
  companies: [],
  presets: [],
  mode: "1x", // "1x" | "2x"
  sort: "sss-f",
  tierFilter: "ALL",
  hubFilter: "All CA",
  search: "",
  activeCompany: null,
  equityPct: 0.2,
  multiple: 1,
  participating: false,
  exitValuation: 500_000_000,
  toastTimer: null
};

const els = {
  topProgress: document.getElementById("topProgress"),
  searchInput: document.getElementById("searchInput"),
  sortSelect: document.getElementById("sortSelect"),
  modeTabs: document.getElementById("modeTabs"),
  modeIndicator: document.getElementById("modeIndicator"),
  tierBar: document.getElementById("tierBar"),
  tierPills: document.getElementById("tierPills"),
  hubPills: document.getElementById("hubPills"),
  edgarFallback: document.getElementById("edgarFallback"),
  inspRoundsWrap: document.getElementById("inspRoundsWrap"),
  inspRoundsList: document.getElementById("inspRoundsList"),
  kpiCount: document.getElementById("kpiCount"),
  kpiTotalStack: document.getElementById("kpiTotalStack"),
  kpiStackLabel: document.getElementById("kpiStackLabel"),
  kpiMedian: document.getElementById("kpiMedian"),
  colFloorLabel: document.getElementById("colFloorLabel"),
  leaderboardList: document.getElementById("leaderboardList"),
  // Inspector Drawer
  inspectorDrawer: document.getElementById("inspectorDrawer"),
  closeInspBtn: document.getElementById("closeInspBtn"),
  inspTitle: document.getElementById("inspTitle"),
  inspMeta: document.getElementById("inspMeta"),
  inspVerdict: document.getElementById("inspVerdict"),
  equityInput: document.getElementById("equityInput"),
  multSelect: document.getElementById("multSelect"),
  partToggle: document.getElementById("partToggle"),
  exitDisplay: document.getElementById("exitDisplay"),
  exitSlider: document.getElementById("exitSlider"),
  inspZero: document.getElementById("inspZero"),
  inspPaper: document.getElementById("inspPaper"),
  inspActual: document.getElementById("inspActual"),
  inspHaircut: document.getElementById("inspHaircut"),
  waterfallSvg: document.getElementById("waterfallSvg"),
  inspSecLink: document.getElementById("inspSecLink"),
  openCharterFromInsp: document.getElementById("openCharterFromInsp"),
  // Charter Drawer
  openCharterBtn: document.getElementById("openCharterBtn"),
  closeCharterBtn: document.getElementById("closeCharterBtn"),
  charterDrawer: document.getElementById("charterDrawer"),
  charterTextarea: document.getElementById("charterTextarea"),
  loadSampleCharterBtn: document.getElementById("loadSampleCharterBtn"),
  parseCharterBtn: document.getElementById("parseCharterBtn"),
  charterOutput: document.getElementById("charterOutput"),
  toast: document.getElementById("toast")
};

function esc(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getTier(floorUsd) {
  if (floorUsd <= 15_000_000) return { code: "SSS", cls: "tier-sss", label: "Ultra-light stack" };
  if (floorUsd <= 40_000_000) return { code: "S", cls: "tier-s", label: "Clean early stack" };
  if (floorUsd <= 100_000_000) return { code: "A", cls: "tier-a", label: "Healthy Series A/B" };
  if (floorUsd <= 250_000_000) return { code: "B", cls: "tier-b", label: "Mid-stage weight" };
  if (floorUsd <= 500_000_000) return { code: "C", cls: "tier-c", label: "Heavy stack" };
  if (floorUsd <= 1_000_000_000) return { code: "D", cls: "tier-d", label: "High $0 floor" };
  return { code: "F", cls: "tier-f", label: "Billion-dollar wall" };
}

function fmtUsd(n) {
  const abs = Math.abs(n || 0);
  if (abs >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `$${(n / 1_000_000).toFixed(abs >= 100_000_000 ? 0 : 1)}M`;
  return "$" + Math.round(n || 0).toLocaleString("en-US");
}

function showToast(msg) {
  clearTimeout(state.toastTimer);
  els.toast.textContent = msg;
  els.toast.classList.add("show");
  state.toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2000);
}

function moveIndicator() {
  const active = els.modeTabs.querySelector(".tab.active");
  if (!active || !els.modeIndicator) return;
  els.modeIndicator.style.width = `${active.offsetWidth}px`;
  els.modeIndicator.style.transform = `translateX(${active.offsetLeft}px)`;
}

async function init() {
  moveIndicator();
  window.addEventListener("resize", moveIndicator);
  const [lbRes, presetRes] = await Promise.all([
    fetch("/api/leaderboard"),
    fetch("/api/presets")
  ]);
  const lb = await lbRes.json();
  const pr = await presetRes.json();
  state.companies = lb.companies || [];
  state.presets = pr.presets || [];
  renderSummary();
  renderTierAndHubFilters();
  renderLeaderboard();
}

function renderTierAndHubFilters() {
  const mult = state.mode === "2x" ? 2 : 1;
  const counts = Object.fromEntries(TIER_ORDER.map((t) => [t, 0]));
  for (const c of state.companies) {
    counts[getTier(c.totalSecDisclosed * mult).code]++;
  }
  const total = Math.max(1, state.companies.length);

  els.tierBar.innerHTML = TIER_ORDER.map((t) => {
    const pct = ((counts[t] / total) * 100).toFixed(2);
    return `<div class="tb-seg tb-${t.toLowerCase()}" data-tier="${t}" style="width:${pct}%" title="${t}: ${counts[t]} startups"></div>`;
  }).join("");

  els.tierBar.querySelectorAll(".tb-seg").forEach((seg) => {
    seg.addEventListener("click", () => {
      state.tierFilter = state.tierFilter === seg.dataset.tier ? "ALL" : seg.dataset.tier;
      renderTierAndHubFilters();
      renderLeaderboard();
    });
  });

  els.tierPills.innerHTML =
    `<button class="fpill ${state.tierFilter === "ALL" ? "active" : ""}" data-tier="ALL">All <span class="fnum">${state.companies.length}</span></button>` +
    TIER_ORDER.map(
      (t) =>
        `<button class="fpill ${state.tierFilter === t ? "active" : ""}" data-tier="${t}">${t} <span class="fnum">${counts[t]}</span></button>`
    ).join("");

  els.tierPills.querySelectorAll(".fpill").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.tierFilter = btn.dataset.tier;
      renderTierAndHubFilters();
      renderLeaderboard();
    });
  });

  els.hubPills.innerHTML = HUBS.map(
    (h) => `<button class="fpill ${state.hubFilter === h ? "active" : ""}" data-hub="${esc(h)}">${esc(h)}</button>`
  ).join("");

  els.hubPills.querySelectorAll(".fpill").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.hubFilter = btn.dataset.hub;
      renderTierAndHubFilters();
      renderLeaderboard();
    });
  });
}

function renderSummary() {
  const mult = state.mode === "2x" ? 2 : 1;
  const total = state.companies.reduce((s, c) => s + c.totalSecDisclosed * mult, 0);
  const mid = state.companies[Math.floor(state.companies.length / 2)]?.totalSecDisclosed || 0;

  els.kpiCount.textContent = state.companies.length.toLocaleString();
  els.kpiTotalStack.textContent = fmtUsd(total);
  els.kpiStackLabel.textContent = `Combined ${state.mode} preference floor`;
  els.kpiMedian.textContent = fmtUsd(mid * mult);
  els.colFloorLabel.textContent = `Worth $0 below (${state.mode})`;
}

function renderLeaderboard() {
  const q = state.search.trim().toLowerCase();
  const mult = state.mode === "2x" ? 2 : 1;

  const matched = state.companies
    .map((c, idx) => ({ c, idx, floor: c.totalSecDisclosed * mult, tier: getTier(c.totalSecDisclosed * mult) }))
    .filter(({ c, tier }) => {
      if (state.tierFilter !== "ALL" && tier.code !== state.tierFilter) return false;
      if (state.hubFilter !== "All CA" && !(c.location || "").toLowerCase().includes(state.hubFilter.toLowerCase())) {
        return false;
      }
      if (q) {
        return `${c.label} ${c.entityName} ${c.location} ${c.industry || ""}`.toLowerCase().includes(q);
      }
      return true;
    });

  if (state.sort === "sss-f") {
    matched.sort((a, b) => a.floor - b.floor);
  } else if (state.sort === "f-sss") {
    matched.sort((a, b) => b.floor - a.floor);
  } else if (state.sort === "rounds") {
    matched.sort((a, b) => (b.c.filingsCount || 1) - (a.c.filingsCount || 1) || b.floor - a.floor);
  } else if (state.sort === "newest") {
    matched.sort((a, b) => (b.c.latestYear || "0").localeCompare(a.c.latestYear || "0") || a.floor - b.floor);
  }

  // Show live SEC EDGAR search offer whenever user types a query
  if (q.length >= 2) {
    els.edgarFallback.classList.remove("hidden");
    els.edgarFallback.innerHTML = `
      <span>Looking for a startup outside the 2026 Top 150?</span>
      <button id="liveEdgarBtn" class="btn-black">Search all SEC EDGAR for "${esc(state.search.trim())}"</button>
    `;
    document.getElementById("liveEdgarBtn").addEventListener("click", () => runLiveEdgarSearch(state.search.trim()));
  } else {
    els.edgarFallback.classList.add("hidden");
  }

  if (!matched.length) {
    els.leaderboardList.innerHTML = `<div style="padding:40px 0;text-align:center;color:#737373">No match in Top 150 — click above to query SEC EDGAR live.</div>`;
    return;
  }

  els.leaderboardList.innerHTML = matched
    .slice(0, 200)
    .map(({ c, idx, floor, tier }, displayIdx) => {
      return `
        <div class="lb-row" data-idx="${idx}">
          <span class="lb-rank">#${displayIdx + 1}</span>
          <div>
            <div class="lb-name-wrap">
              <span class="tier ${tier.cls}" title="${tier.label}">${tier.code}</span>
              <span class="lb-name">${esc(c.label)}</span>
            </div>
            <div class="lb-sub">${esc(c.location || "CA")} · ${esc(c.industry || "Technology")} · ${c.filingsCount || 1} round${(c.filingsCount || 1) === 1 ? "" : "s"} (${esc(c.firstYear || c.latestYear || "2026")}${c.firstYear && c.latestYear && c.firstYear !== c.latestYear ? `–${esc(c.latestYear)}` : ""})</div>
          </div>
          <span class="lb-amt">${fmtUsd(c.totalSecDisclosed)}</span>
          <span class="lb-floor">${fmtUsd(floor)}</span>
          <span class="lb-inspect">Inspect →</span>
        </div>`;
    })
    .join("");

  els.leaderboardList.querySelectorAll(".lb-row").forEach((row) => {
    row.addEventListener("click", () => openInspector(state.companies[Number(row.dataset.idx)]));
  });
}

async function runLiveEdgarSearch(q) {
  els.topProgress.classList.add("active");
  try {
    const res = await fetch(`/api/edgar?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    const first = (data.filings || []).find((f) => f.amountSold || f.offeringAmount);
    if (!first) {
      showToast(`No Form D dollar amount found on SEC EDGAR for "${q}"`);
      return;
    }
    const amt = first.amountSold || first.offeringAmount;
    openInspector({
      label: first.entityName.replace(/,?\s*(inc\.?|corp\.?)$/i, ""),
      entityName: first.entityName,
      jurisdiction: first.jurisdiction,
      location: first.location || "US",
      industry: first.securityType,
      latestFilingDate: first.fileDate,
      totalSecDisclosed: amt,
      latestSecUrl: first.secUrl
    });
  } catch (err) {
    showToast(err.message);
  } finally {
    els.topProgress.classList.remove("active");
  }
}

function openInspector(company) {
  state.activeCompany = company;
  state.multiple = state.mode === "2x" ? 2 : 1;
  state.participating = state.mode === "2x";

  const floor = company.totalSecDisclosed * state.multiple;
  state.exitValuation = Math.round((floor * 1.45) / 5_000_000) * 5_000_000 || 100_000_000;

  els.inspTitle.textContent = company.label;
  els.inspMeta.textContent = `${company.jurisdiction} · ${company.location || "CA"} · SEC Form D ${fmtUsd(company.totalSecDisclosed)} (${company.latestFilingDate})`;
  els.inspSecLink.href = company.latestSecUrl;
  els.multSelect.value = String(state.multiple);
  els.partToggle.checked = state.participating;

  if (Array.isArray(company.rounds) && company.rounds.length > 0) {
    els.inspRoundsWrap.classList.remove("hidden");
    els.inspRoundsList.innerHTML = company.rounds
      .map(
        (r) => `
        <div class="round-item">
          <span class="mono"><strong>${fmtUsd(r.amount)}</strong> · Form ${esc(r.form)} · ${esc(r.date || r.year)}</span>
          <a href="${esc(r.secUrl)}" target="_blank" rel="noopener noreferrer">SEC.gov ↗</a>
        </div>`
      )
      .join("");
  } else {
    els.inspRoundsWrap.classList.add("hidden");
  }

  els.inspectorDrawer.classList.add("open");
  els.inspectorDrawer.setAttribute("aria-hidden", "false");
  updateInspector();
}

function closeInspector() {
  els.inspectorDrawer.classList.remove("open");
  els.inspectorDrawer.setAttribute("aria-hidden", "true");
}

async function updateInspector() {
  if (!state.activeCompany) return;
  const c = state.activeCompany;
  const tranches = [
    {
      name: `${c.label} Preferred`,
      raised: c.totalSecDisclosed,
      ownershipPct: 35,
      multiple: state.multiple,
      participating: state.participating,
      capMultiple: 0,
      seniority: 1
    }
  ];

  const res = await fetch("/api/waterfall", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      tranches,
      exitValuation: state.exitValuation,
      employeeEquityPct: state.equityPct,
      strikeCost: 0
    })
  });
  const data = await res.json();

  els.exitSlider.max = String(data.maxChartExit);
  els.exitSlider.value = String(Math.min(state.exitValuation, data.maxChartExit));
  els.exitDisplay.textContent = fmtUsd(state.exitValuation);

  const tier = getTier(data.zeroValueCeiling);
  els.inspTitle.innerHTML = `${esc(c.label)} <span class="tier ${tier.cls}" style="vertical-align:middle;margin-left:6px">${tier.code}</span>`;

  const cur = data.current;
  els.inspZero.textContent = fmtUsd(data.zeroValueCeiling);
  els.inspPaper.textContent = fmtUsd(cur.headlineValue);
  els.inspActual.textContent = fmtUsd(cur.netEmployeePayout);
  els.inspHaircut.textContent = `${cur.haircutPct >= 0 ? "+" : ""}${cur.haircutPct.toFixed(0)}%`;

  if (cur.netEmployeePayout <= 0) {
    els.inspVerdict.className = "verdict-banner";
    els.inspVerdict.innerHTML = `At a <strong>${fmtUsd(state.exitValuation)}</strong> exit, your <strong>${state.equityPct}%</strong> pays <strong>$0</strong> — investors take the entire stack below <strong>${fmtUsd(data.zeroValueCeiling)}</strong>.`;
  } else if (cur.haircutPct < -15) {
    els.inspVerdict.className = "verdict-banner";
    els.inspVerdict.innerHTML = `At a <strong>${fmtUsd(state.exitValuation)}</strong> exit, your <strong>${state.equityPct}%</strong> pays <strong>${fmtUsd(cur.netEmployeePayout)}</strong> instead of <strong>${fmtUsd(cur.headlineValue)}</strong> (<strong>${cur.haircutPct.toFixed(0)}% haircut</strong>).`;
  } else {
    els.inspVerdict.className = "verdict-banner good";
    els.inspVerdict.innerHTML = `Above the preference stack — at <strong>${fmtUsd(state.exitValuation)}</strong>, your <strong>${state.equityPct}%</strong> pays <strong>${fmtUsd(cur.netEmployeePayout)}</strong>.`;
  }

  renderSvg(data);
}

function renderSvg(data) {
  const W = 600, H = 210, padL = 54, padR = 14, padT = 14, padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxExit = data.maxChartExit || 1;
  const maxY = Math.max(1, ...data.curve.map((p) => Math.max(p.headline, p.actual)));

  const x = (ex) => padL + (ex / maxExit) * plotW;
  const y = (val) => padT + plotH - (val / maxY) * plotH;

  const hPath = data.curve.map((p, i) => `${i ? "L" : "M"}${x(p.exit).toFixed(1)},${y(p.headline).toFixed(1)}`).join(" ");
  const aPath = data.curve.map((p, i) => `${i ? "L" : "M"}${x(p.exit).toFixed(1)},${y(p.actual).toFixed(1)}`).join(" ");
  const floorX = x(Math.min(data.zeroValueCeiling, maxExit));
  const curX = x(Math.min(state.exitValuation, maxExit));
  const curY = y(data.current.netEmployeePayout);

  const yTicks = [0, 0.5, 1]
    .map((t) => {
      const yy = y(maxY * t);
      return `<line x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}" stroke="rgba(0,0,0,0.06)" />
        <text x="${padL - 6}" y="${yy + 3}" text-anchor="end" fill="#737373" font-size="10" font-family="Geist Mono, monospace">${fmtUsd(maxY * t)}</text>`;
    })
    .join("");

  const xTicks = [0, 0.5, 1]
    .map((t) => `<text x="${x(maxExit * t)}" y="${H - 8}" text-anchor="middle" fill="#737373" font-size="10" font-family="Geist Mono, monospace">${fmtUsd(maxExit * t)}</text>`)
    .join("");

  els.waterfallSvg.innerHTML = `
    ${yTicks}${xTicks}
    <rect x="${padL}" y="${padT}" width="${Math.max(0, floorX - padL)}" height="${plotH}" fill="rgba(225,29,72,0.06)" />
    <line x1="${floorX}" y1="${padT}" x2="${floorX}" y2="${padT + plotH}" stroke="#e11d48" stroke-width="1.5" stroke-dasharray="4 4" />
    <path d="${hPath}" fill="none" stroke="#a3a3a3" stroke-width="1.5" stroke-dasharray="5 5" />
    <path d="${aPath}" fill="none" stroke="#0a0a0a" stroke-width="2.5" />
    <circle cx="${curX}" cy="${curY}" r="5" fill="${data.current.netEmployeePayout <= 0 ? "#e11d48" : "#0a0a0a"}" stroke="#fff" stroke-width="2" />
  `;
}

// Events
els.modeTabs.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    els.modeTabs.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    state.mode = tab.dataset.mode;
    moveIndicator();
    renderSummary();
    renderTierAndHubFilters();
    renderLeaderboard();
  });
});

els.sortSelect.addEventListener("change", (e) => {
  state.sort = e.target.value;
  renderLeaderboard();
});

els.searchInput.addEventListener("input", (e) => {
  state.search = e.target.value;
  renderLeaderboard();
});

els.exitSlider.addEventListener("input", (e) => {
  state.exitValuation = Number(e.target.value);
  updateInspector();
});

els.equityInput.addEventListener("input", (e) => {
  state.equityPct = Math.max(0.001, Number(e.target.value) || 0.2);
  updateInspector();
});

els.multSelect.addEventListener("change", (e) => {
  state.multiple = Number(e.target.value) || 1;
  updateInspector();
});

els.partToggle.addEventListener("change", (e) => {
  state.participating = e.target.checked;
  updateInspector();
});

els.closeInspBtn.addEventListener("click", closeInspector);
els.inspectorDrawer.addEventListener("click", (e) => {
  if (e.target === els.inspectorDrawer) closeInspector();
});

// Charter Drawer
function openCharter() {
  els.charterDrawer.classList.add("open");
  els.charterDrawer.setAttribute("aria-hidden", "false");
}
function closeCharter() {
  els.charterDrawer.classList.remove("open");
  els.charterDrawer.setAttribute("aria-hidden", "true");
}

els.openCharterBtn.addEventListener("click", openCharter);
els.openCharterFromInsp.addEventListener("click", () => {
  closeInspector();
  openCharter();
});
els.closeCharterBtn.addEventListener("click", closeCharter);
els.charterDrawer.addEventListener("click", (e) => {
  if (e.target === els.charterDrawer) closeCharter();
});

els.loadSampleCharterBtn.addEventListener("click", () => {
  if (state.presets[0]) {
    els.charterTextarea.value = state.presets[0].sampleCharter;
    els.parseCharterBtn.click();
  }
});

els.parseCharterBtn.addEventListener("click", async () => {
  const res = await fetch("/api/parse-charter", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: els.charterTextarea.value })
  });
  const data = await res.json();
  if (!data.flags.length) {
    els.charterOutput.innerHTML = `<div class="flag-box clean"><strong>${esc(data.verdict)} (${esc(data.jurisdiction)})</strong><p>No participating preferred, >1x multiples, or cumulative dividends detected.</p></div>`;
    return;
  }
  els.charterOutput.innerHTML = data.flags
    .map((f) => `<div class="flag-box"><strong>${esc(f.title)}</strong><p>${esc(f.detail)}</p></div>`)
    .join("");
});

document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    els.searchInput.focus();
  }
  if (e.key === "Escape") {
    closeInspector();
    closeCharter();
  }
});

init();

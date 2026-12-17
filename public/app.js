const TIER_ORDER = ["SSS", "S", "A", "B", "C", "D", "F"];
const STATE_FILTERS = ["All US", "CA", "NY", "TX", "MA", "WA", "No Revenues"];

const FLAG_META = [
  { code: "INSIDER_CASHOUT", label: "Insider cash-out" },
  { code: "BROKER_FEES", label: "Broker fees" },
  { code: "STALLED_ROUND", label: "Stalled raise" },
  { code: "REBRAND", label: "Rebranded" },
  { code: "LATE_FILING", label: "Late SEC (>30d)" },
  { code: "INVESTOR_BOARD", label: "Investor board" }
];

const state = {
  companies: [],
  analytics: null,
  vcDatabase: null,
  graphInsights: null,
  presets: [],
  mode: "1x",
  sort: "sss-f",
  tierFilter: "ALL",
  hubFilter: "All US",
  vcFilter: "ALL",
  flagFilter: "ALL",
  search: "",
  visibleLimit: 60,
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
  stateSelect: document.getElementById("stateSelect"),
  vcSelect: document.getElementById("vcSelect"),
  flagSelect: document.getElementById("flagSelect"),
  clearFiltersBtn: document.getElementById("clearFiltersBtn"),
  lbFooter: document.getElementById("lbFooter"),
  lbCountText: document.getElementById("lbCountText"),
  loadMoreBtn: document.getElementById("loadMoreBtn"),
  edgarFallback: document.getElementById("edgarFallback"),
  kpiNoRev: document.getElementById("kpiNoRev"),
  swarmSvg: document.getElementById("swarmSvg"),
  swarmReadout: document.getElementById("swarmReadout"),
  vizTooltip: document.getElementById("vizTooltip"),
  quarterSvg: document.getElementById("quarterSvg"),
  quarterReadout: document.getElementById("quarterReadout"),
  stateBars: document.getElementById("stateBars"),
  tierDonutSvg: document.getElementById("tierDonutSvg"),
  tierDonutLegend: document.getElementById("tierDonutLegend"),
  tierDonutTag: document.getElementById("tierDonutTag"),
  sectorDonutSvg: document.getElementById("sectorDonutSvg"),
  sectorDonutLegend: document.getElementById("sectorDonutLegend"),
  revDonutSvg: document.getElementById("revDonutSvg"),
  revDonutLegend: document.getElementById("revDonutLegend"),
  fillHistSvg: document.getElementById("fillHistSvg"),
  fillReadout: document.getElementById("fillReadout"),
  corrList: document.getElementById("corrList"),
  inspFacts: document.getElementById("inspFacts"),
  inspFlagsWrap: document.getElementById("inspFlagsWrap"),
  inspFlagsList: document.getElementById("inspFlagsList"),
  inspVcWrap: document.getElementById("inspVcWrap"),
  inspVcList: document.getElementById("inspVcList"),
  inspPeopleWrap: document.getElementById("inspPeopleWrap"),
  inspPeopleList: document.getElementById("inspPeopleList"),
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
  state.analytics = lb.analytics || null;
  state.vcDatabase = lb.vcDatabase || null;
  state.graphInsights = lb.graphInsights || null;
  state.presets = pr.presets || [];
  renderSummary();
  renderMacroCharts();
  renderGraphInsights();
  renderTierAndHubFilters();
  renderLeaderboard();
}

function renderDonut(svgEl, legendEl, slices, centerTop, centerBottom) {
  const total = Math.max(1, slices.reduce((s, x) => s + x.value, 0));
  const r = 52;
  const cx = 75, cy = 75;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const arcs = slices
    .filter((s) => s.value > 0)
    .map((s) => {
      const len = (s.value / total) * circ;
      const arc = `<circle class="donut-arc" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${s.color}" stroke-width="20" stroke-dasharray="${Math.max(0, len - 1.2).toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"><title>${esc(s.label)}: ${s.display || s.value} (${Math.round((s.value / total) * 100)}%)</title></circle>`;
      offset += len;
      return arc;
    })
    .join("");

  svgEl.innerHTML = `
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#f0f0f0" stroke-width="20" />
    ${arcs}
    <text x="${cx}" y="${cy - 2}" text-anchor="middle" fill="#0a0a0a" font-size="16" font-weight="600" font-family="Geist Mono, monospace">${esc(centerTop)}</text>
    <text x="${cx}" y="${cy + 13}" text-anchor="middle" fill="#737373" font-size="9" font-family="Geist, sans-serif">${esc(centerBottom)}</text>
  `;

  legendEl.innerHTML = slices
    .slice(0, 5)
    .map((s) => {
      const pct = Math.round((s.value / total) * 100);
      return `
        <div class="dleg-row">
          <span class="dleg-left"><i class="dleg-dot" style="background:${s.color}"></i><span class="dleg-lbl">${esc(s.label)}</span></span>
          <span class="dleg-pct">${pct}%</span>
        </div>`;
    })
    .join("");
}

function renderGraphInsights() {
  const mult = state.mode === "2x" ? 2 : 1;

  // 1. Donut: Cap Table Tier Mix (updates live on 1x <-> 2x!)
  const tGroups = { Clean: 0, Mid: 0, Heavy: 0, Wall: 0 };
  for (const c of state.companies) {
    const code = getTier(c.totalSecDisclosed * mult).code;
    if (code === "SSS" || code === "S") tGroups.Clean++;
    else if (code === "A" || code === "B") tGroups.Mid++;
    else if (code === "C") tGroups.Heavy++;
    else tGroups.Wall++;
  }
  const cleanPct = Math.round((tGroups.Clean / Math.max(1, state.companies.length)) * 100);
  els.tierDonutTag.textContent = `${state.mode} floor`;
  renderDonut(
    els.tierDonutSvg,
    els.tierDonutLegend,
    [
      { label: "SSS / S (Clean)", value: tGroups.Clean, color: "#16a34a" },
      { label: "A / B (Mid)", value: tGroups.Mid, color: "#525252" },
      { label: "C (Heavy)", value: tGroups.Heavy, color: "#eab308" },
      { label: "D / F (Wall)", value: tGroups.Wall, color: "#e11d48" }
    ],
    `${cleanPct}%`,
    "clean stack"
  );

  // 2. Donut: Capital by Sector
  const secMap = new Map();
  for (const c of state.companies) {
    const ind = (c.industry || "Other Technology").replace(/^Other\s+/i, "");
    secMap.set(ind, (secMap.get(ind) || 0) + c.totalSecDisclosed);
  }
  const secColors = ["#0a0a0a", "#e11d48", "#2563eb", "#16a34a", "#eab308"];
  const secSlices = [...secMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, value], i) => ({ label, value, display: fmtUsd(value), color: secColors[i % secColors.length] }));
  renderDonut(els.sectorDonutSvg, els.sectorDonutLegend, secSlices, fmtUsd(secSlices[0]?.value || 0), secSlices[0]?.label || "Tech");

  // 3. Donut: Revenue Transparency (SEC Item 5)
  let decline = 0, noRev = 0, under5m = 0, over5m = 0;
  for (const c of state.companies) {
    const r = (c.revenueRange || "").toLowerCase();
    if (r.includes("no revenues")) noRev++;
    else if (r.includes("decline") || !r) decline++;
    else if (r.includes("1,000,000") || r.includes("5,000,000")) under5m++;
    else over5m++;
  }
  const hiddenPct = Math.round((decline / Math.max(1, state.companies.length)) * 100);
  renderDonut(
    els.revDonutSvg,
    els.revDonutLegend,
    [
      { label: "Decline to disclose", value: decline, color: "#0a0a0a" },
      { label: "No revenues ($0)", value: noRev, color: "#e11d48" },
      { label: "$1 – $5M rev", value: under5m, color: "#eab308" },
      { label: "$5M+ rev", value: over5m, color: "#16a34a" }
    ],
    `${hiddenPct}%`,
    "hide revenue"
  );

  // 4. Fill-Rate Distribution Histogram (Implied Fundraising Difficulty)
  const bins = [
    { label: "<25%", min: 0, max: 24, count: 0, color: "#e11d48" },
    { label: "25–50%", min: 25, max: 49, count: 0, color: "#fb7185" },
    { label: "50–75%", min: 50, max: 74, count: 0, color: "#eab308" },
    { label: "75–99%", min: 75, max: 99, count: 0, color: "#525252" },
    { label: "100% Full", min: 100, max: 100, count: 0, color: "#16a34a" }
  ];
  let filledSamples = 0;
  for (const c of state.companies) {
    if (c.fillPct === null || c.fillPct === undefined) continue;
    filledSamples++;
    const b = bins.find((x) => c.fillPct >= x.min && c.fillPct <= x.max);
    if (b) b.count++;
  }
  const maxBin = Math.max(1, ...bins.map((b) => b.count));
  const W = 500, H = 155, padL = 14, padR = 14, padT = 22, padB = 26;
  const bw = (W - padL - padR) / bins.length;
  els.fillHistSvg.innerHTML = bins
    .map((b, i) => {
      const h = Math.max(4, (b.count / maxBin) * (H - padT - padB));
      const x = padL + i * bw + 10;
      const y = H - padB - h;
      const pct = filledSamples ? Math.round((b.count / filledSamples) * 100) : 0;
      return `
        <g>
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw - 20).toFixed(1)}" height="${h.toFixed(1)}" rx="5" fill="${b.color}" opacity="0.9" />
          <text x="${(x + (bw - 20) / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" fill="#0a0a0a" font-size="10.5" font-weight="600" font-family="Geist Mono, monospace">${b.count} (${pct}%)</text>
          <text x="${(x + (bw - 20) / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#737373" font-size="10" font-family="Geist Mono, monospace">${b.label}</text>
        </g>`;
    })
    .join("");
  const strugglingPct = filledSamples ? Math.round(((bins[0].count + bins[1].count) / filledSamples) * 100) : 0;
  els.fillReadout.textContent = `${strugglingPct}% under half-filled`;

  // 5. Early vs Late Forensic Lift
  const g = state.graphInsights;
  if (!g) return;
  const labels = {
    INSIDER_CASHOUT: "Insider cash-out",
    BROKER_FEES: "Broker fees",
    STALLED_ROUND: "Stalled raise",
    REBRAND: "Rebranded",
    LATE_FILING: "Late SEC",
    INVESTOR_BOARD: "Investor board"
  };
  els.corrList.innerHTML = (g.correlations || [])
    .map(
      (c) => `
      <div class="corr-row">
        <span>${labels[c.code] || c.code}</span>
        <div class="corr-bars">
          <div class="cb-e" style="width:${Math.min(100, c.earlyPct)}%" title="Early <=$100M: ${c.earlyPct}%"></div>
          <div class="cb-l" style="width:${Math.min(100, c.latePct)}%" title="Late >$250M: ${c.latePct}%"></div>
        </div>
        <span class="corr-val">${c.earlyPct}%→<strong style="color:#e11d48">${c.latePct}%</strong></span>
      </div>`
    )
    .join("");
}

function renderMacroCharts() {
  if (!state.analytics) return;
  renderSwarmPlot();
  renderQuarterAreaChart();
  renderStateBars();
}

const TIER_COLORS = {
  SSS: "#16a34a",
  S: "#22c55e",
  A: "#737373",
  B: "#525252",
  C: "#ca8a04",
  D: "#fb7185",
  F: "#e11d48"
};

function renderSwarmPlot() {
  const W = 980, H = 220, padL = 22, padR = 22, padT = 26, padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const mult = state.mode === "2x" ? 2 : 1;

  const minLog = Math.log10(2_500_000);
  const maxLog = Math.log10(12_000_000_000);
  const xScale = (usd) => {
    const lv = Math.log10(Math.max(2_500_000, Math.min(12_000_000_000, usd)));
    return padL + ((lv - minLog) / (maxLog - minLog)) * plotW;
  };

  // Tier boundary vertical guides
  const cuts = [
    { val: 15e6, label: "$15M · SSS|S" },
    { val: 40e6, label: "$40M · S|A" },
    { val: 100e6, label: "$100M · A|B" },
    { val: 250e6, label: "$250M · B|C" },
    { val: 500e6, label: "$500M · C|D" },
    { val: 1e9, label: "$1B · D|F" }
  ];

  const guides = cuts
    .map((c) => {
      const gx = xScale(c.val).toFixed(1);
      return `
        <line x1="${gx}" y1="${padT - 8}" x2="${gx}" y2="${padT + plotH}" stroke="rgba(10,10,10,0.08)" stroke-dasharray="3 3" />
        <text x="${gx}" y="${H - 10}" text-anchor="middle" fill="#737373" font-size="9.5" font-family="Geist Mono, monospace">${c.label.split(" · ")[0]}</text>
        <text x="${gx}" y="13" text-anchor="middle" fill="#a3a3a3" font-size="8.5" font-family="Geist Mono, monospace">${c.label.split(" · ")[1]}</text>`;
    })
    .join("");

  // Sample up to 900 dots across all tiers for silky 60fps SVG hover even with 5,000+ startups in browser memory
  const step = Math.max(1, Math.floor(state.companies.length / 900));
  const plotted = [];
  for (let i = 0; i < state.companies.length; i += step) {
    plotted.push({ c: state.companies[i], idx: i });
  }

  // Deterministic vertical beeswarm distribution per startup
  const dots = plotted
    .map(({ c, idx }) => {
      const floor = c.totalSecDisclosed * mult;
      const tier = getTier(floor);
      const cx = xScale(floor);
      // Hash CIK for smooth repeatable vertical spread around center band
      const hash = ((Number(c.cik) * 2654435761) >>> 0) / 4294967295;
      const bandOffset = (hash - 0.5) * (plotH - 22);
      const cy = padT + plotH / 2 + bandOffset;
      const hasForensic = (c.forensicFlags || []).some((f) => ["INSIDER_CASHOUT", "BROKER_FEES", "STALLED_ROUND"].includes(f.code));
      const r = floor >= 1e9 ? 5.2 : floor >= 250e6 ? 4.2 : 3.3;
      const dimmed =
        (state.tierFilter !== "ALL" && tier.code !== state.tierFilter) ||
        (state.hubFilter !== "All US" && state.hubFilter !== "No Revenues" && c.state !== state.hubFilter) ||
        (state.hubFilter === "No Revenues" && !/no revenues/i.test(c.revenueRange || ""));

      return `<circle class="swarm-dot" data-idx="${idx}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${TIER_COLORS[tier.code]}" fill-opacity="${dimmed ? 0.1 : 0.78}" stroke="${hasForensic && !dimmed ? "#e11d48" : "none"}" stroke-width="${hasForensic ? 1.2 : 0}" />`;
    })
    .join("");

  els.swarmSvg.innerHTML = `
    <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="rgba(10,10,10,0.12)" />
    ${guides}
    ${dots}
  `;

  els.swarmReadout.textContent = `${state.companies.length} startups · ${state.mode} floor`;

  els.swarmSvg.querySelectorAll(".swarm-dot").forEach((dot) => {
    dot.addEventListener("mouseenter", (e) => {
      const c = state.companies[Number(dot.dataset.idx)];
      const floor = c.totalSecDisclosed * mult;
      const tier = getTier(floor);
      const rect = els.swarmSvg.getBoundingClientRect();
      const xPx = ((Number(dot.getAttribute("cx")) / W) * rect.width);
      const yPx = ((Number(dot.getAttribute("cy")) / H) * rect.height);
      els.vizTooltip.style.left = `${Math.max(110, Math.min(rect.width - 110, xPx))}px`;
      els.vizTooltip.style.top = `${Math.max(36, yPx)}px`;
      els.vizTooltip.innerHTML = `
        <strong>${esc(c.label)} · ${tier.code}</strong>
        <span>${fmtUsd(floor)} floor · ${esc(c.location || c.state)}${c.matchedVcs?.[0] ? ` · ${esc(c.matchedVcs[0].firm)}` : ""}</span>
      `;
      els.vizTooltip.classList.remove("hidden");
    });
    dot.addEventListener("mouseleave", () => els.vizTooltip.classList.add("hidden"));
    dot.addEventListener("click", () => openInspector(state.companies[Number(dot.dataset.idx)]));
  });
}

function renderQuarterAreaChart() {
  const qs = state.analytics.quarters || [];
  if (!qs.length) return;
  const W = 500, H = 175, padL = 44, padR = 14, padT = 18, padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxUsd = Math.max(1, ...qs.map((q) => q.totalUsd)) * 1.12;

  const pts = qs.map((q, i) => ({
    q,
    x: padL + (qs.length === 1 ? plotW / 2 : (i / (qs.length - 1)) * plotW),
    y: padT + plotH - (q.totalUsd / maxUsd) * plotH
  }));

  // Smooth Catmull-Rom / cubic curve
  let lineD = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const midX = ((p0.x + p1.x) / 2).toFixed(1);
    lineD += ` C${midX},${p0.y.toFixed(1)} ${midX},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
  }
  const areaD = `${lineD} L${pts[pts.length - 1].x.toFixed(1)},${padT + plotH} L${pts[0].x.toFixed(1)},${padT + plotH} Z`;

  const yGrid = [0, 0.5, 1]
    .map((t) => {
      const yy = padT + plotH - t * plotH;
      return `
        <line x1="${padL}" y1="${yy.toFixed(1)}" x2="${W - padR}" y2="${yy.toFixed(1)}" stroke="rgba(10,10,10,0.06)" />
        <text x="${padL - 7}" y="${(yy + 3).toFixed(1)}" text-anchor="end" fill="#737373" font-size="9.5" font-family="Geist Mono, monospace">${fmtUsd(maxUsd * t)}</text>`;
    })
    .join("");

  const xLabels = pts
    .filter((_, i) => i % 2 === 0 || i === pts.length - 1)
    .map((p) => `<text x="${p.x.toFixed(1)}" y="${H - 7}" text-anchor="middle" fill="#737373" font-size="9.5" font-family="Geist Mono, monospace">${p.q.quarter.replace("20", "'")}</text>`)
    .join("");

  const nodes = pts
    .map((p, i) => `<circle class="q-node" data-i="${i}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${i === pts.length - 1 ? 4 : 2.8}" fill="${i === pts.length - 1 ? "#e11d48" : "#0a0a0a"}" stroke="#fff" stroke-width="1.5" />`)
    .join("");

  els.quarterSvg.innerHTML = `
    <defs>
      <linearGradient id="qGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0a0a0a" stop-opacity="0.14" />
        <stop offset="100%" stop-color="#0a0a0a" stop-opacity="0.0" />
      </linearGradient>
    </defs>
    ${yGrid}
    ${xLabels}
    <path d="${areaD}" fill="url(#qGrad)" />
    <path d="${lineD}" fill="none" stroke="#0a0a0a" stroke-width="2.2" />
    <line id="qCrosshair" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="#e11d48" stroke-width="1" stroke-dasharray="3 3" opacity="0" />
    ${nodes}
  `;

  const latest = pts[pts.length - 1].q;
  els.quarterReadout.textContent = `${latest.quarter} · ${fmtUsd(latest.totalUsd)} (${latest.deals} deals)`;

  els.quarterSvg.onmousemove = (e) => {
    const rect = els.quarterSvg.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    let best = pts[0];
    let bestDist = Infinity;
    for (const p of pts) {
      const d = Math.abs(p.x - mx);
      if (d < bestDist) { bestDist = d; best = p; }
    }
    const ch = document.getElementById("qCrosshair");
    if (ch) {
      ch.setAttribute("x1", best.x.toFixed(1));
      ch.setAttribute("x2", best.x.toFixed(1));
      ch.setAttribute("opacity", "1");
    }
    els.quarterReadout.textContent = `${best.q.quarter} · ${fmtUsd(best.q.totalUsd)} (${best.q.deals} deals)`;
  };
  els.quarterSvg.onmouseleave = () => {
    const ch = document.getElementById("qCrosshair");
    if (ch) ch.setAttribute("opacity", "0");
    els.quarterReadout.textContent = `${latest.quarter} · ${fmtUsd(latest.totalUsd)} (${latest.deals} deals)`;
  };
}

function renderStateBars() {
  const states = (state.analytics.topStates || []).slice(0, 6);
  const totalUs = Math.max(1, state.analytics.totalUsCapital || 1);
  const maxSt = Math.max(1, ...states.map((s) => s.totalUsd));
  els.stateBars.innerHTML = states
    .map((s) => {
      const pct = ((s.totalUsd / maxSt) * 100).toFixed(1);
      const share = ((s.totalUsd / totalUs) * 100).toFixed(0);
      const active = state.hubFilter === s.state;
      return `
        <div class="sbar-row ${active ? "active" : ""}" data-st="${esc(s.state)}" title="${s.state}: ${fmtUsd(s.totalUsd)} across ${s.deals} rounds">
          <span class="mono" style="font-weight:600">${esc(s.state)}</span>
          <div class="sbar-track"><div class="sbar-fill" style="width:${pct}%"></div></div>
          <span class="sbar-val">${fmtUsd(s.totalUsd)}</span>
          <span class="sbar-pct">${share}%</span>
        </div>`;
    })
    .join("");

  els.stateBars.querySelectorAll(".sbar-row").forEach((row) => {
    row.addEventListener("click", () => {
      const st = row.dataset.st;
      state.hubFilter = state.hubFilter === st ? "All US" : st;
      renderMacroCharts();
      renderTierAndHubFilters();
      renderLeaderboard();
    });
  });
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
      state.visibleLimit = 60;
      renderMacroCharts();
      renderTierAndHubFilters();
      renderLeaderboard();
    });
  });

  // Populate clean dropdowns (replaces pill soup)
  if (els.stateSelect) {
    els.stateSelect.innerHTML = STATE_FILTERS.map(
      (h) => `<option value="${esc(h)}" ${state.hubFilter === h ? "selected" : ""}>${h === "All US" ? "State: All US" : h === "No Revenues" ? "Filter: $0 Revenue" : `State: ${h}`}</option>`
    ).join("");
  }

  const topVcs = (state.vcDatabase?.topVcs || []).filter((v) => v.matchedStartups > 0).slice(0, 120);
  if (els.vcSelect) {
    els.vcSelect.innerHTML =
      `<option value="ALL" ${state.vcFilter === "ALL" ? "selected" : ""}>VC: All</option>` +
      `<option value="ANY_VC" ${state.vcFilter === "ANY_VC" ? "selected" : ""}>VC: Any matched (${state.vcDatabase?.matchedStartupsCount || 0})</option>` +
      topVcs.map((v) => `<option value="${esc(v.name)}" ${state.vcFilter === v.name ? "selected" : ""}>${esc(v.name)} (${v.matchedStartups})</option>`).join("");
  }

  const flagSummary = state.analytics?.flagSummary || {};
  if (els.flagSelect) {
    els.flagSelect.innerHTML =
      `<option value="ALL" ${state.flagFilter === "ALL" ? "selected" : ""}>Signal: All</option>` +
      FLAG_META.map((fm) => `<option value="${fm.code}" ${state.flagFilter === fm.code ? "selected" : ""}>${fm.label} (${flagSummary[fm.code] || 0})</option>`).join("");
  }

  const hasFilter =
    state.tierFilter !== "ALL" ||
    state.hubFilter !== "All US" ||
    state.vcFilter !== "ALL" ||
    state.flagFilter !== "ALL" ||
    state.search.trim().length > 0;
  els.clearFiltersBtn?.classList.toggle("hidden", !hasFilter);
}

function renderSummary() {
  const mult = state.mode === "2x" ? 2 : 1;
  const total = state.analytics ? state.analytics.totalUsCapital * mult : state.companies.reduce((s, c) => s + c.totalSecDisclosed * mult, 0);
  const mid = state.companies[Math.floor(state.companies.length / 2)]?.totalSecDisclosed || 0;

  els.kpiCount.textContent = (state.analytics?.totalUsStartups || state.companies.length).toLocaleString();
  els.kpiTotalStack.textContent = fmtUsd(total);
  els.kpiStackLabel.textContent = `Total US startup capital (${state.mode})`;
  els.kpiMedian.textContent = fmtUsd(mid * mult);
  els.kpiNoRev.textContent = String(state.analytics?.noRevenueMegaCount ?? 0);
  els.colFloorLabel.textContent = `Worth $0 below (${state.mode})`;
}

function renderLeaderboard() {
  const q = state.search.trim().toLowerCase();
  const mult = state.mode === "2x" ? 2 : 1;

  const matched = state.companies
    .map((c, idx) => ({ c, idx, floor: c.totalSecDisclosed * mult, tier: getTier(c.totalSecDisclosed * mult) }))
    .filter(({ c, tier }) => {
      if (state.tierFilter !== "ALL" && tier.code !== state.tierFilter) return false;
      if (state.hubFilter === "No Revenues") {
        if (!/no revenues/i.test(c.revenueRange || "")) return false;
      } else if (state.hubFilter !== "All US") {
        if ((c.state || "").toUpperCase() !== state.hubFilter) return false;
      }
      if (state.vcFilter === "ANY_VC") {
        if (!c.matchedVcs || c.matchedVcs.length === 0) return false;
      } else if (state.vcFilter !== "ALL") {
        if (!(c.matchedVcs || []).some((v) => v.firm === state.vcFilter)) return false;
      }
      if (state.flagFilter !== "ALL") {
        if (!(c.forensicFlags || []).some((f) => f.code === state.flagFilter)) return false;
      }
      if (q) {
        const peopleStr = (c.people || []).map((p) => p.name).join(" ");
        const vcStr = (c.matchedVcs || []).map((v) => v.firm).join(" ");
        return `${c.label} ${c.entityName} ${c.location} ${c.industry || ""} ${peopleStr} ${vcStr}`.toLowerCase().includes(q);
      }
      return true;
    });

  if (state.sort === "sss-f") {
    matched.sort((a, b) =>
      TIER_ORDER.indexOf(a.tier.code) - TIER_ORDER.indexOf(b.tier.code) ||
      ((b.c.matchedVcs?.length || 0) > 0 ? 1 : 0) - ((a.c.matchedVcs?.length || 0) > 0 ? 1 : 0) ||
      b.floor - a.floor
    );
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

  const shown = matched.slice(0, state.visibleLimit);
  els.leaderboardList.innerHTML = shown
    .map(({ c, idx, floor, tier }, displayIdx) => {
      const noRev = /no revenues/i.test(c.revenueRange || "") && c.totalSecDisclosed >= 20_000_000;
      const topVc = c.matchedVcs && c.matchedVcs[0] ? c.matchedVcs[0].firm : null;
      const topFlag = (c.forensicFlags || []).find((f) => ["INSIDER_CASHOUT", "BROKER_FEES", "STALLED_ROUND"].includes(f.code));
      const secondaryBadge = c.yc?.batch
        ? `<span class="tag-yc">YC ${esc(c.yc.batch)}</span>`
        : noRev
        ? `<span class="tag-norev">$0 REV</span>`
        : topFlag
        ? `<span class="tag-forensic">${esc(topFlag.label)}</span>`
        : topVc
        ? `<span class="tag-vc">${esc(topVc)}</span>`
        : "";
      return `
        <div class="lb-row" data-idx="${idx}">
          <span class="lb-rank">#${displayIdx + 1}</span>
          <div>
            <div class="lb-name-wrap">
              <span class="tier ${tier.cls}" title="${tier.label}">${tier.code}</span>
              <span class="lb-name">${esc(c.label)}</span>
              ${secondaryBadge}
            </div>
            <div class="lb-sub">${esc(c.location || c.state || "US")} · ${esc(c.industry || "Technology")}${c.investors ? ` · ${c.investors} investors` : ""}${c.fillPct && c.fillPct < 100 ? ` · ${c.fillPct}% filled` : ""}</div>
          </div>
          <span class="lb-amt">${fmtUsd(c.totalSecDisclosed)}</span>
          <span class="lb-floor">${fmtUsd(floor)}</span>
          <span class="lb-inspect">Inspect →</span>
        </div>`;
    })
    .join("");

  if (els.lbFooter) {
    const hasMore = matched.length > shown.length;
    els.lbFooter.classList.toggle("hidden", matched.length === 0);
    els.lbCountText.textContent = `Showing ${shown.length} of ${matched.length} startups`;
    els.loadMoreBtn.classList.toggle("hidden", !hasMore);
  }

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

  // Company SEC Facts Grid (+ YC headcount & $/employee if enriched)
  const facts = [
    { k: "SEC Revenue Range", v: company.revenueRange || "Decline to Disclose" },
    { k: "Investors / Avg Check", v: company.investors ? `${company.investors} · ${company.avgCheck ? fmtUsd(company.avgCheck) : "—"}` : "Undisclosed" },
    { k: "Round Fill / Founded", v: `${company.fillPct ? `${company.fillPct}% filled` : "Closed"}${company.foundedYear ? ` · Est. ${company.foundedYear}` : ""}` }
  ];
  if (company.yc?.teamSize) {
    facts.push({ k: "YC Batch / Team", v: `YC ${company.yc.batch || "—"} · ${company.yc.teamSize} ppl` });
    if (company.yc.capitalPerEmployee) {
      facts.push({ k: "Raised / Employee", v: fmtUsd(company.yc.capitalPerEmployee) });
    }
    if (company.yc.website) {
      facts.push({ k: "Website", v: company.yc.website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "") });
    }
  }
  els.inspFacts.innerHTML = facts
    .map((f) => `<div class="fact-cell"><span class="fact-k">${esc(f.k)}</span><span class="fact-v">${esc(f.v)}</span></div>`)
    .join("");

  // Forensic SEC Signals + Signer + Clarification Notes
  const fItems = [...(company.forensicFlags || [])];
  if (company.signer?.title) {
    fItems.push({ label: `Signed by: ${company.signer.name || "Signer"} (${company.signer.title})`, detail: "Filing signatory from SEC SIGNATURES.tsv." });
  }
  for (const note of (company.notes || [])) {
    fItems.push({ label: "SEC Filing Note", detail: note });
  }
  if (fItems.length > 0) {
    els.inspFlagsWrap.classList.remove("hidden");
    els.inspFlagsList.innerHTML = fItems
      .map((f) => `<div class="fcard"><strong>${esc(f.label)}</strong><p>${esc(f.detail)}</p></div>`)
      .join("");
  } else {
    els.inspFlagsWrap.classList.add("hidden");
  }

  // Matched VC Firms via SEC Board-Partner Graph
  if (Array.isArray(company.matchedVcs) && company.matchedVcs.length > 0) {
    els.inspVcWrap.classList.remove("hidden");
    els.inspVcList.innerHTML = company.matchedVcs
      .map((v) => `<div class="pchip" style="background:#eff6ff;color:#1d4ed8"><strong>${esc(v.firm)}</strong><span>via ${esc(v.partner)}</span></div>`)
      .join("");
  } else {
    els.inspVcWrap.classList.add("hidden");
  }

  // Officers & Directors from RELATEDPERSONS.tsv
  if (Array.isArray(company.people) && company.people.length > 0) {
    els.inspPeopleWrap.classList.remove("hidden");
    els.inspPeopleList.innerHTML = company.people
      .map((p) => `<div class="pchip"><strong>${esc(p.name)}</strong><span>${esc(p.role)}</span></div>`)
      .join("");
  } else {
    els.inspPeopleWrap.classList.add("hidden");
  }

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
    renderMacroCharts();
    renderGraphInsights();
    renderTierAndHubFilters();
    renderLeaderboard();
  });
});

els.sortSelect.addEventListener("change", (e) => {
  state.sort = e.target.value;
  state.visibleLimit = 60;
  renderLeaderboard();
});

els.stateSelect?.addEventListener("change", (e) => {
  state.hubFilter = e.target.value;
  state.visibleLimit = 60;
  renderMacroCharts();
  renderTierAndHubFilters();
  renderLeaderboard();
});

els.vcSelect?.addEventListener("change", (e) => {
  state.vcFilter = e.target.value;
  state.visibleLimit = 60;
  renderTierAndHubFilters();
  renderLeaderboard();
});

els.flagSelect?.addEventListener("change", (e) => {
  state.flagFilter = e.target.value;
  state.visibleLimit = 60;
  renderTierAndHubFilters();
  renderLeaderboard();
});

els.clearFiltersBtn?.addEventListener("click", () => {
  state.tierFilter = "ALL";
  state.hubFilter = "All US";
  state.vcFilter = "ALL";
  state.flagFilter = "ALL";
  state.search = "";
  state.visibleLimit = 60;
  els.searchInput.value = "";
  renderMacroCharts();
  renderTierAndHubFilters();
  renderLeaderboard();
});

els.loadMoreBtn?.addEventListener("click", () => {
  state.visibleLimit += 60;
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

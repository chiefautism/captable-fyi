import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { searchEdgarFormD } from "./edgar.mjs";
import { PRESET_SCENARIOS, parseCharterText, computeWaterfallAnalysis } from "./charter.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "..", "public");
const LEADERBOARD_PATH = path.join(__dirname, "..", "data", "leaderboard.json");
const PORT = Number(process.env.PORT || 3848);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf-8"));
  } catch {
    return {};
  }
}

let cachedLbGzip = null;
let cachedLbRaw = null;
let cachedLbMtime = 0;

async function serveLeaderboard(req, res) {
  try {
    const stat = await fs.stat(LEADERBOARD_PATH);
    if (!cachedLbRaw || stat.mtimeMs !== cachedLbMtime) {
      cachedLbRaw = await fs.readFile(LEADERBOARD_PATH);
      cachedLbGzip = zlib.gzipSync(cachedLbRaw, { level: 6 });
      cachedLbMtime = stat.mtimeMs;
    }
    const acceptsGzip = /\bgzip\b/i.test(req.headers["accept-encoding"] || "");
    if (acceptsGzip) {
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Encoding": "gzip",
        "Cache-Control": "public, max-age=86400",
        Vary: "Accept-Encoding"
      });
      return res.end(cachedLbGzip);
    }
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=86400"
    });
    return res.end(cachedLbRaw);
  } catch {
    return sendJson(res, 200, { updatedAt: null, companies: [] });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && url.pathname === "/api/presets") {
    return sendJson(res, 200, { presets: PRESET_SCENARIOS });
  }

  if (req.method === "GET" && url.pathname === "/api/leaderboard") {
    return serveLeaderboard(req, res);
  }

  if (req.method === "GET" && url.pathname === "/api/edgar") {
    const q = url.searchParams.get("q") || "";
    const includeSpvs = url.searchParams.get("spvs") === "1";
    try {
      const result = await searchEdgarFormD(q, { includeSpvs });
      return sendJson(res, 200, result);
    } catch (err) {
      return sendJson(res, 502, { error: err.message || "SEC EDGAR request failed" });
    }
  }

  if (req.method === "POST" && url.pathname === "/api/parse-charter") {
    const body = await readBody(req);
    const parsed = parseCharterText(body.text || "");
    return sendJson(res, 200, parsed);
  }

  if (req.method === "POST" && url.pathname === "/api/waterfall") {
    const body = await readBody(req);
    const result = computeWaterfallAnalysis({
      tranches: Array.isArray(body.tranches) ? body.tranches : PRESET_SCENARIOS[0].tranches,
      exitValuation: Number(body.exitValuation ?? 350_000_000),
      employeeEquityPct: Number(body.employeeEquityPct ?? 0.2),
      strikeCost: Number(body.strikeCost ?? 0)
    });
    return sendJson(res, 200, result);
  }

  let filePath = url.pathname === "/" ? "/index.html" : url.pathname;
  filePath = path.normalize(filePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.join(PUBLIC_DIR, filePath);

  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  try {
    const data = await fs.readFile(fullPath);
    const ext = path.extname(fullPath);
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`CapTable.fyi listening on http://127.0.0.1:${PORT}`);
});

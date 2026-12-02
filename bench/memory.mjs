/**
 * Memory of the production server under one fixed mix of traffic, for a named variant.
 *   node bench/memory.mjs [--label name] [--node "<node flags>"] [--env KEY=VALUE]... [--seconds 40]
 * Reports RSS idle, at the peak, and after 15 quiet seconds, plus V8's own numbers.
 * Uses a local fake Supabase (bench/stub-supabase.mjs). Needs `npm run build` (with bench/env.mjs values: see bench/build.mjs).
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { start as startStub } from "./stub-supabase.mjs";
import { benchEnv } from "./env.mjs";

const root = path.resolve(import.meta.dirname, "..");
const dataDir = path.join(root, "bench", ".data");
fs.mkdirSync(dataDir, { recursive: true });
const args = process.argv.slice(2);
const all = (n) => args.flatMap((a, i) => (a === `--${n}` ? [args[i + 1]] : []));
const one = (n, d) => all(n)[0] ?? d;
const PORT = 4599, PROBE = 4598, BASE = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Admin session cookie as @supabase/ssr stores it (name from the host's first label); the stub accepts any user.
const session = { access_token: "a.b.c", refresh_token: "r", token_type: "bearer", expires_in: 86400, expires_at: Math.floor(Date.now() / 1000) + 86400, user: { id: "u1", aud: "authenticated", email: "bench@example.test" } };
const adminCookie = `sb-127-auth-token=base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;

// [url, who, weight]: a month of real use: mostly public pages in three languages, some lead posts, images, a little admin.
const MIX = [];
for (const [lang, w] of [["en", 10], ["te", 2], ["hi", 2]]) {
  MIX.push([`/${lang}`, null, w * 2], [`/${lang}/listings`, null, w], [`/${lang}/about`, null, 1], [`/${lang}/services`, null, 1], [`/${lang}/contact`, null, 1]);
}
for (const i of [0, 1, 2, 3, 4, 5, 6, 7]) MIX.push([`/en/listings/bench-listing-${i * 5}`, null, 4]);
MIX.push(["/en/listings?type=Villa&area=kondapur", null, 3], ["/en/listings?transaction=Rent", null, 2], ["/te/listings/bench-listing-3", null, 2]);
for (const a of ["kondapur", "gachibowli", "hitech-city", "kokapet"]) MIX.push([`/en/locations/${a}`, null, 2]);
MIX.push(["/en/blog", null, 3], ["/en/saved", null, 1], ["/sitemap.xml", null, 2], ["/robots.txt", null, 1]);
for (let i = 0; i < 6; i++) MIX.push([`/en/blog/bench-post-${i}`, null, 2]);
MIX.push(["/admin", "admin", 3], ["/admin/login", null, 1]);
MIX.push(["/api/lead", "lead", 2]);
MIX.push(["/media/hero-poster.jpg", null, 2], ["/media/og.jpg", null, 1]);
// Photos as a browser asks for them: several widths, AVIF preferred. Optimised copies on disk are cleared before the server starts.
const photos = fs.readdirSync(path.join(root, "public", "media", "photos")).filter((f) => f.endsWith(".jpg")).map((f) => `/media/photos/${f}`);
for (const p of photos) for (const w of [640, 828, 1080, 1920]) MIX.push([`/_next/image?url=${encodeURIComponent(p)}&w=${w}&q=75`, null, 1]);
fs.rmSync(path.join(root, ".next", "cache"), { recursive: true, force: true });
const bag = MIX.flatMap(([u, who, w]) => Array(w).fill([u, who]));

let leadN = 0;
const hit = async ([url, who]) => {
  const headers = {};
  let init = { headers };
  if (who === "admin") headers.cookie = adminCookie;
  if (who === "lead") {
    headers["content-type"] = "application/json";
    headers["x-forwarded-for"] = `10.0.${(leadN >> 8) & 255}.${leadN++ & 255}`; // beat the 5-per-10-minutes limiter, as many visitors would
    init = { method: "POST", headers, body: JSON.stringify({ name: "Bench Lead", phone: "9876543210", requirement: "buy", message: "hello", lang: "en" }) };
  }
  const r = await fetch(BASE + url, { ...init, redirect: "manual" });
  await r.arrayBuffer();
  return r.status;
};
const probe = async (gc = false) => (await fetch(`http://127.0.0.1:${PROBE}${gc ? "/gc" : ""}`)).json();

const nodeFlags = one("node", "").split(" ").filter(Boolean);
const env = Object.fromEntries(all("env").map((kv) => [kv.slice(0, kv.indexOf("=")), kv.slice(kv.indexOf("=") + 1)]));
const seconds = Number(one("seconds", 40));
const label = one("label", "run");
const stub = await startStub();
const server = spawn(process.execPath, [...nodeFlags, "--import", "./bench/probe.mjs", "node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
  cwd: root,
  env: { ...process.env, ...benchEnv, NODE_ENV: "production", BENCH_PROBE_PORT: String(PROBE), ...env },
  stdio: ["ignore", "ignore", "pipe"],
});
let errors = "";
server.stderr.on("data", (d) => (errors += d));
try {
  for (let i = 0; ; i++) {
    try { if ((await fetch(`${BASE}/robots.txt`)).ok) break; } catch {}
    await sleep(100);
    if (i > 600) throw new Error("did not start");
  }
  await sleep(2000);
  const idle = await probe();
  let n = 0, peak = idle.rssMb, failed = 0;
  const statuses = {};
  const end = performance.now() + seconds * 1000;
  const watcher = setInterval(async () => { try { peak = Math.max(peak, (await probe()).rssMb); } catch {} }, 250);
  const t0 = performance.now();
  await Promise.all(Array.from({ length: 4 }, async (_, w) => {
    for (let k = w; performance.now() < end; k += 4) {
      const item = bag[(k * 7919) % bag.length];
      const status = await hit(item);
      if (status >= 400 || status === 0) { failed++; statuses[`${status} ${item[0].slice(0, 40)}`] = (statuses[`${status} ${item[0].slice(0, 40)}`] ?? 0) + 1; }
      n++;
    }
  }));
  clearInterval(watcher);
  const rate = n / ((performance.now() - t0) / 1000);
  await sleep(15_000);
  const quiet = await probe();
  const collected = nodeFlags.includes("--expose-gc") ? await probe(true) : quiet;
  const f = (x) => String(Math.round(x)).padStart(4);
  console.log(`${label.padEnd(34)} idle ${f(idle.rssMb)} | peak ${f(peak)} | after 15 s ${f(quiet.rssMb)} MB RSS | heap ${f(quiet.heapUsedMb)} (live ${f(collected.heapUsedMb)}) ext ${f(quiet.externalMb)} | ${n} requests, ${rate.toFixed(1)}/s, ${failed} errors`);
  if (failed) console.log("  failures:", JSON.stringify(statuses));
  fs.appendFileSync(path.join(dataDir, "memory-results.jsonl"), `${JSON.stringify({ label, idle: idle.rssMb, peak, quiet: quiet.rssMb, heap: quiet.heapUsedMb, live: collected.heapUsedMb, external: quiet.externalMb, n, rate, failed, flags: nodeFlags, env })}\n`);
} finally {
  server.kill();
  stub.close();
  if (errors.trim()) console.log(`stderr: ${errors.trim().slice(0, 600)}`);
}

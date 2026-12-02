export async function register() {
  // Server only (not the edge runtime). `sharp` resizes /_next/image photos; its default settings keep decoded pixels
  // cached and run one worker per CPU core, which inflates the process after image work. Trade a little speed for memory.
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.SHARP_TUNE !== "0") {
    try {
      const sharp = (await import("sharp")).default;
      sharp.cache(false);
      sharp.concurrency(1);
    } catch {
      // sharp not installed: Next falls back to its own resizer, nothing to tune.
    }
  }
}

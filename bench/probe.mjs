// Preloaded into the server under test: answers CPU time and memory on a side port.
import http from "node:http";
import v8 from "node:v8";

if (process.env.BENCH_PROBE_PORT) {
  const s = http.createServer((req, res) => {
    // /gc asks for a full collection first (needs --expose-gc), to tell live data from garbage.
    if (req.url === "/gc" && globalThis.gc) globalThis.gc();
    const m = process.memoryUsage();
    const c = process.cpuUsage();
    res.end(
      JSON.stringify({
        cpuMs: (c.user + c.system) / 1000,
        rssMb: m.rss / 1048576,
        heapUsedMb: m.heapUsed / 1048576,
        heapTotalMb: m.heapTotal / 1048576,
        externalMb: m.external / 1048576,
        buffersMb: m.arrayBuffers / 1048576,
        heapLimitMb: v8.getHeapStatistics().heap_size_limit / 1048576,
      }),
    );
  });
  s.on("error", () => {});
  s.listen(Number(process.env.BENCH_PROBE_PORT), "127.0.0.1");
  s.unref();
}

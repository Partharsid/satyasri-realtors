// `npm run build` with the benchmark's fake settings.
import { spawnSync } from "node:child_process";
import { benchEnv } from "./env.mjs";
const r = spawnSync("npm run build", { stdio: "inherit", shell: true, env: { ...process.env, ...benchEnv } });
process.exit(r.status ?? 1);

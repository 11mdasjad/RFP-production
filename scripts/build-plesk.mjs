import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, writeFileSync } from "node:fs";

const build = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "build", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, PLESK_STATIC_EXPORT: "1" },
});
if (build.status !== 0) process.exit(build.status ?? 1);
copyFileSync("deploy/web.config", "out/web.config");
writeFileSync("out/deployment.json", JSON.stringify({
  commit: process.env.GITHUB_SHA ?? execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  builtAt: new Date().toISOString(),
}) + "\n");

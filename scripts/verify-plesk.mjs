import { readFileSync } from "node:fs";

const origin = new URL(process.env.PLESK_SITE_URL ?? "https://rfpdigital.com");
if (origin.protocol !== "https:") throw new Error("Deployment verification requires HTTPS.");
const expectedCommit = process.env.EXPECTED_COMMIT
  ?? JSON.parse(readFileSync("out/deployment.json", "utf8")).commit;
if (!expectedCommit || expectedCommit === "local") {
  throw new Error("Set EXPECTED_COMMIT to the deployed Git commit.");
}

async function check(path, status = 200, type) {
  const url = new URL(path, origin);
  url.searchParams.set("deployment-check", Date.now().toString());
  const response = await fetch(url, {
    headers: { "Cache-Control": "no-cache" },
    signal: AbortSignal.timeout(30_000),
  });
  if (response.status !== status) {
    throw new Error(`${path}: expected HTTP ${status}, received ${response.status}`);
  }
  if (type && !type.test(response.headers.get("content-type") ?? "")) {
    throw new Error(`${path}: unexpected content type ${response.headers.get("content-type")}`);
  }
  console.log(`OK ${status} ${path}`);
  return response;
}

const marker = await (await check("/deployment.json", 200, /application\/json/i)).json();
if (marker.commit !== expectedCommit) {
  throw new Error(`Wrong deployment: expected ${expectedCommit}, received ${marker.commit}`);
}
const home = await (await check("/", 200, /text\/html/i)).text();
if (!home.includes("RFP")) throw new Error("Homepage does not contain the expected website.");
for (const path of ["/services/corporate-films/", "/gallery/"]) {
  await check(path, 200, /text\/html/i);
}
for (const [extension, type] of [["css", /text\/css/i], ["js", /javascript/i]]) {
  const asset = home.match(new RegExp(`(?:src|href)="([^" ]+\\.${extension}(?:\\?[^" ]*)?)"`))?.[1];
  if (!asset || !asset.startsWith("/_next/static/")) {
    throw new Error(`Missing local ${extension} asset in homepage.`);
  }
  await check(asset, 200, type);
}
await check(`/deployment-missing-${Date.now()}/`, 404);
console.log(`Verified production commit ${marker.commit}`);

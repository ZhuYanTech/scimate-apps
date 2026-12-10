import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { setTimeout } from "node:timers/promises";

const root = resolve(process.argv[2] ?? "dist/release");
const output = resolve(process.argv[3] ?? "dist/pages");
const publish = process.argv.includes("--publish");
const manifest = await readFile(join(root, "manifest.json"), "utf8");
if (manifest !== await readFile(new URL("../catalog/v1/catalog.json", import.meta.url), "utf8"))
  throw Error("Built catalog differs from the reviewed publication list.");
const catalog = JSON.parse(manifest);
const registry = "https://registry.npmjs.org/";
const sha = (bytes) => "sha512-" + createHash("sha512").update(bytes).digest("base64");

async function check(entry) {
  const endpoint = new URL(`${encodeURIComponent(entry.package)}/${entry.version}`, registry);
  const captured = await fetch(endpoint, { redirect: "error", signal: AbortSignal.timeout(15_000) });
  if (captured.status === 404) return false;
  if (!captured.ok) throw Error(`Registry responded with ${captured.status} for ${entry.package}.`);
  const release = await captured.json();
  const tar = new URL(release.dist.tarball);
  if (release.name !== entry.package || release.version !== entry.version || release.dist.integrity !== entry.integrity ||
      tar.origin !== new URL(registry).origin || tar.username || tar.password || tar.search || tar.hash ||
      !tar.pathname.endsWith(".tgz"))
    throw Error(`Published metadata differs from the candidate for ${entry.package}.`);
  const response = await fetch(tar, { redirect: "error", signal: AbortSignal.timeout(30_000) });
  if (!response.ok || sha(Buffer.from(await response.arrayBuffer())) !== entry.integrity)
    throw Error(`Published tarball verification failed for ${entry.package}.`);
  return true;
}

for (const entry of [...catalog.apps, ...catalog.systemApps]) {
  const path = join(root, "packages", `zhuyan-tech-scimate-app-${entry.id}-${entry.version}.tgz`);
  if (sha(await readFile(path)) !== entry.integrity) throw Error(`Build artifact checksum differs for ${entry.package}.`);
  if (await check(entry)) continue;
  if (!publish) throw Error(`Missing public package ${entry.package}@${entry.version}.`);
  if (!process.env.GITHUB_ACTIONS || !process.env.ACTIONS_ID_TOKEN_REQUEST_URL || !process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN)
    throw Error("The protected publication job requires GitHub Actions OIDC.");
  execFileSync("npm", ["publish", path, "--access", "public", "--tag", "release-candidate", "--provenance",
    "--ignore-scripts", "--registry", registry], { stdio: "inherit" });
  let verified = false;
  for (const delay of [500, 1000, 2000, 4000, 8000]) {
    await setTimeout(delay);
    if (await check(entry)) {
      verified = true;
      break;
    }
  }
  if (!verified) throw Error(`No verified public release for ${entry.package}@${entry.version}.`);
}

const dir = join(output, "catalog", "v1");
await mkdir(dir, { recursive: true });
await writeFile(join(dir, "catalog.json"), JSON.stringify(catalog, null, 2) + "\n");

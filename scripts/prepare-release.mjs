import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile, copyFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";

const base = resolve(process.argv[2] ?? "dist", "release");
await mkdir(join(base, "packages"), { recursive: true });
const researchOnly = process.argv[3] === "--research-only";
const ids = researchOnly ? ["research-pm"] : (await readdir("apps")).sort();
const list = { schemaVersion: 1, apps: [], systemApps: [] };
for (const id of ids) {
  const app = JSON.parse(await readFile(join("apps", id, "app.json"), "utf8"));
  const pkg = JSON.parse(await readFile(join("apps", id, "package.json"), "utf8"));
  if (pkg.name !== "@zhuyan-tech/scimate-app-" + id || !/^\d+\.\d+\.\d+$/.test(pkg.version))
    throw Error("Invalid release package identity.");
  const research = id === "research-pm";
  const metaPath = research ? join("apps", id, "dist", "catalog.json") : join("dist", `${id}-${pkg.version}.json`);
  const meta = JSON.parse(await readFile(metaPath, "utf8"));
  const filename = `zhuyan-tech-scimate-app-${id}-${pkg.version}.tgz`;
  const path = research ? join("apps", id, "dist", filename) : join("dist", filename);
  const integrity = "sha512-" + createHash("sha512").update(await readFile(path)).digest("base64");
  if (meta.id !== id || meta.version !== pkg.version || app.version !== pkg.version || meta.package !== pkg.name ||
      (!research && (meta.archive !== filename || meta.integrity !== integrity)))
    throw Error("Built candidate does not match its manifest.");
  const { version, title, titleZh, description, descriptionZh, hostApi, provider, kind } = meta;
  (research ? list.apps : list.systemApps).push({
    id, package: pkg.name, version, hostApi, provider, title, titleZh, description, descriptionZh, ...(kind ? { kind } : {}), integrity,
  });
  await copyFile(path, join(base, "packages", basename(filename)));
}
if (list.apps.length !== 1 || list.systemApps.length !== (researchOnly ? 0 : 11))
  throw Error("Release does not match the selected applications.");
await writeFile(join(base, "manifest.json"), JSON.stringify(list, null, 2) + "\n");

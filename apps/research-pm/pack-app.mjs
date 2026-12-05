import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const output = join(root, "dist");
const manifest = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
const local = JSON.parse(await readFile(join(output, "catalog.json"), "utf8"));
const zip = await readFile(join(output, local.archive));
if (manifest.version !== local.version || manifest.name !== "@zhuyan-tech/scimate-app-" + local.id ||
    createHash("sha256").update(zip).digest("hex") !== local.sha256)
  throw Error("Build and package manifests do not match.");

const stage = await mkdtemp(join(tmpdir(), "scimate-research-pack-"));
try {
  for (const name of ["README.md", "THIRD-PARTY-NOTICES.md", "licenses"])
    await cp(join(root, name), join(stage, name), { recursive: true });
  await cp(join(output, local.icon), join(stage, "icon.png"));
  await writeFile(join(stage, "scimate-app.zip"), zip);
  const { name, version, description, license, repository } = manifest;
  await writeFile(join(stage, "package.json"), JSON.stringify({
    name, version, description, license, repository,
    files: ["scimate-app.zip", "icon.png", "THIRD-PARTY-NOTICES.md", "licenses"],
    publishConfig: { access: "public" },
  }, null, 2) + "\n");
  execFileSync(process.execPath, [
    process.env.npm_execpath, "pack", stage, "--ignore-scripts", "--json",
    "--pack-destination", output,
  ], { stdio: "inherit" });
} finally {
  await rm(stage, { recursive: true, force: true });
}

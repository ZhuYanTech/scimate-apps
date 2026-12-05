import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, readdir, writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { zipSync } from "fflate";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "dist");
const npm = process.env.npm_execpath;
const apps = join(root, "apps");
const argv = process.argv.slice(2);
const selection = argv.filter((arg) => !arg.startsWith("--"));
const override = argv.find((arg) => arg.startsWith("--fixture-version="))?.split("=")[1];
if (!npm || (override && !/^0\.0\.[1-9][0-9]*$/.test(override)))
  throw Error("Run with npm run build:system. Fixture versions use 0.0.x and stay local.");
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const allowedExternals = [
  "react", "react-dom", "react/jsx-runtime", "react-router",
  "@prismshadow/penguin-ui", "@prismshadow/penguin-web/internal",
  "@prismshadow/penguin-web/internal-hub", "@prismshadow/penguin-web-plugin",
  "@prismshadow/penguin-core/model-connection", "@prismshadow/penguin-server/model-catalog",
  "@prismshadow/penguin-library-model/web/models/balance",
];

async function workbenchArchive(app, id) {
  const dir = join(app, "workbench");
  const files = {};
  const entriesOnDisk = await readdir(dir, { recursive: true, withFileTypes: true });
  for (const entry of entriesOnDisk) {
    const full = join(entry.parentPath, entry.name);
    const segments = relative(dir, full).split(sep);
    if (segments.some((name) => name.startsWith(".") || ["node_modules", "state.json"].includes(name.toLowerCase())) ||
        !(entry.isDirectory() || entry.isFile())) throw Error(`Unexpected workbench asset: ${entry.name}`);
    if (entry.isFile()) files[segments.join("/")] = await readFile(full);
  }
  const original = JSON.parse(files["package.json"].toString());
  if (original.penguin?.appCenter) delete original.penguin.appCenter.show;
  const entries = Object.keys(files).sort().map((name) =>
    [name, sha256(name === "package.json" ? JSON.stringify(original) : files[name])]);
  if (override) {
    const sample = JSON.parse(files["package.json"].toString());
    sample.scimateFixture = override;
    files["package.json"] = Buffer.from(JSON.stringify(sample, null, 2) + "\n");
  }
  return {
    legacyRevision: sha256(JSON.stringify(entries)),
    archive: zipSync(Object.fromEntries(Object.keys(files).sort().map((name) => [`${id}/${name}`, files[name]])),
      { mtime: new Date(2000, 0, 1) }),
  };
}

async function compiledPage(app) {
  const result = await build({
    absWorkingDir: app, entryPoints: ["src/web/entry.ts"], bundle: true,
    jsx: "automatic", format: "esm", external: allowedExternals, target: "es2022",
    minify: true, write: false, metafile: true, outfile: "page.mjs",
  });
  if (result.outputFiles.length !== 1) throw Error("Expected one namespaced application module.");
  const imports = Object.values(result.metafile.outputs).flatMap((file) => file.imports);
  if (imports.some((item) => !allowedExternals.includes(item.path)))
    throw Error("System application uses an undeclared shared import.");
  return result.outputFiles[0].contents;
}

await mkdir(out, { recursive: true });
for (const id of (await readdir(apps)).sort()) {
  if (id === "research-pm" || (selection.length && !selection.includes(id))) continue;
  const app = join(apps, id);
  const decl = JSON.parse(await readFile(join(app, "app.json"), "utf8"));
  const pkg = JSON.parse(await readFile(join(app, "package.json"), "utf8"));
  if (decl.id !== id || pkg.version !== decl.version || pkg.name !== "@zhuyan-tech/scimate-app-" + id)
    throw Error("System application and npm manifests do not match.");
  if (override) decl.version = pkg.version = override;
  const stage = await mkdtemp(join(tmpdir(), "scimate-system-app-"));
  try {
    const file = decl.kind === "page" ? "page.mjs" : decl.kind === "workbench" ? "workbench.zip" : "adapter.json";
    const workbench = decl.kind === "workbench" ? await workbenchArchive(app, id) : undefined;
    const bytes = decl.kind === "page" ? await compiledPage(app) : workbench?.archive ?? await readFile(join(app, file));
    await writeFile(join(stage, file), bytes);
    await writeFile(join(stage, "scimate-system-app.json"), JSON.stringify({
      ...decl, ...(workbench ? { legacyRevision: workbench.legacyRevision } : {}),
      integrity: { [file]: sha256(bytes) },
    })+"\n");
    const { name, version, description, license, repository } = pkg;
    await writeFile(join(stage, "package.json"), JSON.stringify({
      name, version, description, license, repository,
      files: ["scimate-system-app.json", "THIRD-PARTY-NOTICES.md", file], publishConfig: { access: "public" },
    }, null, 2) + "\n");
    for (const file of ["README.md", "LICENSE", ...(id === "benchmark" ? ["THIRD-PARTY-NOTICES.md"] : [])])
      await cp(join(app, file), join(stage, file));
    const [packed] = JSON.parse(execFileSync(process.execPath, [
      npm, "pack", stage, "--ignore-scripts", "--json", "--pack-destination", out,
    ], { encoding: "utf8" }));
    await writeFile(join(out, id + "-" + version + ".json"), JSON.stringify({
      id, version, package: name, archive: basename(packed.filename), integrity: packed.integrity,
      hostApi: decl.hostApi, provider: decl.provider, kind: decl.kind, title: decl.title,
      titleZh: decl.titleZh, description: decl.description, descriptionZh: decl.descriptionZh,
    }, null, 2)+"\n");
    console.log(packed.filename);
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
}

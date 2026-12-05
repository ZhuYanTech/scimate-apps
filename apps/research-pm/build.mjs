import { readFile, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { build } from "vite";
import tailwind from "@tailwindcss/vite";
import { zipSync } from "fflate";

const here = dirname(fileURLToPath(import.meta.url));
const temp = await mkdtemp(join(tmpdir(), "scimate-app-build-"));
try {
  await build({
    configFile: false,
    root: here,
    publicDir: false,
    plugins: [tailwind()],
    resolve: {
      alias: {
        "@prismshadow/penguin-ui": join(here, "vendor/penguin-ui/index.ts"),
      },
    },
    esbuild: { jsx: "automatic" },
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    build: {
      outDir: temp,
      emptyOutDir: true,
      lib: {
        entry: join(here, "web/entry.tsx"),
        name: "ProjectApp",
        formats: ["iife"],
        fileName: () => "frontend.js",
        cssFileName: "frontend",
      },
      minify: "esbuild",
    },
  });
  const pkg = JSON.parse(await readFile(join(here, "app.json"), "utf8"));
  const compiled = await readdir(temp);
  if (compiled.sort().join(",") !== "frontend.css,frontend.js")
    throw new Error("The frontend must compile to one script and one stylesheet.");
  const files = {};
  for (const name of ["frontend.js", "frontend.css", "backend.js"])
    files[name] = await readFile(
      join(name === "backend.js" ? here : temp, name),
    );
  const integrity = Object.fromEntries(
    Object.entries(files).map(([name, bytes]) => [
      name,
      createHash("sha256").update(bytes).digest("hex"),
    ]),
  );
  files["package.json"] = Buffer.from(
    JSON.stringify({
      name: pkg.name,
      version: pkg.version,
      scimate: { ...pkg.scimate, integrity },
    }),
  );
  const archiveName = `${pkg.name}-${pkg.version}.zip`;
  const output = resolve(process.argv[2] ?? join(here, "dist"), archiveName);
  await mkdir(dirname(output), { recursive: true });
  const archive = zipSync(files, { mtime: new Date(2000, 0, 1, 0, 0, 0) });
  await writeFile(output, archive);
  const icon = "icon.png";
  await writeFile(join(dirname(output), icon), await readFile(join(here, "market", icon)));
  const { api, title, titleZh, provider } = pkg.scimate;
  const catalog = {
    id: pkg.name, version: pkg.version, hostApi: api, title, titleZh, provider,
    package: "@zhuyan-tech/scimate-app-research-pm", archive: archiveName, icon,
    description: "Plan research questions, assign tasks and track milestone deliverables by project stage.",
    descriptionZh: "按研究阶段维护方案、指派任务，追踪里程碑交付物与产出。",
    sha256: createHash("sha256").update(archive).digest("hex"),
  };
  await writeFile(join(dirname(output), "catalog.json"), JSON.stringify(catalog, null, 2) + "\n");
  console.log(output);
} finally {
  await rm(temp, { recursive: true, force: true });
}

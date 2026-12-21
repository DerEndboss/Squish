// Generates THIRD_PARTY_NOTICES.md: every production dependency (name, version, licence), the licence texts of the
// direct ones, a hand-written section for the WebAssembly codecs, and the fragments in src/tools/*/NOTICES.md.
// Usage: npm run notices
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const LICENSE_FILES = ["LICENSE", "LICENSE.md", "LICENSE.txt", "LICENCE", "license", "license.md", "COPYING"];

const CODECS = `## WebAssembly codecs

The image codecs run as WebAssembly in Web Workers. They are shipped inside the jSquash packages listed above (built
from the Squoosh codec sources), so the packages' own licence files apply to the bundles; the upstream libraries and
their licences are:

| Codec | Used for | Licence |
| --- | --- | --- |
| mozjpeg | JPEG encoding and decoding | BSD-3-Clause, with the IJG and zlib licences of libjpeg-turbo |
| libwebp | WebP encoding and decoding | BSD-3-Clause |
| libavif with aom | AVIF encoding and decoding | BSD-2-Clause, with the AOMedia patent licence |
| oxipng | lossless PNG optimisation | MIT |
| png (Rust crate) | PNG decoding and encoding | MIT or Apache-2.0 |
| resize (Rust crate), hqx and magic-kernel-rust | resizing | bundled in @jsquash/resize, which is Apache-2.0 |

## HEIC decoding (LGPL-3.0)

\`heic-to\` (libheif compiled to WebAssembly) decodes HEIC and HEIF photos. It is licensed under the **GNU Lesser General
Public License v3.0**. Squish uses it unmodified, loads it only when a HEIC file is opened (a separate lazy chunk that is
never part of the main bundle), and does not statically link it into any other code. Anyone can replace that chunk: the
unmodified source is published with the package on npm, and a build with a different or modified version of the library is
produced by changing the \`heic-to\` dependency and running \`npm run build\`. The full licence text is included below.
`;

function findPackage(name, fromDir) {
  for (let dir = fromDir; ; dir = dirname(dir)) {
    const file = join(dir, "node_modules", name, "package.json");
    if (existsSync(file)) return { dir: dirname(file), json: JSON.parse(readFileSync(file, "utf8")) };
    if (dir === dirname(dir)) return null;
  }
}

function licenseOf(json) {
  if (typeof json.license === "string") return json.license;
  if (json.license?.type) return json.license.type;
  if (Array.isArray(json.licenses)) return json.licenses.map((l) => l.type).join(" OR ");
  return "UNKNOWN";
}

function licenseText(dir) {
  const file = LICENSE_FILES.map((f) => join(dir, f)).find(existsSync);
  return file ? readFileSync(file, "utf8").trim() : "";
}

/** Production dependency closure of package.json, as a name-sorted list. */
export function collectDependencies(projectRoot = root) {
  const own = JSON.parse(readFileSync(join(projectRoot, "package.json"), "utf8"));
  const direct = new Set(Object.keys(own.dependencies || {}));
  const seen = new Map();
  const queue = [...direct].map((name) => ({ name, from: projectRoot }));
  while (queue.length) {
    const { name, from } = queue.shift();
    const found = findPackage(name, from);
    if (!found) throw new Error(`dependency ${name} is not installed: run npm ci first`);
    const key = `${found.json.name}@${found.json.version}`;
    if (seen.has(key)) continue;
    seen.set(key, { name: found.json.name, version: found.json.version, license: licenseOf(found.json), dir: found.dir, direct: direct.has(found.json.name) });
    for (const dep of Object.keys(found.json.dependencies || {})) queue.push({ name: dep, from: found.dir });
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
}

/** Direct dependencies grouped by identical licence text, so the six jSquash packages share one copy. */
function licenseSections(packages) {
  const groups = new Map();
  for (const pkg of packages.filter((p) => p.direct)) {
    const text = licenseText(pkg.dir);
    if (!text) continue;
    const entry = groups.get(text) || { names: [], license: pkg.license };
    entry.names.push(`${pkg.name} ${pkg.version}`);
    groups.set(text, entry);
  }
  return [...groups.entries()].map(([text, { names, license }]) => `### ${license}: ${names.join(", ")}\n\n\`\`\`text\n${text}\n\`\`\``);
}

function toolFragments(projectRoot = root) {
  const toolsDir = join(projectRoot, "src", "tools");
  if (!existsSync(toolsDir)) return [];
  return readdirSync(toolsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(toolsDir, e.name, "NOTICES.md")))
    .map((e) => `### ${e.name}\n\n${readFileSync(join(toolsDir, e.name, "NOTICES.md"), "utf8").trim().replace(/^#+ .*\n+/, "")}`);
}

export function renderNotices(projectRoot = root) {
  const packages = collectDependencies(projectRoot);
  const table = packages.map((p) => `| ${p.name} | ${p.version} | ${p.license} |`).join("\n");
  const fragments = toolFragments(projectRoot);
  return [
    "# Third-party notices",
    "Squish is released under the MIT licence (see LICENSE). It bundles the following third-party software. This file is\ngenerated by `npm run notices`; do not edit it by hand.",
    `## Production dependencies\n\n| Package | Version | Licence |\n| --- | --- | --- |\n${table}`,
    CODECS,
    `## Licence texts of the direct dependencies\n\n${licenseSections(packages).join("\n\n")}`,
    fragments.length ? `## Notices from the tools\n\n${fragments.join("\n\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n")
    .concat("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = renderNotices();
  writeFileSync(join(root, "THIRD_PARTY_NOTICES.md"), text);
  // the app links to this copy from its footer, so the licence notices (LGPL heic-to included) are one click away
  writeFileSync(join(root, "public", "third-party-notices.txt"), text);
  console.log("THIRD_PARTY_NOTICES.md and public/third-party-notices.txt written");
}

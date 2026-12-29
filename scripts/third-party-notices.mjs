// Checks the licenses of the packages that end up in the app, and writes their license texts to
// out/third-party-notices.txt (linked from Settings), as those licenses ask for.
//
//   node scripts/third-party-notices.mjs           after `next build`: check and write
//   node scripts/third-party-notices.mjs --check   only check (npm run licenses)
//
// Optional packages are left out: sharp and the compilers of Next.js run only on the build machine,
// and jsPDF's optional add-ons are replaced by src/lib/stubs/empty.ts.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ALLOWED = new Set(["0BSD", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "CC-BY-4.0", "CC0-1.0", "ISC", "MIT", "Unlicense", "Zlib"]);

/** True when at least one choice ("A OR B") has only allowed licenses ("A AND B"). */
function isAllowed(expression) {
  return String(expression)
    .replace(/[()]/g, "")
    .split(" OR ")
    .some((choice) => choice.split(" AND ").every((id) => ALLOWED.has(id.trim())));
}

const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
const shipped = Object.entries(lock.packages)
  .filter(([path, p]) => path && !p.dev && !p.devOptional && !p.optional)
  .map(([path, p]) => ({ path, name: path.split("node_modules/").pop(), version: p.version, license: p.license }));

const refused = shipped.filter((p) => !isAllowed(p.license));
if (refused.length > 0) {
  for (const p of refused) console.error(`[licenses] ${p.name} ${p.version}: "${p.license}" is not on the list of allowed licenses`);
  process.exit(1);
}
console.log(`[licenses] ${shipped.length} packages, all with an allowed license`);
if (process.argv.includes("--check")) process.exit(0);

if (!existsSync("out")) throw new Error("out/ does not exist: run `next build` first");

// Packages that share exactly the same text are listed together.
const groups = new Map();
for (const p of shipped) {
  const files = readdirSync(p.path).filter((file) => /^(licen[cs]e|copying|notice)/i.test(file)).sort();
  const text = files.map((file) => readFileSync(join(p.path, file), "utf8").replaceAll("\r\n", "\n").trim()).join("\n\n")
    || `The package contains no license file. It declares the license: ${p.license}`;
  groups.set(text, [...(groups.get(text) ?? []), `${p.name} ${p.version} (${p.license})`]);
}

const rule = "=".repeat(80);
const body = [...groups].map(([text, names]) => `${rule}\n${names.join("\n")}\n${rule}\n\n${text}\n`).join("\n");
const intro = "This app includes the open-source packages below. Thank you to everyone who works on them.\n";
writeFileSync("out/third-party-notices.txt", `${intro}\n${body}`);
console.log(`[licenses] out/third-party-notices.txt (${(Buffer.byteLength(body) / 1024).toFixed(0)} KiB)`);

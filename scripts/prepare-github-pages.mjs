import fs from "node:fs";
import path from "node:path";

const outputDir = path.resolve("dist/client");
const textExtensions = new Set([".html", ".js", ".css", ".json", ".rsc"]);

function rewriteFile(filePath) {
  const extension = path.extname(filePath);
  if (!textExtensions.has(extension)) return;
  const original = fs.readFileSync(filePath, "utf8");
  const rewritten = original
    .replaceAll('"/./_next/', '"./_next/')
    .replaceAll('"/_next/', '"./_next/')
    .replaceAll('"/favicon.svg', '"./favicon.svg')
    .replaceAll("'/./_next/", "'./_next/")
    .replaceAll("'/_next/", "'./_next/")
    .replaceAll("'/favicon.svg", "'./favicon.svg");
  if (rewritten !== original) fs.writeFileSync(filePath, rewritten);
}

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const filePath = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(filePath);
    else rewriteFile(filePath);
  }
}

walk(outputDir);
console.log(`Prepared GitHub Pages artifact: ${outputDir}`);

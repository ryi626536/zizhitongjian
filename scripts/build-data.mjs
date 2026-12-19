import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const workspaceRoot = path.resolve(scriptDir, "../..");
const entriesRoot = path.join(workspaceRoot, "outputs", "entries");
const outputDir = path.join(scriptDir, "..", "public", "data");
const outputFile = path.join(outputDir, "entries.json");

const fields = [
  "模块名",
  "困局标签",
  "历史原型",
  "原文",
  "译文",
  "决策逻辑",
  "现代场景",
  "操作步骤",
  "出处",
];

async function listMarkdownFiles(dir) {
  const names = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of names) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await listMarkdownFiles(fullPath)));
    else if (entry.isFile() && entry.name.endsWith(".md")) files.push(fullPath);
  }
  return files;
}

function parseMarkdown(markdown) {
  const values = Object.fromEntries(fields.map((field) => [field, []]));
  let current = null;
  const label = /^(?:<mark><strong>)?(模块名|困局标签|历史原型|原文|译文|决策逻辑|现代场景|操作步骤|出处)(?:：<\/strong><\/mark>|：)\s*(.*)$/;

  for (const line of markdown.split(/\r?\n/)) {
    const match = line.match(label);
    if (match) {
      current = match[1];
      if (match[2]) values[current].push(match[2]);
    } else if (current && line.trim()) {
      values[current].push(line.trim());
    }
  }

  return Object.fromEntries(
    fields.map((field) => [field, values[field].join(" ").trim()]),
  );
}

function cleanTitle(filename) {
  return filename
    .replace(/\.md$/u, "")
    .replace(/^【[^】]+】\s*/u, "")
    .replace(/^\d+[_-]/u, "");
}

const files = (await listMarkdownFiles(entriesRoot)).sort();
const records = [];

for (const file of files) {
  const markdown = await readFile(file, "utf8");
  const parsed = parseMarkdown(markdown);
  const filename = path.basename(file);
  const folder = path.basename(path.dirname(file));
  const moduleName = parsed["模块名"] || folder.replace(/[【】]/gu, "");
  const title = cleanTitle(filename);
  const tags = parsed["困局标签"]
    .split(/[、,，；;\s]+/u)
    .map((tag) => tag.trim())
    .filter(Boolean);
  const id = filename.replace(/\.md$/u, "");
  const searchable = [
    title,
    moduleName,
    parsed["困局标签"],
    parsed["历史原型"],
    parsed["原文"],
    parsed["译文"],
    parsed["决策逻辑"],
    parsed["现代场景"],
    parsed["操作步骤"],
    parsed["出处"],
  ]
    .filter(Boolean)
    .join(" ");

  records.push({
    id,
    title,
    module: moduleName,
    tags,
    historicalPrototype: parsed["历史原型"],
    original: parsed["原文"],
    translation: parsed["译文"],
    logic: parsed["决策逻辑"],
    modernScene: parsed["现代场景"],
    steps: parsed["操作步骤"],
    source: parsed["出处"],
    searchable,
  });
}

await mkdir(outputDir, { recursive: true });
await writeFile(outputFile, `${JSON.stringify(records, null, 2)}\n`, "utf8");
console.log(`Built ${records.length} entries -> ${path.relative(workspaceRoot, outputFile)}`);

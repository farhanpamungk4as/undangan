const fs = require("fs/promises");
const path = require("path");

const ROOT_DIR = process.cwd();
const DIST_DIR = path.join(ROOT_DIR, "dist");
const INDEX_FILE = path.join(ROOT_DIR, "index.html");
const ASSET_ATTR_REGEX = /(?:src|href)=["']([^"']+)["']/g;
const SKIP_PROTOCOLS = ["http://", "https://", "mailto:", "tel:", "data:", "javascript:", "#"];
const PUBLIC_SUPABASE_URL_PLACEHOLDER = "__PUBLIC_SUPABASE_URL__";
const PUBLIC_SUPABASE_ANON_KEY_PLACEHOLDER = "__PUBLIC_SUPABASE_ANON_KEY__";

for (const filename of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(path.join(ROOT_DIR, filename));
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
}

function isLocalAsset(candidate) {
  if (!candidate) return false;
  if (SKIP_PROTOCOLS.some((prefix) => candidate.startsWith(prefix))) return false;
  if (candidate.startsWith("/api/")) return false;
  if (candidate.startsWith("//")) return false;
  return true;
}

function normalizeAssetPath(candidate) {
  const normalized = candidate.replace(/^\.\//, "").replace(/^\/+/, "");
  try {
    return decodeURIComponent(normalized);
  } catch {
    return normalized;
  }
}

async function ensureCleanDist() {
  await fs.rm(DIST_DIR, { recursive: true, force: true });
  await fs.mkdir(DIST_DIR, { recursive: true });
}

async function copyAsset(relativePath) {
  const sourcePath = path.resolve(ROOT_DIR, relativePath);
  const destinationPath = path.resolve(DIST_DIR, relativePath);

  if (!sourcePath.startsWith(ROOT_DIR)) {
    throw new Error(`Asset di luar root proyek tidak didukung: ${relativePath}`);
  }

  await fs.mkdir(path.dirname(destinationPath), { recursive: true });
  await fs.copyFile(sourcePath, destinationPath);
}

function escapeInlineScriptValue(value) {
  return JSON.stringify(String(value || ""))
    .slice(1, -1)
    .replace(/</g, "\\u003c");
}

function injectPublicConfig(html) {
  return html
    .replaceAll(
      PUBLIC_SUPABASE_URL_PLACEHOLDER,
      escapeInlineScriptValue(process.env.SUPABASE_URL || "")
    )
    .replaceAll(
      PUBLIC_SUPABASE_ANON_KEY_PLACEHOLDER,
      escapeInlineScriptValue(process.env.SUPABASE_ANON_KEY || "")
    );
}

async function build() {
  const html = await fs.readFile(INDEX_FILE, "utf8");
  const builtHtml = injectPublicConfig(html);
  const assets = new Set(["index.html", "_redirects"]);
  let match = ASSET_ATTR_REGEX.exec(html);

  while (match) {
    if (isLocalAsset(match[1])) {
      assets.add(normalizeAssetPath(match[1]));
    }
    match = ASSET_ATTR_REGEX.exec(html);
  }

  await ensureCleanDist();

  for (const asset of assets) {
    if (asset === "index.html") {
      await fs.writeFile(path.join(DIST_DIR, "index.html"), builtHtml, "utf8");
      continue;
    }

    await copyAsset(asset);
  }
}

build().catch((error) => {
  console.error("Gagal menyiapkan folder dist untuk Netlify:", error);
  process.exit(1);
});

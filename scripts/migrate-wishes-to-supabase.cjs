const fs = require("node:fs/promises");
const path = require("node:path");

const ROOT_DIR = path.resolve(__dirname, "..");
const LEGACY_JSON_FILE = path.join(ROOT_DIR, ".runtime", "wishes.json");

for (const filename of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(path.join(ROOT_DIR, filename));
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
}

async function main() {
  const {
    createWishesService,
    sanitizeText,
    normalizeAttendanceStatus,
    normalizeSticker,
    MAX_NAME_LENGTH,
    MAX_MESSAGE_LENGTH
  } = await import("../lib/supabase-wishes.mjs");
  const service = createWishesService(process.env);

  const raw = await fs.readFile(LEGACY_JSON_FILE, "utf8");
  const parsed = JSON.parse(raw);
  const wishes = Array.isArray(parsed) ? parsed : [];

  if (!wishes.length) {
    console.log("Tidak ada data legacy di .runtime/wishes.json.");
    return;
  }

  const existingIds = await service.listWishIds();
  let imported = 0;
  let skipped = 0;

  for (const wish of wishes) {
    const id = wish && wish.id ? String(wish.id) : null;
    const name = sanitizeText(wish && wish.name, MAX_NAME_LENGTH) || "Tamu Undangan";
    const msg = sanitizeText(wish && wish.msg, MAX_MESSAGE_LENGTH);
    const createdAt = wish && wish.createdAt ? String(wish.createdAt) : null;
    const attendanceStatus = normalizeAttendanceStatus(
      wish && (wish.attendanceStatus || wish.attendance || "belum_konfirmasi")
    );
    const sticker = normalizeSticker(wish && wish.sticker);

    if (!msg) {
      skipped += 1;
      continue;
    }

    if (id && existingIds.has(id)) {
      skipped += 1;
      continue;
    }

    await service.createWish({
      id,
      name,
      msg,
      createdAt,
      attendanceStatus,
      sticker
    });

    if (id) {
      existingIds.add(id);
    }

    imported += 1;
  }

  console.log(`Migrasi selesai. Imported: ${imported}, skipped: ${skipped}.`);
}

main().catch((error) => {
  console.error("Gagal migrasi wishes ke Supabase:", error.message || error);
  process.exit(1);
});

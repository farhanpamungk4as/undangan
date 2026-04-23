const path = require("node:path");

const ROOT_DIR = path.resolve(__dirname, "..");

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
  const { createWishesService } = await import("../lib/supabase-wishes.mjs");
  const service = createWishesService(process.env);
  const wishes = await service.listWishes();

  if (!wishes.length) {
    console.log("Belum ada data wishes di Supabase.");
    return;
  }

  console.table(
    wishes.map((wish) => ({
      id: wish.id,
      name: wish.name,
      attendance: wish.attendanceStatus || "",
      sticker: wish.sticker || "",
      msg: wish.msg,
      createdAt: wish.createdAt
    }))
  );
}

main().catch((error) => {
  console.error("Gagal membaca wishes dari Supabase:", error.message || error);
  process.exit(1);
});

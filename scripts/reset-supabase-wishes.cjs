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
  await service.deleteAllWishes();
  console.log("Semua data wishes di Supabase sudah dihapus.");
}

main().catch((error) => {
  console.error("Gagal reset wishes di Supabase:", error.message || error);
  process.exit(1);
});

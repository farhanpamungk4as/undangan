const express = require("express");
const multer = require("multer");
const path = require("node:path");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = __dirname;
const formParser = multer();

for (const filename of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(path.join(ROOT_DIR, filename));
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
}

let wishesHelpers = null;
let wishesService = null;

async function ensureWishesService() {
  if (wishesService && wishesHelpers) {
    return { wishesService, wishesHelpers };
  }

  wishesHelpers = await import("./lib/supabase-wishes.mjs");
  wishesService = wishesHelpers.createWishesService(process.env);
  return { wishesService, wishesHelpers };
}

function sendApiError(res, status, message) {
  res.status(status).json({ error: message });
}

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/api/wishes", async (_req, res) => {
  try {
    const { wishesService: service } = await ensureWishesService();
    const wishes = await service.listWishes();
    res.json({ data: wishes });
  } catch (error) {
    const message = error && error.message ? error.message : "Server wishes sedang bermasalah.";

    if (
      wishesHelpers &&
      (
        message === wishesHelpers.SUPABASE_ENV_REQUIRED_MESSAGE ||
        message === wishesHelpers.SUPABASE_WISHES_MIGRATION_MESSAGE
      )
    ) {
      console.error("Gagal membaca wishes dari Supabase:", error);
      sendApiError(res, 500, message);
      return;
    }

    console.error("Gagal membaca wishes dari Supabase:", error);
    sendApiError(res, 500, "Server wishes sedang bermasalah.");
  }
});

app.post("/api/wishes", (req, res, next) => {
  formParser.none()(req, res, (error) => {
    if (!error) {
      next();
      return;
    }

    sendApiError(res, 400, "Upload foto belum diaktifkan pada backend Supabase.");
  });
}, async (req, res) => {
  try {
    const { wishesService: service, wishesHelpers: helpers } = await ensureWishesService();
    const payload = helpers.normalizeWishPayload(req.body || {});
    const wish = await service.createWish(payload);
    res.status(201).json({ data: wish });
  } catch (error) {
    const message = error && error.message ? error.message : "Gagal menyimpan ucapan.";

    if (
      message === "Nama wajib diisi." ||
      message === "Ucapan wajib diisi." ||
      (wishesHelpers && message === wishesHelpers.STICKER_REQUIRED_MESSAGE) ||
      message === "Konfirmasi kehadiran tidak valid." ||
      message === "Sticker yang dipilih tidak valid."
    ) {
      sendApiError(res, 400, message);
      return;
    }

    if (
      wishesHelpers &&
      (
        message === wishesHelpers.SUPABASE_ENV_REQUIRED_MESSAGE ||
        message === wishesHelpers.SUPABASE_WISHES_MIGRATION_MESSAGE
      )
    ) {
      console.error("Gagal menulis wish ke Supabase:", error);
      sendApiError(res, 500, message);
      return;
    }

    console.error("Gagal menulis wish ke Supabase:", error);
    sendApiError(res, 500, "Server wishes sedang bermasalah.");
  }
});

app.get("/", (_req, res) => {
  res.sendFile(path.join(ROOT_DIR, "index.html"));
});

app.get(/^\/(?:to|guest|tamu|u|invite)\/.+/, (_req, res) => {
  res.sendFile(path.join(ROOT_DIR, "index.html"));
});

app.use(express.static(ROOT_DIR, { index: false }));

app.use((req, res) => {
  sendApiError(res, 404, `Route tidak ditemukan: ${req.method} ${req.path}`);
});

ensureWishesService()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Undangan app berjalan di http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Gagal menyiapkan Supabase wishes:", error);
    process.exit(1);
  });

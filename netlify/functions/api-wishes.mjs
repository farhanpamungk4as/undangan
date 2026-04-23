import {
  createWishesService,
  normalizeWishPayload,
  STICKER_REQUIRED_MESSAGE,
  SUPABASE_ENV_REQUIRED_MESSAGE,
  SUPABASE_WISHES_MIGRATION_MESSAGE
} from "../../lib/supabase-wishes.mjs";

function jsonResponse(body, init = {}) {
  const headers = new Headers(init.headers || {});
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");

  return new Response(JSON.stringify(body), {
    ...init,
    headers
  });
}

function hasUploadedPhoto(value) {
  return !!value && typeof value === "object" && typeof value.size === "number" && value.size > 0;
}

async function readPayload(request) {
  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    return normalizeWishPayload(await request.json());
  }

  const formData = await request.formData();

  if (hasUploadedPhoto(formData.get("photo"))) {
    throw new Error("Upload foto belum diaktifkan pada backend Supabase.");
  }

  return normalizeWishPayload({
    name: formData.get("name"),
    msg: formData.get("msg"),
    attendanceStatus: formData.get("attendanceStatus"),
    sticker: formData.get("sticker")
  });
}

async function handleGet() {
  const wishesStore = createWishesService(process.env);
  const wishes = await wishesStore.listWishes();

  return jsonResponse({
    data: wishes
  });
}

async function handlePost(request) {
  const wishesStore = createWishesService(process.env);
  const payload = await readPayload(request);
  const wish = await wishesStore.createWish(payload);

  return jsonResponse(
    {
      data: wish
    },
    { status: 201 }
  );
}

export default async (request) => {
  try {
    if (request.method === "GET") {
      return await handleGet();
    }

    if (request.method === "POST") {
      return await handlePost(request);
    }

    return jsonResponse({ error: `Method tidak didukung: ${request.method}` }, { status: 405 });
  } catch (error) {
    const message = error && error.message ? error.message : "Server wishes sedang bermasalah.";

    if (
      message === "Nama wajib diisi." ||
      message === "Ucapan wajib diisi." ||
      message === STICKER_REQUIRED_MESSAGE ||
      message === "Konfirmasi kehadiran tidak valid." ||
      message === "Sticker yang dipilih tidak valid." ||
      message === "Upload foto belum diaktifkan pada backend Supabase."
    ) {
      return jsonResponse({ error: message }, { status: 400 });
    }

    if (
      message === SUPABASE_ENV_REQUIRED_MESSAGE ||
      message === SUPABASE_WISHES_MIGRATION_MESSAGE
    ) {
      console.error("Netlify wishes function error:", error);
      return jsonResponse({ error: message }, { status: 500 });
    }

    console.error("Netlify wishes function error:", error);
    return jsonResponse({ error: "Server wishes sedang bermasalah." }, { status: 500 });
  }
};

export const config = {
  path: "/api/wishes"
};

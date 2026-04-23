import path from "node:path";

export const WISHES_STORE_NAME = "wishes-farhan-chika";
export const PHOTOS_STORE_NAME = "wish-photos-farhan-chika";
export const WISH_KEY_PREFIX = "wish_";
export const MAX_NAME_LENGTH = 42;
export const MAX_MESSAGE_LENGTH = 220;
export const MAX_PHOTO_SIZE = 4 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif"
]);

const EXTENSION_BY_MIME = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif"
};

export function sanitizeText(value, maxLength) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, maxLength);
}

export function sanitizeFilename(value) {
  const normalized = path.basename(String(value || "photo")).replace(/[^\w.\- ]+/g, "").trim();
  return normalized.slice(0, 120) || "photo";
}

export function getPhotoExtension(file) {
  if (file?.type && EXTENSION_BY_MIME[file.type]) {
    return EXTENSION_BY_MIME[file.type];
  }

  const ext = path.extname(sanitizeFilename(file?.name)).toLowerCase();
  return ext || ".jpg";
}

export function isUploadFile(value) {
  return !!value && typeof value === "object" && typeof value.arrayBuffer === "function";
}

export function createWishKey({ id, createdAt }) {
  const stamp = String(createdAt || new Date().toISOString()).replace(/[^0-9TZ]/g, "");
  return `${WISH_KEY_PREFIX}${stamp}_${id}`;
}

export function buildPhotoUrl(photoKey) {
  return photoKey ? `/api/wishes/photos/${encodeURIComponent(photoKey)}` : null;
}

export function toClientWish(wish) {
  return {
    id: wish.id,
    name: wish.name,
    msg: wish.msg,
    createdAt: wish.createdAt,
    photoUrl: buildPhotoUrl(wish.photo?.key || null),
    photoName: wish.photo?.originalName || null
  };
}

export async function listStoredWishes(store) {
  const { blobs } = await store.list({ prefix: WISH_KEY_PREFIX });
  const records = await Promise.all(
    blobs.map(async ({ key }) => {
      const data = await store.get(key, { type: "json" });
      return data || null;
    })
  );

  return records
    .filter(Boolean)
    .sort((left, right) => String(right.createdAt || "").localeCompare(String(left.createdAt || "")));
}

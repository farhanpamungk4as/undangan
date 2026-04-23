export const MAX_NAME_LENGTH = 42;
export const MAX_MESSAGE_LENGTH = 220;
export const ATTENDANCE_OPTIONS = [
  "hadir",
  "masih_diusahakan",
  "berhalangan",
  "belum_konfirmasi"
];
export const STICKER_OPTIONS = ["🤍", "🌷", "💛", "✨", "🥹", "🤲", "🫶", "💐", "🥰", "🎉", "🕊️", "💕"];
export const STICKER_REQUIRED_MESSAGE = "Sticker wajib dipilih.";
export const SUPABASE_ENV_REQUIRED_MESSAGE = "SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi.";
export const SUPABASE_WISHES_MIGRATION_MESSAGE = "Tabel wishes Supabase belum siap. Jalankan scripts/setup-supabase-wishes.sql di SQL Editor Supabase.";

const TABLE_NAME = "wishes";
const MIGRATION_ERROR_PATTERNS = [
  /column .*attendance_status.* does not exist/i,
  /column .*sticker.* does not exist/i,
  /Could not find the ['"]attendance_status['"] column/i,
  /Could not find the ['"]sticker['"] column/i,
  /relation ['"]?wishes['"]? does not exist/i
];

export function sanitizeText(value, maxLength) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, maxLength);
}

export function normalizeWishPayload(raw = {}) {
  const name = sanitizeText(raw.name, MAX_NAME_LENGTH);
  const msg = sanitizeText(raw.msg, MAX_MESSAGE_LENGTH);
  const attendanceStatus = normalizeAttendanceStatus(raw.attendanceStatus || raw.attendance);
  const sticker = normalizeSticker(raw.sticker);

  if (!name) {
    throw new Error("Nama wajib diisi.");
  }

  if (!msg) {
    throw new Error("Ucapan wajib diisi.");
  }

  if (!sticker) {
    throw new Error(STICKER_REQUIRED_MESSAGE);
  }

  return { name, msg, attendanceStatus, sticker };
}

export function normalizeAttendanceStatus(value) {
  const normalized = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");

  if (!normalized) {
    return "belum_konfirmasi";
  }

  if (
    normalized === "insyaallah" ||
    normalized === "insya_allah" ||
    normalized === "belum_pasti" ||
    normalized === "belum pasti"
  ) {
    return "masih_diusahakan";
  }

  if (!ATTENDANCE_OPTIONS.includes(normalized)) {
    throw new Error("Konfirmasi kehadiran tidak valid.");
  }

  return normalized;
}

export function normalizeSticker(value) {
  const normalized = String(value || "").trim();
  if (!normalized) {
    return null;
  }

  if (!STICKER_OPTIONS.includes(normalized)) {
    throw new Error("Sticker yang dipilih tidak valid.");
  }

  return normalized;
}

function mapWish(row) {
  return {
    id: row.id,
    name: row.name,
    msg: row.msg,
    attendanceStatus: normalizeAttendanceStatus(row.attendance_status),
    sticker: normalizeSticker(row.sticker),
    createdAt: row.created_at,
    photoUrl: null,
    photoName: null
  };
}

async function parseSupabaseError(response, fallbackMessage) {
  const text = await response.text();

  if (!text) {
    return fallbackMessage;
  }

  try {
    const payload = JSON.parse(text);
    return payload.message || payload.error_description || payload.error || fallbackMessage;
  } catch {
    return text;
  }
}

function translateSupabaseError(message) {
  if (MIGRATION_ERROR_PATTERNS.some((pattern) => pattern.test(String(message || "")))) {
    return SUPABASE_WISHES_MIGRATION_MESSAGE;
  }

  return message;
}

function buildBaseUrl(projectUrl) {
  return new URL(`/rest/v1/${TABLE_NAME}`, `${projectUrl.replace(/\/+$/, "")}/`).toString();
}

export function createWishesService(env = process.env) {
  const projectUrl = String(env.SUPABASE_URL || "").trim();
  const serviceRoleKey = String(env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

  if (!projectUrl || !serviceRoleKey) {
    throw new Error(SUPABASE_ENV_REQUIRED_MESSAGE);
  }

  const baseUrl = buildBaseUrl(projectUrl);
  const baseHeaders = {
    apikey: serviceRoleKey,
    authorization: `Bearer ${serviceRoleKey}`,
    accept: "application/json"
  };

  async function request(search = "", init = {}) {
    const response = await fetch(`${baseUrl}${search}`, {
      ...init,
      headers: {
        ...baseHeaders,
        ...(init.headers || {})
      }
    });

    if (!response.ok) {
      throw new Error(
        translateSupabaseError(await parseSupabaseError(response, "Supabase wishes request gagal."))
      );
    }

    if (response.status === 204) {
      return null;
    }

    const text = await response.text();
    if (!text) {
      return null;
    }

    return JSON.parse(text);
  }

  return {
    async listWishes() {
      const rows = await request("?select=id,name,msg,attendance_status,sticker,created_at&order=created_at.desc");
      return Array.isArray(rows) ? rows.map(mapWish) : [];
    },

    async listWishIds() {
      const rows = await request("?select=id");
      return new Set(Array.isArray(rows) ? rows.map((row) => row.id).filter(Boolean) : []);
    },

    async createWish(rawWish = {}) {
      const payload = normalizeWishPayload(rawWish);
      const body = {
        name: payload.name,
        msg: payload.msg,
        attendance_status: payload.attendanceStatus,
        sticker: payload.sticker
      };

      if (rawWish.id) {
        body.id = rawWish.id;
      }

      if (rawWish.createdAt) {
        body.created_at = rawWish.createdAt;
      }

      const rows = await request("?select=id,name,msg,attendance_status,sticker,created_at", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          prefer: "return=representation"
        },
        body: JSON.stringify(body)
      });

      if (!Array.isArray(rows) || !rows[0]) {
        throw new Error("Supabase tidak mengembalikan data wish yang baru dibuat.");
      }

      return mapWish(rows[0]);
    },

    async deleteAllWishes() {
      await request("?id=not.is.null", {
        method: "DELETE",
        headers: {
          prefer: "return=minimal"
        }
      });
    }
  };
}

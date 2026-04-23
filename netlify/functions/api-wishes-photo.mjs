import { getStore } from "@netlify/blobs";
import { PHOTOS_STORE_NAME } from "../lib/wishes.mjs";

export default async (_request, context) => {
  try {
    const photoKey = Array.isArray(context.params?.key)
      ? context.params.key[0]
      : context.params?.key;

    if (!photoKey) {
      return new Response("Foto tidak ditemukan.", { status: 404 });
    }

    const photosStore = getStore(PHOTOS_STORE_NAME);
    const [data, metadataEntry] = await Promise.all([
      photosStore.get(photoKey, { type: "arrayBuffer" }),
      photosStore.getMetadata(photoKey)
    ]);

    if (!data || !metadataEntry) {
      return new Response("Foto tidak ditemukan.", { status: 404 });
    }

    const headers = new Headers();
    headers.set("content-type", metadataEntry.metadata?.type || "application/octet-stream");
    headers.set("cache-control", "public, max-age=31536000, immutable");
    if (metadataEntry.metadata?.originalName) {
      headers.set("content-disposition", `inline; filename="${metadataEntry.metadata.originalName}"`);
    }

    return new Response(data, {
      status: 200,
      headers
    });
  } catch (error) {
    console.error("Netlify photo function error:", error);
    return new Response("Foto gagal dimuat.", { status: 500 });
  }
};

export const config = {
  path: "/api/wishes/photos/:key"
};

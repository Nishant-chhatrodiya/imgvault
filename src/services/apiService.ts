import { env } from "@/config/env";
import { type GalleryItem, type UploadPayload } from "@/types/photo";

type ApiListResponse = GalleryItem[] | { data?: GalleryItem[] };
type ApiSaveResponse = GalleryItem | { data?: GalleryItem };

function requireApiBaseUrl(): string {
  if (!env.hasApiBaseUrl) {
    throw new Error("Backend API is not configured. Set EXPO_PUBLIC_API_BASE_URL.");
  }

  return env.apiBaseUrl.replace(/\/$/, "");
}

function toGalleryItem(item: Partial<GalleryItem> & { _id?: string; imageUrl?: string }): GalleryItem {
  return {
    id: String(item.id ?? item._id ?? `${Date.now()}`),
    imageUrl: item.imageUrl ?? "",
    date: item.date ?? new Date().toISOString(),
    device: item.device ?? "Unknown device",
    location: item.location ?? "Unavailable",
    originalSize: item.originalSize ?? 0,
    compressedSize: item.compressedSize ?? 0
  };
}

function hasListDataField(value: ApiListResponse): value is { data?: GalleryItem[] } {
  return typeof value === "object" && value !== null && !Array.isArray(value) && "data" in value;
}

function hasSaveDataField(value: ApiSaveResponse): value is { data?: GalleryItem } {
  return typeof value === "object" && value !== null && !Array.isArray(value) && "data" in value;
}

export async function getImages(): Promise<GalleryItem[]> {
  const baseUrl = requireApiBaseUrl();
  const timestamp = Date.now();
  const response = await fetch(`${baseUrl}/api/images?ts=${timestamp}`, {
    headers: {
      Accept: "application/json",
      "Cache-Control": "no-cache",
      "Pragma": "no-cache"
    }
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || "Failed to fetch gallery images.");
  }

  const body = await response.json();
  const rawList = body.data && Array.isArray(body.data) ? body.data : Array.isArray(body) ? body : [];
  return rawList
    .map(toGalleryItem)
    .filter((item: GalleryItem) => typeof item.imageUrl === "string" && item.imageUrl.trim().startsWith("http"));
}

export async function saveImage(payload: UploadPayload): Promise<GalleryItem> {
  const baseUrl = requireApiBaseUrl();
  const response = await fetch(`${baseUrl}/api/images`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || "Failed to save image metadata.");
  }

  const body = (await response.json()) as ApiSaveResponse;
  const item: Partial<GalleryItem> & { _id?: string; imageUrl?: string } = Array.isArray(body)
    ? body[0] ?? {}
    : hasSaveDataField(body)
      ? body.data ?? {}
      : body;

  return toGalleryItem(item);
}

export const fetchGalleryImages = getImages;
export const saveImageRecord = saveImage;
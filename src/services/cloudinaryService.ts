import { env } from "@/config/env";

type CloudinaryResponse = {
  secure_url: string;
};

function guessMimeType(uri: string): string {
  if (uri.toLowerCase().endsWith(".png")) return "image/png";
  if (uri.toLowerCase().endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

export async function uploadImageToCloudinary(uri: string): Promise<string> {
  const CLOUDINARY_CLOUD_NAME = "dncppcl1l";
  const CLOUDINARY_UPLOAD_PRESET = "imgvault";

  const formData = new FormData();
  formData.append(
    "file",
    {
      uri,
      type: guessMimeType(uri),
      name: `mini-photo-vault-${Date.now()}.jpg`
    } as never
  );
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
    method: "POST",
    body: formData
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || "Cloudinary upload failed.");
  }

  const data = (await response.json()) as CloudinaryResponse;
  if (!data.secure_url) {
    throw new Error("Cloudinary response did not include a secure URL.");
  }

  return data.secure_url;
}

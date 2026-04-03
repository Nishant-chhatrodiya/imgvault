const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim() ?? "";
const cloudinaryCloudName = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim() ?? "";
const cloudinaryUploadPreset = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET?.trim() ?? "";

export const env = {
  apiBaseUrl,
  cloudinaryCloudName,
  cloudinaryUploadPreset,
  hasApiBaseUrl: apiBaseUrl.length > 0,
  hasCloudinaryConfig: cloudinaryCloudName.length > 0 && cloudinaryUploadPreset.length > 0
};

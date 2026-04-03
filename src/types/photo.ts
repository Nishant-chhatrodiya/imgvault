export type GalleryItem = {
  id: string;
  imageUrl: string;
  date: string;
  device: string;
  location: string;
  originalSize: number;
  compressedSize: number;
};

export type UploadPayload = {
  imageUrl: string;
  date: string;
  device: string;
  location: string;
  originalSize: number;
  compressedSize: number;
};

export type ExifData = {
  date: string;
  device: string;
  latitude: string;
  longitude: string;
};
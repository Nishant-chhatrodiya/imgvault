export type HomeStackParamList = {
  Home: undefined;
  Camera: undefined;
  Preview: {
    imageUri: string;
  };
};

export type GalleryStackParamList = {
  GalleryMain: undefined;
  PhotoDetail: {
    id: string;
    imageUrl: string;
    date: string;
    device: string;
    location: string;
    originalSize: number;
    compressedSize: number;
  };
};

export type TabParamList = {
  HomeTab: undefined;
  GalleryTab: undefined;
};
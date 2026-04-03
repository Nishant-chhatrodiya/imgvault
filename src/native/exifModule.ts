import { NativeModules, Platform } from "react-native";

import { type ExifData } from "@/types/photo";

interface ExifModuleSpec {
  getExifData(imagePath: string): Promise<ExifData>;
}

const nativeModule = NativeModules.ExifModule as ExifModuleSpec | undefined;

const emptyExifData: ExifData = {
  date: "",
  device: "",
  latitude: "",
  longitude: ""
};

export async function getExifData(imagePath: string): Promise<ExifData> {
  if (Platform.OS !== "android" || !nativeModule?.getExifData) {
    return emptyExifData;
  }

  const result = await nativeModule.getExifData(imagePath);
  return {
    date: result?.date ?? "",
    device: result?.device ?? "",
    latitude: result?.latitude ?? "",
    longitude: result?.longitude ?? ""
  };
}
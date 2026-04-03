import * as ImageManipulator from "expo-image-manipulator";

export async function compressImage(uri: string, quality = 0.5): Promise<string> {
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 800 } }],
    {
      compress: quality,
      format: ImageManipulator.SaveFormat.JPEG
    }
  );

  return result.uri;
}
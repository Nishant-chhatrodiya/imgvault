import { useCallback, useEffect, useRef, useState } from "react";
import { DeviceEventEmitter } from "react-native";

import { getImages } from "@/services/apiService";
import { type GalleryItem } from "@/types/photo";

export function useGallery() {
  const [images, setImages] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);

  const loadImages = useCallback(async (flushStale = false) => {
    setError(null);

    if (flushStale) {
      setImages([]);
      setLoading(true);
    } else if (!hasLoadedRef.current) {
      setLoading(true);
    }

    try {
      const nextImages = await getImages();
      setImages(nextImages);
      hasLoadedRef.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load gallery.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await loadImages(false);
  }, [loadImages]);

  // Instantly listen for successful uploads bypassing component navigation states
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener("onImageUploaded", () => {
      loadImages(true);
    });
    return () => sub.remove();
  }, [loadImages]);

  return {
    images,
    loading,
    refreshing,
    error,
    loadImages,
    refresh
  };
}
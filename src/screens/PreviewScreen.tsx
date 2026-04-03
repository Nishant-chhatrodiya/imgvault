import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  DeviceEventEmitter,
  Dimensions,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import * as Location from "expo-location";

import { type HomeStackParamList } from "@/navigation/types";
import { compressImage } from "@/utils/imageUtils";
import { formatBytes, getFileSizeInBytes } from "@/utils/sizeUtils";
import { getExifData } from "@/native/exifModule";
import { uploadImageToCloudinary } from "@/services/cloudinaryService";
import { saveImage } from "@/services/apiService";
import { type ExifData } from "@/types/photo";

// ─── Constants ────────────────────────────────────────────────────────────────
const LIME = "#E8FF47";
const BG = "#0A0A0A";
const CARD_BG = "#141414";
const { width: SCREEN_W } = Dimensions.get("window");

type Props = NativeStackScreenProps<HomeStackParamList, "Preview">;
type UploadStatus = "idle" | "uploading" | "success" | "error";

// ─── Subcomponents ────────────────────────────────────────────────────────────

function MonoLabel({ children, color = "rgba(255,255,255,0.38)", size = 9 }: {
  children: string;
  color?: string;
  size?: number;
}) {
  return (
    <Text style={[styles.monoLabel, { color, fontSize: size }]}>
      {children}
    </Text>
  );
}

function StatValue({ children, lime = false }: {
  children: string;
  lime?: boolean;
}) {
  return (
    <Text style={[styles.statValue, lime && { color: LIME }]}>
      {children}
    </Text>
  );
}

// Thin animated progress bar for upload
function UploadProgressBar({ progress }: { progress: number }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: progress,
      duration: 280,
      useNativeDriver: false,
    }).start();
  }, [progress, anim]);

  const widthInterp = anim.interpolate({
    inputRange: [0, 100],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={styles.progressTrack}>
      <Animated.View style={[styles.progressFill, { width: widthInterp }]} />
    </View>
  );
}

// ─── Compression Section ─────────────────────────────────────────────────────
function CompressionSection({
  originalSize,
  compressedSize,
  quality,
}: {
  originalSize: number | null;
  compressedSize: number | null;
  quality: number;
}) {
  const savings =
    originalSize && compressedSize && originalSize > 0
      ? Math.round(((originalSize - compressedSize) / originalSize) * 100)
      : null;

  return (
    <View style={styles.sectionBlock}>
      <MonoLabel color={LIME} size={9}>COMPRESSION</MonoLabel>

      <View style={styles.compressionRow}>
        {/* Original */}
        <View style={styles.statBox}>
          <MonoLabel>ORIGINAL</MonoLabel>
          <StatValue>
            {originalSize !== null ? formatBytes(originalSize) : "—"}
          </StatValue>
        </View>

        {/* Arrow */}
        <Text style={styles.arrowGlyph}>→</Text>

        {/* Compressed */}
        <View style={styles.statBox}>
          <MonoLabel>COMPRESSED</MonoLabel>
          <StatValue lime>
            {compressedSize !== null ? formatBytes(compressedSize) : "—"}
          </StatValue>
        </View>
      </View>

      {savings !== null && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            💾 {savings}% smaller at {Math.round(quality * 100)}% quality
          </Text>
        </View>
      )}

      {savings === null && (
        <View style={[styles.badge, styles.badgeMuted]}>
          <Text style={[styles.badgeText, { color: "rgba(255,255,255,0.3)" }]}>
            Compressing...
          </Text>
        </View>
      )}
    </View>
  );
}

// ─── EXIF Section ─────────────────────────────────────────────────────────────
function ExifSection({ exif, loading }: { exif: ExifData | null; loading: boolean }) {
  const hasAny = exif && (exif.date || exif.device || exif.latitude || exif.longitude);

  const rows: { label: string; value: string }[] = exif
    ? [
        { label: "TIME", value: exif.date || "—" },
        { label: "DEVICE", value: exif.device || "—" },
        { label: "LAT", value: exif.latitude || "—" },
        { label: "LONG", value: exif.longitude || "—" },
      ]
    : [];

  return (
    <View style={[styles.sectionBlock, styles.exifBlock]}>
      <MonoLabel color={LIME} size={9}>EXIF DATA</MonoLabel>

      {loading ? (
        <ActivityIndicator size="small" color={LIME} style={{ marginTop: 10 }} />
      ) : hasAny ? (
        <View style={styles.exifRows}>
          {rows.map((row) => (
            <View key={row.label} style={styles.exifRow}>
              <Text style={styles.exifRowLabel}>{row.label}</Text>
              <Text style={styles.exifRowValue} numberOfLines={1} ellipsizeMode="tail">
                {row.value}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.noExif}>No EXIF available</Text>
      )}
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export function PreviewScreen({ route }: Props) {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { imageUri } = route.params;

  // Upload pipeline state
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Toast state
  const toastAnim = useRef(new Animated.Value(0)).current;
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showToast = (type: "success" | "error", message: string, duration: number, callback?: () => void) => {
    setToast({ type, message });
    toastAnim.setValue(0);
    Animated.sequence([
      Animated.spring(toastAnim, {
        toValue: 1,
        useNativeDriver: true,
        speed: 14,
        bounciness: 4,
      }),
      Animated.delay(duration),
      Animated.timing(toastAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      })
    ]).start(({ finished }) => {
      if (finished) {
        setToast(null);
        if (callback) callback();
      }
    });
  };

  // Pre-computed data
  const [originalSize, setOriginalSize] = useState<number | null>(null);
  const [compressedSize, setCompressedSize] = useState<number | null>(null);
  const [compressedUri, setCompressedUri] = useState<string | null>(null);
  const [exif, setExif] = useState<ExifData | null>(null);
  const [exifLoading, setExifLoading] = useState(true);

  const QUALITY = 0.5;

  // Pre-fetch everything on mount so stats are visible immediately
  useEffect(() => {
    let cancelled = false;

    async function prefetch() {
      try {
        const [origSize, exifData, compressed] = await Promise.all([
          getFileSizeInBytes(imageUri),
          getExifData(imageUri),
          compressImage(imageUri, QUALITY),
        ]);
        if (cancelled) return;

        setOriginalSize(origSize);
        setExif(exifData);
        setExifLoading(false);

        const cSize = await getFileSizeInBytes(compressed);
        if (cancelled) return;
        setCompressedSize(cSize);
        setCompressedUri(compressed);
      } catch (e) {
        if (!cancelled) {
          setExifLoading(false);
          console.warn("[PreviewScreen] Prefetch error:", e);
        }
      }
    }

    void prefetch();
    return () => { cancelled = true; };
  }, [imageUri]);

  // ── Handlers
  const handleRetake = () => {
    if (status === "uploading") return;
    navigation.goBack();
  };

  const handleUpload = async () => {
    if (status === "uploading") return;

    setStatus("uploading");
    setErrorMessage(null);
    setUploadProgress(10);

    let isSuccess = false;

    try {
      // Location
      setUploadProgress(15);
      let locStatus = (await Location.getForegroundPermissionsAsync()).status;
      if (locStatus !== "granted") {
        const { status: req } = await Location.requestForegroundPermissionsAsync();
        locStatus = req;
      }

      let deviceLocation: Location.LocationObject | null = null;
      if (locStatus === "granted") {
        try {
          deviceLocation = await Promise.race([
            Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error("Timeout")), 8000)
            ),
          ]);
        } catch {
          // non-fatal, continue without GPS
        }
      }

      setUploadProgress(30);

      // Use pre-fetched data if available, otherwise re-fetch
      const finalOriginalSize =
        originalSize ?? (await getFileSizeInBytes(imageUri));
      const finalExif = exif ?? (await getExifData(imageUri));
      const finalCompressedUri =
        compressedUri ?? (await compressImage(imageUri, QUALITY));

      setUploadProgress(50);

      const finalCompressedSize =
        compressedSize ?? (await getFileSizeInBytes(finalCompressedUri));

      let location = "Unavailable";
      if (deviceLocation) {
        location = `${deviceLocation.coords.latitude.toFixed(5)}, ${deviceLocation.coords.longitude.toFixed(5)}`;
      } else if (finalExif.latitude && finalExif.longitude) {
        location = `${finalExif.latitude}, ${finalExif.longitude}`;
      }

      setUploadProgress(65);

      const imageUrl = await uploadImageToCloudinary(finalCompressedUri);
      setUploadProgress(85);

      await saveImage({
        imageUrl,
        date: finalExif.date || new Date().toISOString(),
        device: finalExif.device || "Unknown device",
        location,
        originalSize: finalOriginalSize,
        compressedSize: finalCompressedSize,
      });

      setUploadProgress(100);
      DeviceEventEmitter.emit("onImageUploaded");
      setStatus("success");
      isSuccess = true;
    } catch (error) {
      setStatus("error");
      setErrorMessage(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      if (!isSuccess && status !== "error") {
        setStatus("error");
        setErrorMessage("Upload was interrupted. Please retry.");
      }
    }

    if (isSuccess) {
      showToast("success", "Photo uploaded successfully!", 2500, () => {
        navigation.reset({ index: 0, routes: [{ name: "Home" }] });
      });
    } else {
      showToast("error", "Upload failed. Please try again.", 3000);
    }
  };

  const isUploading = status === "uploading";
  const paddingTop = Math.max(insets.top, 52);
  const paddingBottom = Math.max(insets.bottom, 20);

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingTop, paddingBottom }]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* ── Back button ───────────────────────────────── */}
        <Pressable
          style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.65 }]}
          onPress={handleRetake}
          hitSlop={12}
        >
          <Text style={styles.backArrow}>←</Text>
          <Text style={styles.backLabel}>RETAKE</Text>
        </Pressable>

        {/* ── Square photo ──────────────────────────────── */}
        <View style={styles.photoWrapper}>
          <Image
            source={{ uri: imageUri }}
            style={styles.photo}
            resizeMode="cover"
          />
        </View>

        {/* ── Info card ─────────────────────────────────── */}
        <View style={styles.card}>

          {/* Upload progress bar (appears inside card when uploading) */}
          {isUploading && (
            <View style={styles.progressWrap}>
              <Text style={styles.progressLabel}>
                UPLOADING {Math.round(uploadProgress)}%
              </Text>
              <UploadProgressBar progress={uploadProgress} />
            </View>
          )}

          {/* Success banner */}
          {status === "success" && (
            <View style={styles.successBanner}>
              <Text style={styles.successText}>✓  Saved to vault</Text>
            </View>
          )}

          {/* Error banner */}
          {status === "error" && errorMessage && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>✕  {errorMessage}</Text>
            </View>
          )}

          {/* Two-column info row */}
          <View style={styles.infoRow}>
            <CompressionSection
              originalSize={originalSize}
              compressedSize={compressedSize}
              quality={QUALITY}
            />
            <View style={styles.divider} />
            <ExifSection exif={exif} loading={exifLoading} />
          </View>
        </View>
      </ScrollView>

      {/* ── Action bar (fixed to bottom) ──────────────── */}
      <View style={[styles.actionBar, { paddingBottom }]}>
        {/* RETAKE */}
        <Pressable
          style={({ pressed }) => [
            styles.btnRetake,
            pressed && { opacity: 0.75 },
            isUploading && styles.btnDisabled,
          ]}
          onPress={handleRetake}
          disabled={isUploading}
        >
          <Text style={styles.btnRetakeText}>RETAKE</Text>
        </Pressable>

        {/* UPLOAD */}
        <Pressable
          style={({ pressed }) => [
            styles.btnUpload,
            pressed && { opacity: 0.85 },
            isUploading && styles.btnDisabled,
          ]}
          onPress={() => void handleUpload()}
          disabled={isUploading || status === "success"}
        >
          {isUploading ? (
            <ActivityIndicator size="small" color={BG} />
          ) : (
            <Text style={styles.btnUploadText}>
              {status === "success" ? "UPLOADED ✓" : "UPLOAD"}
            </Text>
          )}
        </Pressable>
      </View>

      {/* ── Toast Overlay ───────────────────────────────── */}
      {toast && (
        <Animated.View
          style={[
            styles.toastWrapper,
            {
              paddingBottom: Math.max(insets.bottom, 20) + 70, // Clear the action bar
              transform: [
                {
                  translateY: toastAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [50, 0],
                  }),
                },
              ],
              opacity: toastAnim,
            },
          ]}
          pointerEvents="none"
        >
          <View
            style={[
              styles.toastContent,
              { backgroundColor: toast.type === "success" ? "#58D7A4" : "#FF4757" },
            ]}
          >
            <Text style={styles.toastText}>{toast.message}</Text>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BG,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 120, // space for fixed action bar
  },

  // Back button
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  backArrow: {
    fontSize: 20,
    color: LIME,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    lineHeight: 22,
  },
  backLabel: {
    fontSize: 11,
    color: LIME,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    letterSpacing: 2,
    fontWeight: "700",
  },

  // Photo
  photoWrapper: {
    width: SCREEN_W,
    height: SCREEN_W,
    backgroundColor: "#111",
  },
  photo: {
    width: SCREEN_W,
    height: SCREEN_W,
  },

  // Card
  card: {
    backgroundColor: CARD_BG,
    borderTopWidth: 1,
    borderTopColor: `rgba(232,255,71,0.15)`,
    paddingTop: 4,
  },

  // Progress
  progressWrap: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 4,
    gap: 6,
  },
  progressLabel: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 10,
    letterSpacing: 2,
    color: LIME,
    fontWeight: "700",
  },
  progressTrack: {
    height: 2,
    backgroundColor: "rgba(232,255,71,0.18)",
    borderRadius: 1,
    overflow: "hidden",
  },
  progressFill: {
    height: 2,
    backgroundColor: LIME,
    borderRadius: 1,
  },

  // Success / error banners (inside card)
  successBanner: {
    marginHorizontal: 20,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: "rgba(88,215,164,0.12)",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(88,215,164,0.22)",
  },
  successText: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 12,
    color: "#58D7A4",
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  errorBanner: {
    marginHorizontal: 20,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: "rgba(255,71,87,0.12)",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255,71,87,0.24)",
  },
  errorText: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 12,
    color: "#FF4757",
    fontWeight: "700",
    letterSpacing: 0.5,
  },

  // Two-column info row
  infoRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 10,
    gap: 0,
  },

  // Each section block
  sectionBlock: {
    flex: 1,
    gap: 10,
  },
  exifBlock: {
    paddingLeft: 16,
  },

  // Vertical divider between sections
  divider: {
    width: 1,
    backgroundColor: "rgba(255,255,255,0.07)",
    marginHorizontal: 16,
    alignSelf: "stretch",
  },

  // Compression
  compressionRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    flexWrap: "nowrap",
  },
  statBox: {
    gap: 3,
    flexShrink: 1,
  },
  monoLabel: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 9,
    fontWeight: "600",
    letterSpacing: 1,
    color: "rgba(255,255,255,0.38)",
  },
  statValue: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: -0.3,
  },
  arrowGlyph: {
    fontSize: 14,
    color: "rgba(255,255,255,0.2)",
    paddingBottom: 3,
  },

  // Badge
  badge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(232,255,71,0.1)",
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "rgba(232,255,71,0.2)",
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeMuted: {
    backgroundColor: "rgba(255,255,255,0.04)",
    borderColor: "rgba(255,255,255,0.08)",
  },
  badgeText: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 10,
    color: LIME,
    fontWeight: "700",
    letterSpacing: 0.3,
  },

  // EXIF
  exifRows: {
    gap: 8,
  },
  exifRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 6,
  },
  exifRowLabel: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 9,
    color: "rgba(255,255,255,0.35)",
    letterSpacing: 1,
    fontWeight: "600",
    paddingTop: 2,
    flexShrink: 0,
  },
  exifRowValue: {
    fontSize: 12,
    color: "#FFFFFF",
    fontWeight: "500",
    flex: 1,
    textAlign: "right",
  },
  noExif: {
    fontSize: 12,
    color: "rgba(255,255,255,0.28)",
    fontStyle: "italic",
    marginTop: 4,
  },

  // Action bar
  actionBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 14,
    backgroundColor: CARD_BG,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.06)",
  },
  btnRetake: {
    flex: 1,
    height: 52,
    borderRadius: 24,
    backgroundColor: "#1A1A1A",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  btnRetakeText: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: 1.5,
  },
  btnUpload: {
    flex: 1,
    height: 52,
    borderRadius: 24,
    backgroundColor: LIME,
    alignItems: "center",
    justifyContent: "center",
  },
  btnUploadText: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 13,
    fontWeight: "800",
    color: BG,
    letterSpacing: 1.5,
  },
  btnDisabled: {
    opacity: 0.55,
  },

  // Toast
  toastWrapper: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 100,
  },
  toastContent: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 6,
  },
  toastText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "bold",
    textAlign: "center",
  },
});
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CameraView, useCameraPermissions, FlashMode } from "expo-camera";
import {
  useFocusEffect,
  useIsFocused,
  useNavigation,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { EmptyState } from "@/components/EmptyState";
import { Loader } from "@/components/Loader";
import { useGallery } from "@/hooks/useGallery";
import { type HomeStackParamList } from "@/navigation/types";

const LIME = "#E8FF47";
const SHUTTER_SIZE = 72;
const SHUTTER_INNER = 52;
const THUMB_SIZE = 48;

// ─── SVG-style inline icons via View ─────────────────────────────────────────

function FlashIcon({ active }: { active: boolean }) {
  return (
    <View style={{ width: 20, height: 20, alignItems: "center", justifyContent: "center" }}>
      {/* Lightning bolt via rotated rect */}
      <View
        style={{
          width: 8,
          height: 14,
          borderTopWidth: 1.5,
          borderRightWidth: 1.5,
          borderBottomWidth: 1.5,
          borderLeftWidth: 1.5,
          borderColor: active ? LIME : "#fff",
          transform: [{ rotate: "15deg" }],
        }}
      />
      <View
        style={{
          position: "absolute",
          width: 6,
          height: 2,
          backgroundColor: active ? LIME : "#fff",
          top: 9,
          left: 10,
          transform: [{ rotate: "15deg" }],
        }}
      />
    </View>
  );
}

function FlipIcon() {
  return (
    <View style={{ width: 20, height: 20, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{
          width: 16,
          height: 11,
          borderWidth: 1.5,
          borderColor: "#fff",
          borderRadius: 2,
        }}
      />
      <View
        style={{
          width: 10,
          height: 2,
          backgroundColor: "#fff",
          position: "absolute",
          top: 2,
        }}
      />
    </View>
  );
}

// ─── Corner bracket viewfinder ────────────────────────────────────────────────
function ViewfinderBrackets() {
  const size = 22;
  const thickness = 2;

  const corners: any[] = [
    { top: 0, left: 0, borderTopWidth: thickness, borderLeftWidth: thickness },
    { top: 0, right: 0, borderTopWidth: thickness, borderRightWidth: thickness },
    { bottom: 0, left: 0, borderBottomWidth: thickness, borderLeftWidth: thickness },
    { bottom: 0, right: 0, borderBottomWidth: thickness, borderRightWidth: thickness },
  ];

  return (
    <View style={styles.viewfinderContainer} pointerEvents="none">
      {corners.map((corner, i) => (
        <View
          key={i}
          style={[
            {
              position: "absolute",
              width: size,
              height: size,
              borderColor: LIME,
            },
            corner,
          ]}
        />
      ))}
    </View>
  );
}

// ─── Shutter button ───────────────────────────────────────────────────────────
function ShutterButton({
  onPress,
  disabled,
}: {
  onPress: () => void;
  disabled: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handleIn = () =>
    Animated.spring(scale, {
      toValue: 0.9,
      useNativeDriver: true,
      speed: 30,
      bounciness: 4,
    }).start();

  const handleOut = () =>
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 22,
      bounciness: 6,
    }).start();

  return (
    <Pressable
      onPress={onPress}
      onPressIn={handleIn}
      onPressOut={handleOut}
      disabled={disabled}
      style={{ alignItems: "center", justifyContent: "center" }}
    >
      <Animated.View
        style={[styles.shutterOuterBorder, { transform: [{ scale }] }]}
      >
        <View style={styles.shutterGap}>
          <View style={styles.shutterCore} />
        </View>
      </Animated.View>
    </Pressable>
  );
}

// ─── Thin animated progress bar ───────────────────────────────────────────────
function ProgressBar({ progress }: { progress: number }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: progress,
      duration: 300,
      useNativeDriver: false,
      easing: Easing.out(Easing.quad),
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

// ─── Main CameraScreen ────────────────────────────────────────────────────────
type UploadState =
  | { type: "idle" }
  | { type: "capturing" }
  | { type: "uploading"; progress: number }
  | { type: "error"; message: string };

export function CameraScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<HomeStackParamList>>();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();

  const cameraRef = useRef<any>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [facing, setFacing] = useState<"front" | "back">("back");
  const [flash, setFlash] = useState<FlashMode>("off");
  const [uploadState, setUploadState] = useState<UploadState>({ type: "idle" });

  const { images, loadImages } = useGallery();
  const lastThumb = images.length > 0 ? images[0].imageUrl : null;

  useFocusEffect(
    useCallback(() => {
      setUploadState({ type: "idle" });
      setIsCameraReady(false);
      loadImages();
    }, [loadImages])
  );

  const capturePhoto = async () => {
    if (!cameraRef.current || !isCameraReady) return;
    if (uploadState.type === "capturing" || uploadState.type === "uploading") return;

    setUploadState({ type: "capturing" });
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 1,
        exif: true,
      });
      if (photo?.uri) {
        setUploadState({ type: "idle" });
        navigation.navigate("Preview", { imageUri: photo.uri });
      } else {
        setUploadState({ type: "error", message: "Failed to capture photo." });
      }
    } catch (e) {
      setUploadState({
        type: "error",
        message: e instanceof Error ? e.message : "Capture failed.",
      });
    }
  };

  const toggleFlash = () => {
    setFlash((prev) => (prev === "off" ? "on" : "off"));
  };

  const toggleFacing = () => {
    setFacing((prev) => (prev === "back" ? "front" : "back"));
  };

  // ── Permission states
  if (!permission) {
    return (
      <View style={styles.rootDark}>
        <Loader label="Preparing camera..." />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.rootDark}>
        <EmptyState
          title="Camera access needed"
          subtitle="Grant camera permission to use the vault camera."
          actionLabel="Allow Camera"
          onAction={() => void requestPermission()}
        />
      </View>
    );
  }

  const isCapturing = uploadState.type === "capturing";
  const isUploading = uploadState.type === "uploading";
  const isError = uploadState.type === "error";
  const isDisabled = isCapturing || isUploading;

  const paddingTop = Math.max(insets.top, 16);
  const paddingBottom = Math.max(insets.bottom, 16);

  return (
    <View style={styles.root}>
      {/* ── Camera ──────────────────────────────────────────── */}
      {isFocused ? (
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing={facing}
          flash={flash}
          mode="picture"
          onCameraReady={() => setIsCameraReady(true)}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "#000" }]} />
      )}

      {/* ── Top overlay bar ───────────────────────────────── */}
      <View style={[styles.topBar, { height: 90 + paddingTop, paddingTop }]}>
        {/* Back button */}
        <Pressable
          style={({ pressed }) => [
            styles.circleButton,
            pressed && { opacity: 0.7 },
          ]}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backArrow}>←</Text>
        </Pressable>

        {/* Centered title */}
        <Text style={styles.topTitle}>VAULT CAPTURE</Text>

        {/* Right spacer (mirrors back button width) */}
        <View style={styles.circleButton} />
      </View>

      {/* ── Viewfinder brackets ───────────────────────────── */}
      <ViewfinderBrackets />

      {/* ── Right-side control column ─────────────────────── */}
      <View style={[styles.rightControls, { top: 90 + paddingTop + 24 }]}>
        <Pressable
          style={({ pressed }) => [
            styles.circleButton,
            pressed && { opacity: 0.7 },
          ]}
          onPress={toggleFlash}
        >
          <FlashIcon active={flash === "on"} />
        </Pressable>
        <Pressable
          style={({ pressed }) => [
            styles.circleButton,
            pressed && { opacity: 0.7 },
          ]}
          onPress={toggleFacing}
        >
          <FlipIcon />
        </Pressable>
      </View>

      {/* ── Capturing label ───────────────────────────────── */}
      {isCapturing && (
        <View style={styles.capturingAnchor} pointerEvents="none">
          <Text style={styles.capturingText}>CAPTURING...</Text>
        </View>
      )}

      {/* ── Upload progress bar ───────────────────────────── */}
      {isUploading && uploadState.type === "uploading" && (
        <View style={styles.uploadBannerWrap} pointerEvents="none">
          <Text style={styles.uploadBannerText}>
            UPLOADING TO CLOUDINARY {Math.round(uploadState.progress)}%
          </Text>
          <ProgressBar progress={uploadState.progress} />
        </View>
      )}

      {/* ── Error banner ──────────────────────────────────── */}
      {isError && uploadState.type === "error" && (
        <Pressable
          style={styles.errorBanner}
          onPress={() => setUploadState({ type: "idle" })}
        >
          <Text style={styles.errorBannerText}>
            ✕  {uploadState.message}
          </Text>
        </Pressable>
      )}

      {/* ── Bottom bar ────────────────────────────────────── */}
      <View style={[styles.bottomBar, { paddingBottom }]}>
        {/* Gallery thumbnail */}
        <Pressable
          style={styles.thumbButton}
          onPress={() => {
            const parent = navigation.getParent?.();
            if (parent) parent.navigate("GalleryTab");
          }}
        >
          {lastThumb ? (
            <Image
              source={{ uri: lastThumb }}
              style={styles.thumb}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.thumbFallback} />
          )}
        </Pressable>

        {/* Shutter */}
        <ShutterButton onPress={capturePhoto} disabled={isDisabled} />

        {/* Timer / mode placeholder */}
        <Pressable style={styles.modeButton}>
          <Text style={styles.modeText}>1×</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#000",
  },
  rootDark: {
    flex: 1,
    backgroundColor: "#0A0A0A",
    justifyContent: "center",
  },

  // Top bar
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    backgroundColor: "rgba(0,0,0,0.55)",
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  topTitle: {
    fontFamily: "monospace",
    fontSize: 13,
    letterSpacing: 3,
    color: LIME,
    fontWeight: "700",
    textAlign: "center",
  },
  backArrow: {
    fontSize: 20,
    color: "#FFFFFF",
    lineHeight: 22,
  },
  circleButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },

  // Right controls
  rightControls: {
    position: "absolute",
    right: 16,
    zIndex: 15,
    gap: 12,
  },

  // Viewfinder
  viewfinderContainer: {
    position: "absolute",
    top: "32%",
    left: 44,
    right: 44,
    bottom: "28%",
    zIndex: 8,
  },

  // Capturing label
  capturingAnchor: {
    position: "absolute",
    bottom: 160,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 25,
  },
  capturingText: {
    fontFamily: "monospace",
    fontSize: 11,
    letterSpacing: 3,
    color: LIME,
    fontWeight: "700",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },

  // Upload progress
  uploadBannerWrap: {
    position: "absolute",
    bottom: 148,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    zIndex: 25,
    gap: 6,
  },
  uploadBannerText: {
    fontFamily: "monospace",
    fontSize: 10,
    letterSpacing: 1.5,
    color: LIME,
    fontWeight: "700",
  },
  progressTrack: {
    width: "100%",
    height: 2,
    backgroundColor: "rgba(232,255,71,0.2)",
    borderRadius: 1,
    overflow: "hidden",
  },
  progressFill: {
    height: 2,
    backgroundColor: LIME,
    borderRadius: 1,
  },

  // Error banner
  errorBanner: {
    position: "absolute",
    bottom: 148,
    left: 16,
    right: 16,
    backgroundColor: "rgba(255,71,87,0.9)",
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    zIndex: 25,
  },
  errorBannerText: {
    fontFamily: "monospace",
    fontSize: 12,
    color: "#fff",
    fontWeight: "700",
    letterSpacing: 0.5,
  },

  // Bottom bar
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 140,
    backgroundColor: "rgba(0,0,0,0.6)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 36,
    zIndex: 20,
  },

  // Shutter
  shutterOuterBorder: {
    width: SHUTTER_SIZE + 10,
    height: SHUTTER_SIZE + 10,
    borderRadius: (SHUTTER_SIZE + 10) / 2,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterGap: {
    width: SHUTTER_SIZE + 2,
    height: SHUTTER_SIZE + 2,
    borderRadius: (SHUTTER_SIZE + 2) / 2,
    borderWidth: 4,
    borderColor: LIME,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  shutterCore: {
    width: SHUTTER_INNER,
    height: SHUTTER_INNER,
    borderRadius: SHUTTER_INNER / 2,
    backgroundColor: LIME,
  },

  // Thumb
  thumbButton: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: 8,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.25)",
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
  },
  thumbFallback: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    backgroundColor: "rgba(255,255,255,0.08)",
  },

  // Mode button
  modeButton: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },
  modeText: {
    fontFamily: "monospace",
    fontSize: 14,
    color: "#FFFFFF",
    fontWeight: "700",
  },
});

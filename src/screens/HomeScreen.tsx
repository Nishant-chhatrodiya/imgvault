import React, { useCallback, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CameraView, useCameraPermissions } from "expo-camera";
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

const { width: SCREEN_W } = Dimensions.get("window");

const LIME = "#E8FF47";
const SHUTTER_SIZE = 72;
const SHUTTER_INNER = 56;
const THUMB_SIZE = 48;

// ─── Shutter Button ───────────────────────────────────────────────────────────
function ShutterButton({
  onPress,
  disabled,
}: {
  onPress: () => void;
  disabled?: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handleIn = () => {
    Animated.spring(scale, {
      toValue: 0.91,
      useNativeDriver: true,
      speed: 30,
      bounciness: 4,
    }).start();
  };

  const handleOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 24,
      bounciness: 6,
    }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      onPressIn={handleIn}
      onPressOut={handleOut}
      disabled={disabled}
      style={styles.shutterWrapper}
    >
      <Animated.View style={[styles.shutterOuterBorder, { transform: [{ scale }] }]}>
        {/* 4px gap via padding, then white ring via border */}
        <View style={styles.shutterGap}>
          <View style={styles.shutterInner} />
        </View>
      </Animated.View>
    </Pressable>
  );
}

// ─── Corner Brackets ─────────────────────────────────────────────────────────
function ViewfinderBrackets() {
  const size = 22;
  const thickness = 2;
  const color = LIME;

  const corners = [
    { top: 0, left: 0, borderTopWidth: thickness, borderLeftWidth: thickness },
    { top: 0, right: 0, borderTopWidth: thickness, borderRightWidth: thickness },
    { bottom: 0, left: 0, borderBottomWidth: thickness, borderLeftWidth: thickness },
    { bottom: 0, right: 0, borderBottomWidth: thickness, borderRightWidth: thickness },
  ];

  return (
    <View style={styles.viewfinderOuter} pointerEvents="none">
      {corners.map((corner, i) => (
        <View
          key={i}
          style={[
            styles.cornerBase,
            { width: size, height: size, borderColor: color },
            corner,
          ]}
        />
      ))}
    </View>
  );
}

// ─── HomeScreen ───────────────────────────────────────────────────────────────
export function HomeScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<HomeStackParamList>>();
  const cameraRef = useRef<any>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [isCapturing, setIsCapturing] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [activeTab, setActiveTab] = useState<"capture" | "gallery">("capture");
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const { images, loadImages } = useGallery();

  // Last gallery thumbnail
  const lastThumb = images.length > 0 ? images[0].imageUrl : null;

  useFocusEffect(
    useCallback(() => {
      setIsCapturing(false);
      loadImages();
    }, [loadImages])
  );

  const capturePhoto = async () => {
    if (!cameraRef.current || isCapturing || !isCameraReady) return;
    setIsCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 1,
        exif: true,
      });
      if (photo?.uri) {
        navigation.navigate("Preview", { imageUri: photo.uri });
      }
    } catch (e) {
      console.warn("Camera capture failed", e);
    } finally {
      setIsCapturing(false);
    }
  };

  // ── Permission loading
  if (!permission) {
    return (
      <View style={styles.fullCenter}>
        <Loader label="Preparing camera..." />
      </View>
    );
  }

  // ── Permission denied
  if (!permission.granted) {
    return (
      <View style={styles.fullCenter}>
        <EmptyState
          title="Camera access needed"
          subtitle="Grant camera permission to use Mini Photo Vault."
          actionLabel="Allow Camera"
          onAction={() => void requestPermission()}
        />
      </View>
    );
  }

  const paddingBottom = Math.max(insets.bottom, 16);
  const paddingTop = Math.max(insets.top, 16);

  return (
    <View style={styles.root}>
      {/* ── Camera fills everything ────────────────────────────── */}
      {isFocused ? (
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="back"
          mode="picture"
          onCameraReady={() => setIsCameraReady(true)}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "#000" }]} />
      )}

      {/* ── Top scrim ─────────────────────────────────────────── */}
      <View
        style={[styles.topScrim, { paddingTop }]}
        pointerEvents="box-none"
      >
        <View style={styles.topContent} pointerEvents="none">
          {/* Tiny label */}
          <Text style={styles.vaultLabel}>MINI PHOTO VAULT</Text>
          {/* Hero heading */}
          <Text style={styles.heroHeading}>Capture & Store</Text>
          {/* Muted subtitle */}
          <Text style={styles.heroSubtitle}>Compress. Upload. Secure.</Text>
        </View>
      </View>

      {/* ── Viewfinder brackets ───────────────────────────────── */}
      <ViewfinderBrackets />

      {/* ── Capturing feedback ────────────────────────────────── */}
      {isCapturing && (
        <View style={styles.capturingBanner} pointerEvents="none">
          <Text style={styles.capturingText}>CAPTURING...</Text>
        </View>
      )}

      {/* ── Bottom overlay bar ────────────────────────────────── */}
      <View
        style={[styles.bottomBar, { paddingBottom }]}
      >
        {/* Gallery thumb */}
        <Pressable
          style={styles.thumbContainer}
          onPress={() => {
            setActiveTab("gallery");
            // Navigate to gallery tab via parent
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
        <ShutterButton
          onPress={capturePhoto}
          disabled={isCapturing || !isCameraReady}
        />

        {/* Right spacer / flash placeholder */}
        <View style={styles.rightSpacer} />
      </View>

      {/* ── Bottom nav bar ────────────────────────────────────── */}
      <View style={[styles.bottomNav, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        {/* Capture tab */}
        <Pressable
          style={styles.navTab}
          onPress={() => setActiveTab("capture")}
        >
          <Feather
            name="camera"
            size={22}
            color={activeTab === "capture" ? LIME : "rgba(255,255,255,0.35)"}
            style={{ marginBottom: 4 }}
          />
          <Text
            style={[
              styles.navLabel,
              activeTab === "capture" && styles.navLabelActive,
            ]}
          >
            Capture
          </Text>
        </Pressable>

        {/* Gallery tab */}
        <Pressable
          style={styles.navTab}
          onPress={() => {
            setActiveTab("gallery");
            const parent = navigation.getParent?.();
            if (parent) parent.navigate("GalleryTab");
          }}
        >
          <Feather
            name="grid"
            size={22}
            color={activeTab === "gallery" ? LIME : "rgba(255,255,255,0.35)"}
            style={{ marginBottom: 4 }}
          />
          <Text
            style={[
              styles.navLabel,
              activeTab === "gallery" && styles.navLabelActive,
            ]}
          >
            Gallery
          </Text>
        </Pressable>
      </View>

      {/* ── Bottom scrim behind bars ──────────────────────────── */}
      {/* Visual scrim at bottom is the bottomBar bg itself */}
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0A0A0A",
  },
  fullCenter: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: "#0A0A0A",
  },

  // Top scrim
  topScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    backgroundColor: "rgba(0,0,0,0.35)",
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  topContent: {
    gap: 4,
  },
  vaultLabel: {
    fontFamily: "monospace",
    fontSize: 11,
    letterSpacing: 4,
    color: LIME,
    fontWeight: "600",
    marginBottom: 6,
    marginTop: 4,
  },
  heroHeading: {
    fontSize: 36,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: -0.5,
    lineHeight: 40,
  },
  heroSubtitle: {
    fontSize: 14,
    fontWeight: "500",
    color: "rgba(255,255,255,0.5)",
    letterSpacing: 0.3,
    marginTop: 2,
  },

  // Viewfinder
  viewfinderOuter: {
    position: "absolute",
    top: "30%",
    left: 40,
    right: 40,
    bottom: "30%",
    zIndex: 8,
  },
  cornerBase: {
    position: "absolute",
    borderColor: LIME,
  },

  // Capturing feedback
  capturingBanner: {
    position: "absolute",
    bottom: 200,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 20,
  },
  capturingText: {
    fontFamily: "monospace",
    fontSize: 12,
    letterSpacing: 3,
    color: LIME,
    fontWeight: "700",
  },

  // Bottom overlay bar
  bottomBar: {
    position: "absolute",
    bottom: 60, // sits above the nav bar
    left: 0,
    right: 0,
    height: 120,
    backgroundColor: "rgba(0,0,0,0.6)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 32,
    zIndex: 15,
  },

  // Shutter
  shutterWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  shutterOuterBorder: {
    width: SHUTTER_SIZE + 12,
    height: SHUTTER_SIZE + 12,
    borderRadius: (SHUTTER_SIZE + 12) / 2,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  shutterGap: {
    width: SHUTTER_SIZE + 4,
    height: SHUTTER_SIZE + 4,
    borderRadius: (SHUTTER_SIZE + 4) / 2,
    backgroundColor: "transparent",
    borderWidth: 4,
    borderColor: LIME,
    alignItems: "center",
    justifyContent: "center",
  },
  shutterInner: {
    width: SHUTTER_INNER,
    height: SHUTTER_INNER,
    borderRadius: SHUTTER_INNER / 2,
    backgroundColor: "#FFFFFF",
  },

  // Gallery thumbnail
  thumbContainer: {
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
  rightSpacer: {
    width: THUMB_SIZE,
  },

  // Bottom nav
  bottomNav: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 60,
    backgroundColor: "#0A0A0A",
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.06)",
    zIndex: 20,
  },
  navTab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingTop: 6,
  },
  navLabel: {
    fontFamily: "monospace",
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 1,
    color: "rgba(255,255,255,0.35)",
    textTransform: "uppercase",
  },
  navLabelActive: {
    color: LIME,
  },
});
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { useGallery } from "@/hooks/useGallery";
import { type GalleryItem } from "@/types/photo";
import { type GalleryStackParamList } from "@/navigation/types";

const LIME = "#E8FF47";
const BG = "#0A0A0A";
const { width: SCREEN_W } = Dimensions.get("window");

const GRID_GAP = 2;
const TILE_SIZE = (SCREEN_W - GRID_GAP) / 2; // 2 columns + 1 gap between

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(raw: string): string {
  if (!raw) return "";
  // Handle "YYYY:MM:DD HH:MM:SS" (EXIF format)
  const fixed = raw.replace(/^(\d{4}):(\d{2}):(\d{2})/, "$1-$2-$3");
  const d = new Date(fixed);
  if (isNaN(d.getTime())) return raw.slice(0, 10);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" });
}

// ─── Grid tile ────────────────────────────────────────────────────────────────
function GalleryTile({
  item,
  onPress,
}: {
  item: GalleryItem;
  onPress: () => void;
}) {
  const [imgState, setImgState] = useState<"loading" | "ready" | "error">("loading");
  const dateLabel = formatDate(item.date);
  const deviceLabel = item.device && item.device !== "Unknown device" ? item.device : null;

  return (
    <Pressable
      style={styles.tile}
      onPress={onPress}
      android_ripple={{ color: "rgba(232,255,71,0.12)" }}
    >
      {/* Image */}
      <Image
        source={{ uri: item.imageUrl }}
        style={styles.tileImage}
        resizeMode="cover"
        onLoad={() => setImgState("ready")}
        onError={() => setImgState("error")}
      />

      {/* Loading shimmer overlay */}
      {imgState === "loading" && (
        <View style={styles.tileOverlayFull}>
          <ActivityIndicator size="small" color={LIME} />
        </View>
      )}

      {/* Error overlay */}
      {imgState === "error" && (
        <View style={[styles.tileOverlayFull, styles.tileError]}>
          <Text style={styles.tileErrorGlyph}>✕</Text>
        </View>
      )}

      {/* Date badge — top right */}
      {dateLabel !== "" && imgState === "ready" && (
        <View style={styles.dateBadge}>
          <Text style={styles.dateBadgeText}>{dateLabel}</Text>
        </View>
      )}

      {/* Device strip — bottom */}
      {deviceLabel && imgState === "ready" && (
        <View style={styles.bottomStrip}>
          <Text style={styles.bottomStripText} numberOfLines={1}>
            {deviceLabel}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────
function EmptyVault() {
  return (
    <View style={styles.emptyContainer}>
      {/* Camera SVG built from Views */}
      <View style={styles.cameraIcon}>
        <View style={styles.cameraBody}>
          <View style={styles.cameraLens} />
        </View>
        <View style={styles.cameraHump} />
      </View>
      <Text style={styles.emptyHeading}>VAULT IS EMPTY</Text>
      <Text style={styles.emptySubtitle}>
        Tap Capture to add your first photo
      </Text>
    </View>
  );
}

// ─── Error state ──────────────────────────────────────────────────────────────
function GalleryError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <View style={styles.emptyContainer}>
      <Text style={styles.errorHeading}>COULD NOT LOAD VAULT</Text>
      <Text style={styles.errorMessage}>{message}</Text>
      <Pressable
        style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.75 }]}
        onPress={onRetry}
      >
        <Text style={styles.retryBtnText}>RETRY</Text>
      </Pressable>
    </View>
  );
}

// ─── Loading state ─────────────────────────────────────────────────────────────
function GalleryLoader() {
  return (
    <View style={styles.emptyContainer}>
      <ActivityIndicator size="large" color={LIME} />
      <Text style={styles.loadingText}>LOADING VAULT…</Text>
    </View>
  );
}

// ─── Header ───────────────────────────────────────────────────────────────────
function GalleryHeader({ count }: { count: number }) {
  return (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        <Text style={styles.headerLabel}>BULL AGRITECH</Text>
        <Text style={styles.headerTitle}>PHOTO VAULT</Text>
      </View>
      <View style={styles.countBadge}>
        <Text style={styles.countText}>{count} PHOTOS</Text>
      </View>
    </View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────
export function GalleryScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<GalleryStackParamList>>();
  const { images, loading, refreshing, error, loadImages, refresh } =
    useGallery();

  useFocusEffect(
    useCallback(() => {
      loadImages(true);
    }, [loadImages])
  );

  const navigateToDetail = (item: GalleryItem) => {
    navigation.navigate("PhotoDetail", {
      id: item.id,
      imageUrl: item.imageUrl,
      date: item.date,
      device: item.device,
      location: item.location,
      originalSize: item.originalSize,
      compressedSize: item.compressedSize,
    });
  };

  // Full-screen loading (first load)
  if (loading && images.length === 0) {
    return (
      <SafeAreaView style={styles.root} edges={["top", "left", "right"]}>
        <GalleryHeader count={0} />
        <GalleryLoader />
      </SafeAreaView>
    );
  }

  // Full-screen error (no images yet)
  if (error && images.length === 0) {
    return (
      <SafeAreaView style={styles.root} edges={["top", "left", "right"]}>
        <GalleryHeader count={0} />
        <GalleryError message={error} onRetry={() => loadImages(true)} />
      </SafeAreaView>
    );
  }

  // Empty vault
  if (!loading && images.length === 0) {
    return (
      <SafeAreaView style={styles.root} edges={["top", "left", "right"]}>
        <GalleryHeader count={0} />
        <EmptyVault />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={["top", "left", "right"]}>
      <FlatList
        data={images}
        keyExtractor={(item) => item.id}
        numColumns={2}
        ListHeaderComponent={<GalleryHeader count={images.length} />}
        columnWrapperStyle={styles.columnWrapper}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={LIME}
            colors={[LIME]}
          />
        }
        renderItem={({ item }) => (
          <GalleryTile item={item} onPress={() => navigateToDetail(item)} />
        )}
        showsVerticalScrollIndicator={false}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews={true}
        ItemSeparatorComponent={() => <View style={{ height: GRID_GAP }} />}
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BG,
  },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(232,255,71,0.12)",
    backgroundColor: BG,
  },
  headerLeft: {
    gap: 3,
  },
  headerLabel: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 10,
    letterSpacing: 4,
    color: LIME,
    fontWeight: "600",
  },
  headerTitle: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: 2,
    color: "#FFFFFF",
  },
  countBadge: {
    backgroundColor: "rgba(232,255,71,0.1)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "rgba(232,255,71,0.2)",
  },
  countText: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 10,
    color: LIME,
    fontWeight: "700",
    letterSpacing: 1,
  },

  // Grid
  listContent: {
    paddingBottom: 24,
    gap: GRID_GAP,
  },
  columnWrapper: {
    gap: GRID_GAP,
  },

  // Tile
  tile: {
    width: TILE_SIZE,
    height: TILE_SIZE,
    backgroundColor: "#1A1A1A",
    overflow: "hidden",
  },
  tileImage: {
    width: "100%",
    height: "100%",
  },
  tileOverlayFull: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#1A1A1A",
    alignItems: "center",
    justifyContent: "center",
  },
  tileError: {
    backgroundColor: "#111",
  },
  tileErrorGlyph: {
    fontSize: 18,
    color: "rgba(255,255,255,0.2)",
  },

  // Date badge
  dateBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  dateBadgeText: {
    fontSize: 8,
    color: "#FFFFFF",
    fontWeight: "600",
    letterSpacing: 0.3,
  },

  // Device strip
  bottomStrip: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0,0,0,0.72)",
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  bottomStripText: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 8,
    color: LIME,
    letterSpacing: 0.3,
  },

  // Empty / loading / error shared centering
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 12,
  },
  emptyHeading: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 16,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: 2,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 13,
    color: "rgba(255,255,255,0.4)",
    textAlign: "center",
    lineHeight: 20,
  },

  // Camera icon (View-drawn)
  cameraIcon: {
    alignItems: "center",
    marginBottom: 4,
  },
  cameraBody: {
    width: 48,
    height: 34,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  cameraLens: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.2)",
  },
  cameraHump: {
    position: "absolute",
    top: -8,
    left: 8,
    width: 10,
    height: 8,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    borderWidth: 2,
    borderBottomWidth: 0,
    borderColor: "rgba(255,255,255,0.2)",
  },

  // Error filled state
  errorHeading: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 14,
    fontWeight: "800",
    color: "#FF4757",
    letterSpacing: 1.5,
    textAlign: "center",
  },
  errorMessage: {
    fontSize: 13,
    color: "rgba(255,255,255,0.4)",
    textAlign: "center",
    lineHeight: 20,
  },
  retryBtn: {
    marginTop: 8,
    borderWidth: 1.5,
    borderColor: LIME,
    borderRadius: 999,
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  retryBtnText: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 12,
    color: LIME,
    fontWeight: "700",
    letterSpacing: 2,
  },

  // Loading
  loadingText: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 11,
    color: "rgba(232,255,71,0.5)",
    letterSpacing: 2,
    fontWeight: "600",
  },
});
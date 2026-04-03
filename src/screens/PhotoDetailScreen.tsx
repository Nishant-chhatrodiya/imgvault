import React from "react";
import {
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

import { type GalleryStackParamList } from "@/navigation/types";
import { formatBytes } from "@/utils/sizeUtils";

const LIME = "#E8FF47";
const BG = "#0A0A0A";
const { width: SCREEN_W } = Dimensions.get("window");

type Props = NativeStackScreenProps<GalleryStackParamList, "PhotoDetail">;

function formatDate(raw: string): string {
  if (!raw) return "—";
  const fixed = raw.replace(/^(\d{4}):(\d{2}):(\d{2})/, "$1-$2-$3");
  const d = new Date(fixed);
  return isNaN(d.getTime()) ? raw : d.toLocaleString();
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

export function PhotoDetailScreen({ route }: Props) {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { imageUrl, date, device, location, originalSize, compressedSize } =
    route.params;

  const savings =
    originalSize > 0
      ? Math.round(((originalSize - compressedSize) / originalSize) * 100)
      : 0;

  const paddingTop = Math.max(insets.top, 48);
  const paddingBottom = Math.max(insets.bottom, 16);

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop, paddingBottom }]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Back */}
        <Pressable
          style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.65 }]}
          onPress={() => navigation.goBack()}
          hitSlop={12}
        >
          <Text style={styles.backArrow}>←</Text>
          <Text style={styles.backLabel}>GALLERY</Text>
        </Pressable>

        {/* Full-width image */}
        <View style={styles.imageWrapper}>
          <Image
            source={{ uri: imageUrl }}
            style={styles.image}
            resizeMode="cover"
          />
        </View>

        {/* Details card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>PHOTO DETAILS</Text>

          {/* Compression highlight row */}
          <View style={styles.compressionRow}>
            <View style={styles.compressionBox}>
              <Text style={styles.compLabel}>ORIGINAL</Text>
              <Text style={styles.compValue}>{formatBytes(originalSize)}</Text>
            </View>
            <Text style={styles.compArrow}>→</Text>
            <View style={styles.compressionBox}>
              <Text style={styles.compLabel}>STORED</Text>
              <Text style={[styles.compValue, { color: LIME }]}>
                {formatBytes(compressedSize)}
              </Text>
            </View>
            {savings > 0 && (
              <View style={styles.savingsBadge}>
                <Text style={styles.savingsText}>−{savings}%</Text>
              </View>
            )}
          </View>

          {/* Divider */}
          <View style={styles.divider} />

          {/* EXIF rows */}
          <View style={styles.infoBlock}>
            <Text style={styles.sectionLabel}>EXIF DATA</Text>
            <InfoRow label="CAPTURED" value={formatDate(date)} />
            <InfoRow label="DEVICE" value={device || "—"} />
            <InfoRow label="LOCATION" value={location || "—"} />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  content: { paddingBottom: 40 },

  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  backArrow: {
    fontSize: 20,
    color: LIME,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    lineHeight: 22,
  },
  backLabel: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 11,
    color: LIME,
    fontWeight: "700",
    letterSpacing: 2,
  },

  imageWrapper: {
    width: SCREEN_W,
    height: SCREEN_W,
    backgroundColor: "#111",
  },
  image: { width: SCREEN_W, height: SCREEN_W },

  card: {
    backgroundColor: "#141414",
    borderTopWidth: 1,
    borderTopColor: "rgba(232,255,71,0.15)",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 8,
    gap: 16,
  },
  cardTitle: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 3,
    color: LIME,
  },

  // Compression row
  compressionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  compressionBox: { gap: 3 },
  compLabel: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 9,
    letterSpacing: 1,
    color: "rgba(255,255,255,0.38)",
    fontWeight: "600",
  },
  compValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: -0.3,
  },
  compArrow: {
    fontSize: 14,
    color: "rgba(255,255,255,0.2)",
    paddingTop: 14,
  },
  savingsBadge: {
    marginLeft: "auto",
    backgroundColor: "rgba(232,255,71,0.1)",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "rgba(232,255,71,0.2)",
  },
  savingsText: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 12,
    color: LIME,
    fontWeight: "700",
  },

  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.06)",
  },

  infoBlock: { gap: 12, paddingBottom: 8 },
  sectionLabel: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 9,
    letterSpacing: 3,
    color: LIME,
    fontWeight: "700",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  infoLabel: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 9,
    color: "rgba(255,255,255,0.35)",
    letterSpacing: 1,
    fontWeight: "600",
    paddingTop: 2,
    flexShrink: 0,
  },
  infoValue: {
    fontSize: 13,
    color: "#FFFFFF",
    fontWeight: "500",
    flex: 1,
    textAlign: "right",
  },
});

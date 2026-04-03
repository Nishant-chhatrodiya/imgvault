import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { type GalleryStackParamList } from "@/navigation/types";
import { GalleryScreen } from "@/screens/GalleryScreen";
import { PhotoDetailScreen } from "@/screens/PhotoDetailScreen";

const Stack = createNativeStackNavigator<GalleryStackParamList>();

export function GalleryStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="GalleryMain" component={GalleryScreen} />
      <Stack.Screen
        name="PhotoDetail"
        component={PhotoDetailScreen}
        options={{ animation: "slide_from_right" }}
      />
    </Stack.Navigator>
  );
}

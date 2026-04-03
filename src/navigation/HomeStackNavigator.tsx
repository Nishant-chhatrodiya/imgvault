import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { colors } from "@/constants/theme";
import { type HomeStackParamList } from "@/navigation/types";
import { CameraScreen } from "@/screens/CameraScreen";
import { HomeScreen } from "@/screens/HomeScreen";
import { PreviewScreen } from "@/screens/PreviewScreen";

const Stack = createNativeStackNavigator<HomeStackParamList>();

export function HomeStackNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Home"
      screenOptions={{
        headerStyle: { backgroundColor: colors.backgroundAlt },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background }
      }}
    >
      <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Camera" component={CameraScreen} options={{ headerShown: false, animation: "slide_from_bottom" }} />
      <Stack.Screen
        name="Preview"
        component={PreviewScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}
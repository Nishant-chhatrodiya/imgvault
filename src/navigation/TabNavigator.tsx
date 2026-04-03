import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";

import { type TabParamList } from "@/navigation/types";
import { GalleryStackNavigator } from "@/navigation/GalleryStackNavigator";
import { HomeStackNavigator } from "@/navigation/HomeStackNavigator";

const Tab = createBottomTabNavigator<TabParamList>();

export function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        // Each screen renders its own custom bottom bar — hide the built-in one
        tabBarStyle: { display: "none" },
      }}
    >
      <Tab.Screen name="HomeTab" component={HomeStackNavigator} />
      <Tab.Screen name="GalleryTab" component={GalleryStackNavigator} />
    </Tab.Navigator>
  );
}
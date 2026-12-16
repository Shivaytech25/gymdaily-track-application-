import React from "react";
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { COLORS } from "../constants/theme";

const FEATURE_ICONS = {
  steps: require("../assets/images/icons/steps.png"),
  calories: require("../assets/images/icons/calories.png"),
  workout: require("../assets/images/icons/workout.png"),
  sleep: require("../assets/images/icons/sleep.png"),
  water: require("../assets/images/icons/water.png"),
  weight: require("../assets/images/icons/weight.png"),
  progress: require("../assets/images/icons/progress.png"),
  settings: require("../assets/images/icons/settings.png"),
} as const;

export type FeatureIconName = keyof typeof FEATURE_ICONS;

interface FeatureIconProps {
  name: FeatureIconName;
  size?: number;
  containerSize?: number;
  bare?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Renders a NexFit-branded feature icon inside a high-contrast charcoal badge. */
export function FeatureIcon({
  name,
  size = 22,
  containerSize = 38,
  bare = false,
  style,
}: FeatureIconProps) {
  const icon = (
    <Image
      source={FEATURE_ICONS[name]}
      style={{ width: size, height: size }}
      resizeMode="contain"
      accessibilityLabel={`${name} icon`}
    />
  );

  if (bare) {
    return <View style={style}>{icon}</View>;
  }

  return (
    <View
      style={[
        styles.badge,
        {
          width: containerSize,
          height: containerSize,
          borderRadius: Math.round(containerSize * 0.32),
        },
        style,
      ]}
    >
      {icon}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
});

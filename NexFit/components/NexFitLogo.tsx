import React from "react";
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { COLORS, RADIUS } from "../constants/theme";

const LOGO_FULL = require("../assets/images/nexfit-logo.png");
const LOGO_EMBLEM = require("../assets/images/nexfit-emblem.png");
const LOGO_ICON = require("../assets/images/icon.png");

export type NexFitLogoVariant = "full" | "emblem" | "icon";

interface NexFitLogoProps {
  variant?: NexFitLogoVariant;
  size?: number;
  withContainer?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Displays the official NexFit emblem, full logo, or compact app icon. */
export function NexFitLogo({
  variant = "emblem",
  size = 44,
  withContainer = false,
  style,
}: NexFitLogoProps) {
  const source =
    variant === "full"
      ? LOGO_FULL
      : variant === "icon"
        ? LOGO_ICON
        : LOGO_EMBLEM;

  // Preserve the natural aspect ratio of each NexFit asset.
  const dimensions =
    variant === "full"
      ? { width: size, height: Math.round(size * 0.81) }
      : { width: size, height: size };

  const image = (
    <Image
      source={source}
      style={[
        dimensions,
        variant === "icon" && styles.roundedIcon,
      ]}
      resizeMode="contain"
      accessibilityLabel="NexFit logo"
    />
  );

  if (!withContainer) {
    return <View style={style}>{image}</View>;
  }

  return (
    <View
      style={[
        styles.container,
        {
          width: size + 18,
          height: size + 18,
          borderRadius: RADIUS.lg,
        },
        style,
      ]}
    >
      {image}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  roundedIcon: {
    borderRadius: 12,
  },
});

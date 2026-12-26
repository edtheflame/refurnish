import { HTML_RENDER_DEFAULT_FONTS, htmlRenderTheme } from "@t3tools/shared/htmlRender";
import { useAtomMount } from "@effect/atom-react";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { useSyncExternalStore } from "react";

import { appearanceFontStack } from "../appearanceFonts";
import { useServerConfigs } from "../state/entities";
import { previewEnvironment } from "../state/preview";
import {
  getStandardThemeColors,
  getThemeColorsForMode,
  getThemeDefinition,
  resolveThemeHalf,
  subscribeToCustomThemes,
  themeColorToHex,
  type ThemeAppearance,
  type ThemeHalves,
  type ThemePreference,
} from "../themePalette";
import { subscribeThemeCss } from "../themeCss";
import { useClientSettings } from "./useSettings";
import { useRenderedAppearance, useTheme } from "./useTheme";

function resolveActiveThemeColors(
  theme: ThemePreference,
  halves: ThemeHalves | null,
  appearance: ThemeAppearance,
) {
  const definition = getThemeDefinition(resolveThemeHalf(theme, halves, appearance));
  return definition === null
    ? getStandardThemeColors(appearance)
    : (getThemeColorsForMode(definition, appearance) ?? definition.colors);
}

export function useHtmlRenderTheme() {
  const { theme, themeHalves } = useTheme();
  const resolvedTheme = useRenderedAppearance();
  // Custom and published palettes can be edited in place, under an unchanged preference.
  const colors = useSyncExternalStore(
    subscribeToCustomThemes,
    () => resolveActiveThemeColors(theme, themeHalves, resolvedTheme),
    () => getStandardThemeColors(resolvedTheme),
  );
  // A theme's CSS can mix its canvas with another color or make it transparent.
  // A sandboxed page cannot inherit that CSS. Send the applied tokens on first paint
  // and whenever the stylesheet changes, even if the selected palette stays the same.
  const background = useSyncExternalStore(
    subscribeThemeCss,
    () => getComputedStyle(document.documentElement).getPropertyValue("--background").trim(),
    () => "",
  );
  const foreground = useSyncExternalStore(
    subscribeThemeCss,
    () => getComputedStyle(document.documentElement).getPropertyValue("--foreground").trim(),
    () => "",
  );
  const sans = useClientSettings((settings) => settings.fontFamilySans);
  const mono = useClientSettings((settings) => settings.fontFamilyCode);
  const applied = {
    ...colors,
    canvas: background && CSS.supports("color", background) ? background : colors.canvas,
    text: foreground && CSS.supports("color", foreground) ? foreground : colors.text,
  };
  return htmlRenderTheme(
    Object.fromEntries(
      Object.entries(applied).map(([role, color]) => [role, themeColorToHex(color) ?? color]),
    ) as typeof colors,
    resolvedTheme,
    {
      sans: appearanceFontStack(sans, HTML_RENDER_DEFAULT_FONTS.sans),
      mono: appearanceFontStack(mono, HTML_RENDER_DEFAULT_FONTS.mono),
    },
  );
}

export function useThreadHtmlPreviewTheme(threadRef: ScopedThreadRef) {
  const theme = useHtmlRenderTheme();
  const config = useServerConfigs().get(threadRef.environmentId);
  useAtomMount(
    previewEnvironment.htmlPreviewTheme(
      config?.environment.capabilities.htmlPreviewTheme === true ? threadRef : null,
      theme,
    ),
  );
}

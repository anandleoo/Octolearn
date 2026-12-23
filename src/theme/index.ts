import { useColorScheme } from 'react-native';

/**
 * One accent colour (sky blue, the "хөх тэнгэр" of the brand) for everything interactive.
 * Gold is only for rewards (XP, streak, trophies); green and red only mean right and wrong.
 * The voxel world has its own palettes in `theme/world.ts`, so the scenery can be colourful
 * while the screens around it stay quiet.
 *
 * Every text/background pair below meets WCAG AA (4.5:1) for normal text:
 * - `accent` with `onAccent` text, and `accent` as text on `bg` / `accentSoft`;
 * - `success` / `danger` as text on `bg`; `rewardText` on `bg` and `rewardSoft`.
 * In dark mode the accent is light, so `onAccent` turns dark (light-blue button, ink text).
 * `onAccent` is also the text/icon colour on solid `success` and `danger` fills.
 */
const light = {
  bg: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceAlt: '#F3F5F9',
  text: '#141820',
  textMuted: '#5D6675',
  border: '#E2E6ED',
  accent: '#1F64E0',
  accentSoft: '#E8F0FE',
  onAccent: '#FFFFFF',
  success: '#12804D',
  successSoft: '#E2F4EA',
  danger: '#D93036',
  dangerSoft: '#FDECEC',
  /** Bright gold for reward icons and fills. Too light for text: use `rewardText` for words. */
  reward: '#F2A20C',
  rewardText: '#8F5400',
  rewardSoft: '#FFF3D6',
  locked: '#ECEFF3',
  lockedIcon: '#97A0AF',
  video: '#0B0D12',
  shadow: '#0F1726',
};

const dark: typeof light = {
  bg: '#0E1116',
  surface: '#161A21',
  surfaceAlt: '#1E232C',
  text: '#EEF1F6',
  textMuted: '#A3ACBA',
  border: '#2A303B',
  accent: '#6F9BFF',
  accentSoft: '#1B2740',
  onAccent: '#0B1220',
  success: '#3DD68C',
  successSoft: '#12291F',
  danger: '#FF6B6B',
  dangerSoft: '#3A1D20',
  reward: '#FFB938',
  rewardText: '#FFC966',
  rewardSoft: '#33270F',
  locked: '#252A33',
  lockedIcon: '#697386',
  video: '#000000',
  shadow: '#000000',
};

export type Colors = typeof light;
export type ColorName = keyof Colors;

export function useTheme() {
  const isDark = useColorScheme() === 'dark';
  return { colors: isDark ? dark : light, isDark };
}

/** Palettes by name, for code that is not a component (tests, the config check). */
export const palettes = { light, dark } as const;

/** Very light shadow, used only for things that float (the tab bar, the world's labels). */
export function cardShadow(color: string, strength = 1) {
  return {
    shadowColor: color,
    shadowOpacity: 0.08 * strength,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3 * strength,
  } as const;
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

/** Minimum size of anything tappable (≥ 48dp / 44pt). */
export const HIT = 48;

/** Nunito supports Mongolian Cyrillic including Ү and Ө. Loaded in the root layout. */
export const fonts = {
  regular: 'Nunito_400Regular',
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  heavy: 'Nunito_800ExtraBold',
} as const;

export const typography = {
  display: { fontFamily: fonts.heavy, fontSize: 30, lineHeight: 38 },
  title: { fontFamily: fonts.heavy, fontSize: 22, lineHeight: 30 },
  heading: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 26 },
  body: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24 },
  caption: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
  overline: { fontFamily: fonts.heavy, fontSize: 12, lineHeight: 16, letterSpacing: 1 },
} as const;

export type TextVariant = keyof typeof typography;

/** Shared spring/timing settings so every animation in the app has the same feel. */
export const motion = {
  // Damping is high on purpose: these settle quickly with almost no overshoot (low bounce).
  spring: { damping: 26, stiffness: 260, mass: 0.8 },
  softSpring: { damping: 28, stiffness: 170, mass: 1 },
  fast: 160,
  base: 280,
} as const;

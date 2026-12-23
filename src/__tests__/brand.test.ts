import appConfig from '../../app.json';

import { BRAND } from '@/config/brand';
import { palettes } from '@/theme';

/**
 * app.json is read by Expo at build time, so it repeats a few facts the app's code also knows.
 * These checks fail as soon as the two drift apart.
 */
describe('app.json agrees with the code', () => {
  const { expo } = appConfig;

  it('uses the brand name and deep-link scheme', () => {
    expect(expo.name).toBe(BRAND.name);
    expect(expo.web.name).toBe(BRAND.name);
    expect(expo.web.shortName).toBe(BRAND.name);
    expect(expo.scheme).toBe(BRAND.scheme);
  });

  it('uses the theme colours for the icon, splash and browser', () => {
    expect(expo.android.adaptiveIcon.backgroundColor).toBe(palettes.light.accent);
    expect(expo.web.themeColor).toBe(palettes.light.accent);
    expect(expo.web.backgroundColor).toBe(palettes.light.bg);
    const splash = expo.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen');
    const options = Array.isArray(splash) ? (splash[1] as { backgroundColor: string; dark: { backgroundColor: string } }) : null;
    expect(options?.backgroundColor).toBe(palettes.light.bg);
    expect(options?.dark.backgroundColor).toBe(palettes.dark.bg);
  });

  it('keeps no trace of the old name', () => {
    expect(JSON.stringify(appConfig).toLowerCase()).not.toContain('octo');
  });
});

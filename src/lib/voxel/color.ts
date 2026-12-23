/** Small colour helpers for the voxel art. Colours are always 6-digit hex strings ("#RRGGBB"). */

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function toChannels(hex: string): [number, number, number] {
  if (!HEX_COLOR.test(hex)) throw new Error(`Not a #RRGGBB colour: ${hex}`);
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

function toHex(channels: readonly number[]): string {
  return `#${channels
    .map((channel) => Math.round(Math.min(255, Math.max(0, channel))).toString(16).padStart(2, '0'))
    .join('')}`.toUpperCase();
}

/**
 * Darkens (negative amount) or lightens (positive amount) a colour.
 * -0.2 keeps 80% of each channel; +0.2 moves each channel 20% of the way to white.
 */
export function shadeColor(hex: string, amount: number): string {
  const channels = toChannels(hex);
  return toHex(
    channels.map((channel) => (amount < 0 ? channel * (1 + amount) : channel + (255 - channel) * amount)),
  );
}

/** Blends two colours: weight 0 gives `from`, weight 1 gives `to`. */
export function mixColors(from: string, to: string, weight: number): string {
  const start = toChannels(from);
  const end = toChannels(to);
  return toHex(start.map((channel, index) => channel + ((end[index] ?? channel) - channel) * weight));
}

/** Perceived lightness from 0 (black) to 1 (white), with the usual weights for red, green and blue. */
export function lightness(hex: string): number {
  const [red, green, blue] = toChannels(hex);
  return (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
}

/**
 * How the three visible sides of a block are lit: the top catches the light, the front (south) side is a step
 * darker and the right (east) side darker again. Same rule for every model, so the whole world shares one sun.
 */
export const FACE_SHADE = { top: 0, front: -0.14, right: -0.28 } as const;
export type FaceSide = keyof typeof FACE_SHADE;

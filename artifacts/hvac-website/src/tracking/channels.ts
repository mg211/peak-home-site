/**
 * Channel Configuration
 * =====================
 *
 * Each paid channel gets an isolated landing page at /lp/[channel].
 * This file defines per-channel metadata, pixel IDs (read from Vite env vars
 * at build time), and the click-ID parameter name to capture.
 *
 * HOW TO ADD A NEW CHANNEL:
 * 1. Add a ChannelConfig entry below.
 * 2. Add the VITE_ env vars to .env and your hosting secrets.
 * 3. Create artifacts/hvac-website/src/pages/lp/<Channel>.tsx.
 * 4. Register the route in App.tsx.
 */

export type ChannelKey = "meta" | "pinterest" | "youtube" | "tiktok";

export interface ChannelConfig {
  key: ChannelKey;
  label: string;
  pixelEnvVar: string | null;
  clickIdParam: string | null;
  utmSource: string;
  utmMedium: string;
}

export const CHANNEL_CONFIGS: Record<ChannelKey, ChannelConfig> = {
  meta: {
    key: "meta",
    label: "Meta (Facebook/Instagram)",
    pixelEnvVar: "VITE_META_PIXEL_ID",
    clickIdParam: "fbclid",
    utmSource: "facebook",
    utmMedium: "paid_social",
  },
  pinterest: {
    key: "pinterest",
    label: "Pinterest",
    pixelEnvVar: "VITE_PINTEREST_TAG_ID",
    clickIdParam: "epik",
    utmSource: "pinterest",
    utmMedium: "paid_social",
  },
  youtube: {
    key: "youtube",
    label: "YouTube",
    pixelEnvVar: "VITE_GOOGLE_ADS_ID",
    clickIdParam: "gclid",
    utmSource: "youtube",
    utmMedium: "paid_video",
  },
  tiktok: {
    key: "tiktok",
    label: "TikTok",
    pixelEnvVar: "VITE_TIKTOK_PIXEL_ID",
    clickIdParam: "ttclid",
    utmSource: "tiktok",
    utmMedium: "paid_social",
  },
};

export function getChannelConfig(channel: string): ChannelConfig | null {
  return CHANNEL_CONFIGS[channel as ChannelKey] ?? null;
}

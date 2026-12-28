export interface DynamicIslandProfile {
  key: string;
  label: string;
  supported: boolean;
  placement: 'center';
  widthDp: number;
  heightDp: number;
  topDp: number;
  cornerRadiusDp: number;
  holeMm: number;
  xOffsetDp: number;
}

/**
 * Exact camera-cutout Dynamic Island profiles for supported Android devices.
 * Devices NOT matching a supported Dynamic Island profile return `supported: false`
 * and automatically fall back to the standard Android notification progress bar.
 */
export const DYNAMIC_ISLAND_PROFILES: DynamicIslandProfile[] = [
  { key: 'iqoo 13', label: 'iQOO 13', supported: true, placement: 'center', widthDp: 186, heightDp: 34, topDp: 11, cornerRadiusDp: 17, holeMm: 4.2, xOffsetDp: 0 },
  { key: 'i2401', label: 'iQOO 13', supported: true, placement: 'center', widthDp: 186, heightDp: 34, topDp: 11, cornerRadiusDp: 17, holeMm: 4.2, xOffsetDp: 0 },
  { key: 'iqoo 12', label: 'iQOO 12', supported: true, placement: 'center', widthDp: 184, heightDp: 34, topDp: 11, cornerRadiusDp: 17, holeMm: 4.1, xOffsetDp: 0 },
  { key: 'pixel 9 pro', label: 'Pixel 9 Pro', supported: true, placement: 'center', widthDp: 192, heightDp: 36, topDp: 13, cornerRadiusDp: 18, holeMm: 4.6, xOffsetDp: 0 },
  { key: 'pixel 9', label: 'Pixel 9', supported: true, placement: 'center', widthDp: 190, heightDp: 35, topDp: 12.5, cornerRadiusDp: 17.5, holeMm: 4.5, xOffsetDp: 0 },
  { key: 'pixel 8 pro', label: 'Pixel 8 Pro', supported: true, placement: 'center', widthDp: 188, heightDp: 35, topDp: 12, cornerRadiusDp: 17.5, holeMm: 4.4, xOffsetDp: 0 },
  { key: 'galaxy s25 ultra', label: 'Galaxy S25 Ultra', supported: true, placement: 'center', widthDp: 180, heightDp: 32, topDp: 10, cornerRadiusDp: 16, holeMm: 3.8, xOffsetDp: 0 },
  { key: 'sm-s938', label: 'Galaxy S25 Ultra', supported: true, placement: 'center', widthDp: 180, heightDp: 32, topDp: 10, cornerRadiusDp: 16, holeMm: 3.8, xOffsetDp: 0 },
  { key: 'galaxy s24 ultra', label: 'Galaxy S24 Ultra', supported: true, placement: 'center', widthDp: 182, heightDp: 32, topDp: 10, cornerRadiusDp: 16, holeMm: 3.9, xOffsetDp: 0 },
  { key: 'oneplus 13r', label: 'OnePlus 13R', supported: true, placement: 'center', widthDp: 184, heightDp: 34, topDp: 11, cornerRadiusDp: 17, holeMm: 4.1, xOffsetDp: 0 },
  { key: 'oneplus 13', label: 'OnePlus 13', supported: true, placement: 'center', widthDp: 184, heightDp: 34, topDp: 11, cornerRadiusDp: 17, holeMm: 4.1, xOffsetDp: 0 },
  { key: 'oneplus 12', label: 'OnePlus 12', supported: true, placement: 'center', widthDp: 184, heightDp: 34, topDp: 11, cornerRadiusDp: 17, holeMm: 4.1, xOffsetDp: 0 },
  { key: 'xiaomi 15', label: 'Xiaomi 15', supported: true, placement: 'center', widthDp: 182, heightDp: 33, topDp: 10.5, cornerRadiusDp: 16.5, holeMm: 4.0, xOffsetDp: 0 },
  { key: 'xiaomi 14', label: 'Xiaomi 14', supported: true, placement: 'center', widthDp: 182, heightDp: 33, topDp: 10.5, cornerRadiusDp: 16.5, holeMm: 4.0, xOffsetDp: 0 },
  { key: 'realme gt 7 pro', label: 'realme GT 7 Pro', supported: true, placement: 'center', widthDp: 188, heightDp: 35, topDp: 11.5, cornerRadiusDp: 17.5, holeMm: 4.3, xOffsetDp: 0 },
  { key: 'realme gt 6', label: 'realme GT 6', supported: true, placement: 'center', widthDp: 186, heightDp: 34, topDp: 11, cornerRadiusDp: 17, holeMm: 4.2, xOffsetDp: 0 },
  { key: 'oppo find x8 pro', label: 'OPPO Find X8 Pro', supported: true, placement: 'center', widthDp: 186, heightDp: 34, topDp: 11, cornerRadiusDp: 17, holeMm: 4.2, xOffsetDp: 0 },
  { key: 'vivo x200 pro', label: 'vivo X200 Pro', supported: true, placement: 'center', widthDp: 186, heightDp: 34, topDp: 11, cornerRadiusDp: 17, holeMm: 4.2, xOffsetDp: 0 },
  { key: 'vivo x200', label: 'vivo X200', supported: true, placement: 'center', widthDp: 184, heightDp: 33, topDp: 10.5, cornerRadiusDp: 16.5, holeMm: 4.1, xOffsetDp: 0 },
  { key: 'honor magic 7 pro', label: 'Honor Magic 7 Pro', supported: true, placement: 'center', widthDp: 196, heightDp: 36, topDp: 12, cornerRadiusDp: 18, holeMm: 4.6, xOffsetDp: 0 },
  { key: 'nothing phone (2a)', label: 'Nothing Phone (2a)', supported: true, placement: 'center', widthDp: 186, heightDp: 34, topDp: 11, cornerRadiusDp: 17, holeMm: 4.2, xOffsetDp: 0 },
];

export function resolveDynamicIslandProfile(deviceName?: string | null, model?: string | null): DynamicIslandProfile | null {
  const haystack = `${deviceName ?? ''} ${model ?? ''}`.toLowerCase();
  if (!haystack.trim()) return null;
  for (const profile of DYNAMIC_ISLAND_PROFILES) {
    if (haystack.includes(profile.key)) {
      return profile;
    }
  }
  return null;
}

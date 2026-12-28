/**
 * Maps a connected Android phone's real model / manufacturer / user-entered name
 * to its matching studio device render bundled inside /phones/.
 */
export interface PhoneModelAsset {
  key: string;
  src: string;
  label: string;
}

export function resolvePhoneModelImage(
  deviceName?: string | null,
  deviceModel?: string | null,
  manufacturer?: string | null
): PhoneModelAsset {
  const hay = `${deviceName ?? ''} ${deviceModel ?? ''} ${manufacturer ?? ''}`.toLowerCase();

  if (hay.includes('iqoo') || hay.includes('i2401') || hay.includes('i2301') || hay.includes('vivo')) {
    return { key: 'iqoo-13', src: './phones/iqoo-13.png', label: 'iQOO 13' };
  }
  if (hay.includes('pixel') || hay.includes('google')) {
    return { key: 'pixel', src: './phones/pixel.png', label: 'Google Pixel' };
  }
  if (hay.includes('redmi') || hay.includes('xiaomi') || hay.includes('poco') || hay.includes('241')) {
    return { key: 'redmi', src: './phones/redmi.png', label: 'Redmi / Xiaomi' };
  }
  if (hay.includes('galaxy') || hay.includes('samsung') || hay.includes('sm-')) {
    return { key: 'galaxy', src: './phones/galaxy.png', label: 'Samsung Galaxy' };
  }
  return { key: 'iqoo-13', src: './phones/iqoo-13.png', label: 'Android Phone' };
}

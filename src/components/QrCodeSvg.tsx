import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeSvgProps {
  value: string;
  size?: number;
}

/**
 * High-reliability QR Code:
 *  - Error correction level 'H' (30% recovery) so the center badge NEVER breaks scanning
 *  - Proper white quiet zone (margin: 2) required by ML Kit & native mobile cameras
 *  - Always high-contrast #0B1C30 on pure #FFFFFF even when desktop is in Dark Mode
 */
export const QrCodeSvg: React.FC<QrCodeSvgProps> = ({ value, size = 188 }) => {
  const [svgMarkup, setSvgMarkup] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    QRCode.toString(value, {
      type: 'svg',
      margin: 2,
      color: {
        dark: '#0B1C30',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'H',
    })
      .then((svg) => {
        if (!cancelled) setSvgMarkup(svg);
      })
      .catch(() => {
        if (!cancelled) setSvgMarkup('');
      });
    return () => {
      cancelled = true;
    };
  }, [value]);

  return (
    <div
      className="relative flex items-center justify-center rounded-lg overflow-hidden"
      style={{ width: size, height: size, backgroundColor: '#FFFFFF' }}
      aria-label="SYNERGi Shift Pairing QR Code"
    >
      {svgMarkup ? (
        <div
          className="w-full h-full [&>svg]:w-full [&>svg]:h-full"
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
      ) : (
        <div className="w-full h-full rounded-lg bg-surface-container-low animate-pulse" />
      )}
      <div
        className="absolute w-7 h-7 rounded-md shadow-md flex items-center justify-center border-2"
        style={{ backgroundColor: '#1B6871', color: '#FFFFFF', borderColor: '#FFFFFF' }}
      >
        <span className="font-headline font-bold text-[10px] tracking-tight">SS</span>
      </div>
    </div>
  );
};

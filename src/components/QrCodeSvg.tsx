import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeSvgProps {
  value: string;
  size?: number;
}

export const QrCodeSvg: React.FC<QrCodeSvgProps> = ({ value, size = 184 }) => {
  const [svgMarkup, setSvgMarkup] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    QRCode.toString(value, {
      type: 'svg',
      margin: 0,
      color: {
        dark: '#0B1C30',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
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
      className="relative flex items-center justify-center bg-surface-container"
      style={{ width: size, height: size }}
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
      <div className="absolute w-9 h-9 rounded-lg bg-primary text-on-primary shadow-md flex items-center justify-center border-2 border-surface-container">
        <span className="font-headline font-bold text-[12px] tracking-tight">SS</span>
      </div>
    </div>
  );
};

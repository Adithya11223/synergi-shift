import React, { useEffect, useState } from 'react';
import { Camera, Download, Copy, Check, X, FolderOpen } from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Original SYNERGi Shift Frosted Azure & Mint Liquid Glass pop-up card
 * that appears automatically on desktop whenever a screenshot or image is
 * captured/downloaded on the connected Android phone — with 1-click Copy & Save.
 */
export const MediaCapturePopup: React.FC = () => {
  const {
    mediaPopup,
    dismissMediaPopup,
    copyImageToClipboard,
    systemInfo,
    openDownloadFolder,
    pushToast,
  } = useSynergi();

  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    setCopied(false);
    setSaved(false);
  }, [mediaPopup?.id]);

  // Auto-dismiss after 18s (pauses while hovered so user never misses Copy/Save!)
  useEffect(() => {
    if (!mediaPopup || hovered) return;
    const t = window.setTimeout(() => {
      dismissMediaPopup();
    }, 18000);
    return () => window.clearTimeout(t);
  }, [mediaPopup, hovered, dismissMediaPopup]);

  if (!mediaPopup) return null;

  const isScreenshot = mediaPopup.kind === 'screenshot';
  const badgeLabel = isScreenshot ? 'New Screenshot' : mediaPopup.kind === 'download' ? 'Image Downloaded' : 'New Photo';

  const handleCopy = async () => {
    const port = systemInfo.serverPort || 47820;
    try {
      // Try full-resolution copy from phone first; fall back seamlessly to previewDataUrl
      let dataUrl = mediaPopup.previewDataUrl;
      if (mediaPopup.uriId > 0) {
        const qs = new URLSearchParams({
          id: String(mediaPopup.uriId),
          type: 'image',
          name: mediaPopup.name,
        });
        const res = await fetch(`http://127.0.0.1:${port}/api/phone-fs/download?${qs.toString()}`, {
          signal: AbortSignal.timeout(6000),
        });
        if (res.ok) {
          const blob = await res.blob();
          dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
        }
      }
      await copyImageToClipboard(dataUrl, `Copied ${mediaPopup.name} to clipboard!`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      await copyImageToClipboard(mediaPopup.previewDataUrl, `Copied ${mediaPopup.name} to clipboard!`);
      setCopied(true);
    }
  };

  const handleSave = async () => {
    const port = systemInfo.serverPort || 47820;
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/phone-fs/save-to-downloads`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: mediaPopup.name,
          uriId: mediaPopup.uriId,
          type: 'image',
          path: mediaPopup.path,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setSaved(true);
        pushToast(`Saved "${data.name}" → ${data.downloadDir}`, 'success');
      } else {
        throw new Error(data.error || 'Save failed');
      }
    } catch {
      // Fallback: save preview directly to disk via Electron or browser download
      const b64 = mediaPopup.previewDataUrl.split(',')[1] || '';
      if (window.synergi?.saveFileToDisk && b64) {
        await window.synergi.saveFileToDisk(mediaPopup.name, b64);
        setSaved(true);
        pushToast(`Saved ${mediaPopup.name} to default folder`, 'success');
      } else {
        pushToast('Failed to save image', 'error');
      }
    }
  };

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="fixed bottom-5 right-5 z-50 w-[332px] rounded-2xl glass-panel border border-primary/35 shadow-[0_22px_54px_rgba(11,28,48,0.20)] overflow-hidden flex flex-col transition-all duration-200"
    >
      {/* Top Mint / Azure Header Strip */}
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-surface-container/90 border-b border-outline-variant/70">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-label text-[11px] font-semibold shrink-0 ${
              isScreenshot
                ? 'bg-primary/12 text-primary'
                : 'bg-secondary-container text-on-secondary-container'
            }`}
          >
            {isScreenshot ? <Camera className="w-3 h-3" /> : <Download className="w-3 h-3" />}
            {badgeLabel}
          </span>
          <span className="font-mono text-[11px] text-on-surface-variant truncate">
            {mediaPopup.deviceName}
          </span>
        </div>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={dismissMediaPopup}
          className="w-6 h-6 rounded-full hover:bg-surface-container-low text-on-surface-variant flex items-center justify-center shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Crisp Preview Thumbnail */}
      <div className="bg-[#0B1C30]/5 p-2.5">
        <div className="w-full h-44 rounded-xl overflow-hidden bg-surface-container border border-outline-variant flex items-center justify-center">
          <img
            src={mediaPopup.previewDataUrl}
            alt={mediaPopup.name}
            className="w-full h-full object-contain bg-black/5"
          />
        </div>
      </div>

      {/* File Meta + 2 Clear Actions (Copy & Save) */}
      <div className="px-3.5 pb-3.5 pt-1 flex flex-col gap-2.5 bg-surface-container/95">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <span className="font-headline text-[13px] font-semibold text-on-surface truncate">
            {mediaPopup.name}
          </span>
          <span className="font-mono text-[11px] text-on-surface-variant whitespace-nowrap shrink-0">
            {formatBytes(mediaPopup.sizeBytes) || 'Just now'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-1.5 py-2 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm transition-colors"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied!' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={() => (saved ? openDownloadFolder() : handleSave())}
            className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-full border font-label text-label-sm transition-colors ${
              saved
                ? 'bg-secondary-container border-secondary/35 text-on-secondary-container'
                : 'bg-surface-container-high border-outline-variant hover:border-secondary text-on-surface'
            }`}
          >
            {saved ? <FolderOpen className="w-4 h-4" /> : <Download className="w-4 h-4 text-secondary" />}
            <span>{saved ? 'Open Folder' : 'Save'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

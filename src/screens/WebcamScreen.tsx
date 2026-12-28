import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Video, FlipHorizontal, Camera } from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';
import { Toggle } from '../components/Toggle';

export const WebcamScreen: React.FC = () => {
  const { activeDevice, settings, updateSettings, navigate, addGallerySnapshot, pushToast, liveStreams } = useSynergi();
  const phoneStream = liveStreams.webcam;
  const [flipped, setFlipped] = useState(false);
  const [useLiveCam, setUseLiveCam] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!useLiveCam) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      return;
    }

    let cancelled = false;
    navigator.mediaDevices
      ?.getUserMedia({ video: true, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCamError(null);
      })
      .catch(() => {
        setCamError('No live camera permission — showing Continuity Preview feed.');
        setUseLiveCam(false);
      });

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [useLiveCam]);

  const handleSnapshot = async () => {
    if (phoneStream?.snapshotUrl) {
      try {
        const res = await fetch(`${phoneStream.snapshotUrl}&t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const blob = await res.blob();
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          addGallerySnapshot(`PhoneCam_${Date.now()}.jpg`, dataUrl);
          return;
        }
      } catch {
        // fallback below
      }
    }
    if (useLiveCam && videoRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth || 1280;
      canvas.height = videoRef.current.videoHeight || 720;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (flipped) {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        addGallerySnapshot(`Webcam_${Date.now()}.png`, canvas.toDataURL('image/png'));
        return;
      }
    }
    pushToast('Start a live camera feed first to capture a snapshot.', 'info');
  };

  const lensPreview: Record<string, string> = {
    '50mp': './images/synergi_gallery_desk.jpg',
    wide: './images/transfer_photo_thumb.jpg',
    front: './images/synergi_gallery_coffee.jpg',
  };

  return (
    <div className="flex flex-col gap-gutter-xl max-w-6xl w-full">
      <header className="flex items-center justify-between gap-gutter-md flex-wrap">
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            aria-label="Back to Screen Mirror"
            onClick={() => navigate('mirror')}
            className="w-10 h-10 rounded-full bg-surface-container border border-outline-variant text-on-surface flex items-center justify-center hover:border-primary transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex flex-col">
            <h1 className="font-headline text-headline-lg text-on-surface">Phone as PC Webcam</h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Use {activeDevice ? `${activeDevice.name}’s` : 'your phone’s'} camera and mic wirelessly over local Wi-Fi.
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-surface-container border border-outline-variant font-label text-label-lg text-on-surface">
          <span className={`w-2.5 h-2.5 rounded-full ${phoneStream || useLiveCam ? 'bg-secondary live-dot' : 'bg-outline'}`} />
          <span>
            {phoneStream
              ? `Live from ${phoneStream.deviceName}`
              : useLiveCam
                ? 'Local Camera Active'
                : 'Waiting for Camera'}
          </span>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* 16:9 Live Camera Preview */}
        <section className="lg:col-span-8 glass-panel border border-outline-variant rounded-xl p-gutter-md flex flex-col gap-gutter-md">
          <div className="relative rounded-lg overflow-hidden border border-outline-variant bg-on-surface/5">
            {phoneStream ? (
              <img
                src={phoneStream.mjpegUrl}
                alt="Live Phone Camera Feed"
                className={`w-full h-[420px] object-cover transition-all duration-150 ${
                  flipped ? '-scale-x-100' : ''
                } ${settings.webcamAutoFrame ? 'scale-105' : ''}`}
              />
            ) : useLiveCam ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-[420px] object-cover transition-transform duration-300 ${
                  flipped ? '-scale-x-100' : ''
                } ${settings.webcamAutoFrame ? 'scale-105' : ''}`}
              />
            ) : (
              <div className="w-full h-[420px] flex flex-col items-center justify-center gap-3 text-center px-6 bg-surface-container-low">
                <Video className="w-10 h-10 text-on-surface-variant" />
                <span className="font-headline text-title-lg text-on-surface">
                  No Live Camera Feed
                </span>
                <span className="font-body text-body-sm text-on-surface-variant max-w-sm">
                  Start camera streaming from your paired phone companion, or click &ldquo;Use Local Cam&rdquo; below to test your laptop webcam.
                </span>
              </div>
            )}
            {settings.webcamBlur && (
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-surface/85 border border-outline-variant font-mono text-[11px] text-on-surface">
                Portrait Blur ON
              </span>
            )}
          </div>
          {camError && <p className="text-body-sm text-warning px-2">{camError}</p>}
          <div className="flex items-center justify-between px-2 flex-wrap gap-2">
            <div className="flex items-center gap-gutter-md font-mono text-mono-sm text-on-surface-variant tabular-nums">
              <span>
                {phoneStream && phoneStream.width
                  ? `${phoneStream.width} × ${phoneStream.height} • LIVE LAN`
                  : '1920 × 1080 • 60 FPS'}
              </span>
              <span>{phoneStream ? 'Streaming' : 'Latency: 9 ms'}</span>
            </div>
            <div className="flex items-center gap-gutter-sm flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setUseLiveCam((v) => !v);
                  pushToast(!useLiveCam ? 'Starting live camera preview...' : 'Switched to phone preview', 'info');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container-low border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface"
              >
                <Video className="w-4 h-4 text-primary" />
                {useLiveCam ? 'Stop Live Cam' : 'Use Local Cam'}
              </button>
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container-low border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface"
              >
                <FlipHorizontal className="w-4 h-4" />
                Flip Horizontal
              </button>
              <button
                type="button"
                onClick={handleSnapshot}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm"
              >
                <Camera className="w-4 h-4" />
                Take Snapshot
              </button>
            </div>
          </div>
        </section>

        {/* Camera, Effects & Audio Routing Controls */}
        <aside className="lg:col-span-4 glass-panel border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-on-surface-variant">CAMERA LENS</span>
            <div className="bg-surface-container-low border border-outline-variant rounded-full p-1 grid grid-cols-3 gap-1">
              {[
                { id: '50mp', label: '50MP 1x' },
                { id: 'wide', label: '0.6x Wide' },
                { id: 'front', label: 'Front' },
              ].map((lens) => (
                <button
                  key={lens.id}
                  type="button"
                  onClick={() => updateSettings({ webcamLens: lens.id as '50mp' | 'wide' | 'front' })}
                  className={`py-1.5 rounded-full font-label text-label-sm transition-colors ${
                    settings.webcamLens === lens.id
                      ? 'bg-primary-container text-on-primary-container'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {lens.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-on-surface-variant">MICROPHONE INPUT</span>
            <div className="bg-surface-container-low border border-outline-variant rounded-full p-1 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => updateSettings({ webcamMic: 'phone' })}
                className={`py-1.5 rounded-full font-label text-label-sm transition-colors ${
                  settings.webcamMic === 'phone'
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {activeDevice?.name ?? 'Phone'} Mic
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ webcamMic: 'laptop' })}
                className={`py-1.5 rounded-full font-label text-label-sm transition-colors ${
                  settings.webcamMic === 'laptop'
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Laptop Mic
              </button>
            </div>
          </div>

          <div className="flex flex-col divide-y divide-outline-variant">
            <div className="flex items-center justify-between py-gutter-sm">
              <span className="font-body text-body-md text-on-surface">Auto-Frame Subject</span>
              <Toggle
                size="sm"
                checked={settings.webcamAutoFrame}
                onChange={(v) => updateSettings({ webcamAutoFrame: v })}
                ariaLabel="Auto-Frame Subject"
              />
            </div>
            <div className="flex items-center justify-between py-gutter-sm">
              <span className="font-body text-body-md text-on-surface">Portrait Background Blur</span>
              <Toggle
                size="sm"
                checked={settings.webcamBlur}
                onChange={(v) => updateSettings({ webcamBlur: v })}
                ariaLabel="Portrait Background Blur"
              />
            </div>
            <div className="flex items-center justify-between py-gutter-sm">
              <span className="font-body text-body-md text-on-surface">AI Noise Cancellation</span>
              <Toggle
                size="sm"
                checked={settings.webcamNoiseCancel}
                onChange={(v) => updateSettings({ webcamNoiseCancel: v })}
                ariaLabel="AI Noise Cancellation"
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

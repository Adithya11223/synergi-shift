import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Video, FlipHorizontal, Camera, Info, RotateCw } from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';
import { Toggle } from '../components/Toggle';

export const WebcamScreen: React.FC = () => {
  const {
    activeDevice,
    settings,
    syncWebcamConfig,
    navigate,
    addGallerySnapshot,
    pushToast,
    liveStreams,
  } = useSynergi();

  const phoneStream = liveStreams.webcam;
  const camera: 'front' | 'back' = settings.webcamLens === 'front' ? 'front' : 'back';
  const orientation = settings.webcamOrientation ?? 'landscape';
  const resolution = settings.webcamResolution ?? 720;
  const fps = settings.webcamFps ?? 30;
  const bitrate = settings.webcamBitrate ?? 'medium';
  const mirrored = settings.webcamMirror ?? false;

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
        setCamError('No live camera permission — start Camera Sharing on your phone instead.');
        setUseLiveCam(false);
      });

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [useLiveCam]);

  // Sync active settings automatically whenever a live phone camera feed connects
  useEffect(() => {
    if (phoneStream) {
      void syncWebcamConfig({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(phoneStream)]);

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
        if (mirrored) {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        addGallerySnapshot(`Webcam_${Date.now()}.png`, canvas.toDataURL('image/png'));
        return;
      }
    }
    pushToast('Start Camera Sharing on your phone first to capture a snapshot.', 'info');
  };

  const deviceLabel = activeDevice?.name ?? 'Your phone';

  return (
    <div className="flex flex-col gap-gutter-lg max-w-6xl w-full">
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
            <h1 className="font-headline text-headline-lg text-on-surface">Camera Sharing</h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Use {deviceLabel} as a high-quality webcam for live streaming or video calls.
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

      {/* Third-party app virtual camera guidance */}
      <div className="px-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/70 flex items-start gap-3 text-[12.5px] text-on-surface-variant">
        <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
        <span>
          Select <strong className="text-on-surface">{deviceLabel} (SYNERGi Virtual Camera)</strong> in WhatsApp, Zoom, Google Meet, or your streaming app for high-quality video. If you don&apos;t see the connected phone camera in the third-party app, <strong className="text-on-surface">restart that app</strong> after starting Camera Sharing.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Live Camera Preview */}
        <section className="lg:col-span-7 glass-panel border border-outline-variant rounded-xl p-gutter-md flex flex-col gap-gutter-md">
          <div className="relative rounded-lg overflow-hidden border border-outline-variant bg-black/90 flex items-center justify-center min-h-[280px] sm:min-h-[380px]">
            {phoneStream ? (
              <img
                src={phoneStream.mjpegUrl}
                alt="Live Phone Camera Feed"
                className={`w-full max-h-[440px] object-contain transition-all duration-150 ${
                  mirrored ? '-scale-x-100' : ''
                }`}
              />
            ) : useLiveCam ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full max-h-[440px] object-contain transition-transform duration-150 ${
                  mirrored ? '-scale-x-100' : ''
                }`}
              />
            ) : (
              <div className="w-full h-[360px] flex flex-col items-center justify-center gap-3 text-center px-6 bg-surface-container-low">
                <Video className="w-10 h-10 text-on-surface-variant" />
                <span className="font-headline text-title-lg text-on-surface">
                  No Live Camera Feed
                </span>
                <span className="font-body text-body-sm text-on-surface-variant max-w-sm">
                  Open <strong className="text-on-surface">Continuity Camera</strong> on {deviceLabel} to stream wirelessly, or click &ldquo;Use Local Cam&rdquo; to preview your laptop camera.
                </span>
              </div>
            )}
            <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur text-white font-mono text-[11px] tabular-nums">
              {camera === 'front' ? 'Front' : 'Back'} • {resolution}p • {fps} FPS • {bitrate.toUpperCase()}
            </span>
          </div>

          {camError && <p className="text-body-sm text-warning px-2">{camError}</p>}

          <div className="flex items-center justify-between px-1 flex-wrap gap-2">
            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {phoneStream && phoneStream.width
                ? `${phoneStream.width} × ${phoneStream.height} • Live`
                : `${resolution}p • ${fps} FPS • ${bitrate}`}
            </span>
            <div className="flex items-center gap-gutter-xs flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setUseLiveCam((v) => !v);
                  pushToast(!useLiveCam ? 'Starting local camera preview...' : 'Stopped local camera', 'info');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-container-low border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface"
              >
                <Video className="w-4 h-4 text-primary" />
                {useLiveCam ? 'Stop Local' : 'Local Cam'}
              </button>
              <button
                type="button"
                onClick={() => void syncWebcamConfig({ mirror: !mirrored })}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border font-label text-label-sm transition-colors ${
                  mirrored
                    ? 'bg-primary-container border-primary text-on-primary-container'
                    : 'bg-surface-container-low border-outline-variant hover:border-primary text-on-surface'
                }`}
              >
                <FlipHorizontal className="w-4 h-4" />
                Mirror
              </button>
              <button
                type="button"
                onClick={handleSnapshot}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm"
              >
                <Camera className="w-4 h-4" />
                Snapshot
              </button>
            </div>
          </div>
        </section>

        {/* Full Camera Controls */}
        <aside className="lg:col-span-5 glass-panel border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-4">
          <ControlGroup label="CAMERA">
            <SegButton active={camera === 'back'} onClick={() => void syncWebcamConfig({ camera: 'back' })}>
              Back Camera
            </SegButton>
            <SegButton active={camera === 'front'} onClick={() => void syncWebcamConfig({ camera: 'front' })}>
              Front Camera
            </SegButton>
          </ControlGroup>

          <ControlGroup label="VIDEO ORIENTATION">
            <SegButton active={orientation === 'auto'} onClick={() => void syncWebcamConfig({ orientation: 'auto' })}>
              Auto
            </SegButton>
            <SegButton active={orientation === 'portrait'} onClick={() => void syncWebcamConfig({ orientation: 'portrait' })}>
              Portrait
            </SegButton>
            <SegButton active={orientation === 'landscape'} onClick={() => void syncWebcamConfig({ orientation: 'landscape' })}>
              <RotateCw className="w-3.5 h-3.5 mr-1 inline" />
              Landscape
            </SegButton>
          </ControlGroup>

          <ControlGroup label="RESOLUTION">
            <SegButton active={resolution === 480} onClick={() => void syncWebcamConfig({ resolution: 480 })}>
              480p
            </SegButton>
            <SegButton active={resolution === 720} onClick={() => void syncWebcamConfig({ resolution: 720 })}>
              720p HD
            </SegButton>
            <SegButton active={resolution === 1080} onClick={() => void syncWebcamConfig({ resolution: 1080 })}>
              1080p FHD
            </SegButton>
          </ControlGroup>

          <ControlGroup label="FRAME RATE">
            <SegButton active={fps === 30} onClick={() => void syncWebcamConfig({ fps: 30 })}>
              30 FPS
            </SegButton>
            <SegButton active={fps === 60} onClick={() => void syncWebcamConfig({ fps: 60 })}>
              60 FPS
            </SegButton>
          </ControlGroup>

          <ControlGroup label="BITRATE">
            <SegButton active={bitrate === 'low'} onClick={() => void syncWebcamConfig({ bitrate: 'low' })}>
              Low
            </SegButton>
            <SegButton active={bitrate === 'medium'} onClick={() => void syncWebcamConfig({ bitrate: 'medium' })}>
              Medium
            </SegButton>
            <SegButton active={bitrate === 'high'} onClick={() => void syncWebcamConfig({ bitrate: 'high' })}>
              High
            </SegButton>
          </ControlGroup>

          <div className="pt-2 border-t border-outline-variant flex items-center justify-between">
            <div className="flex flex-col">
              <span className="font-body text-body-md text-on-surface">Picture Mirroring</span>
              <span className="font-body text-[11.5px] text-on-surface-variant">Flip video horizontally for calls</span>
            </div>
            <Toggle
              size="sm"
              checked={mirrored}
              onChange={(v) => void syncWebcamConfig({ mirror: v })}
              ariaLabel="Picture Mirroring"
            />
          </div>
        </aside>
      </div>
    </div>
  );
};

const ControlGroup: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => {
  const count = React.Children.count(children);
  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-label text-[11px] text-on-surface-variant tracking-wide">{label}</span>
      <div
        className={`bg-surface-container-low border border-outline-variant rounded-full p-1 grid gap-1 ${
          count === 2 ? 'grid-cols-2' : 'grid-cols-3'
        }`}
      >
        {children}
      </div>
    </div>
  );
};

const SegButton: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({
  active,
  onClick,
  children,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`py-1.5 px-2 rounded-full font-label text-[12px] transition-colors whitespace-nowrap ${
      active
        ? 'bg-primary-container text-on-primary-container shadow-sm'
        : 'text-on-surface-variant hover:text-on-surface'
    }`}
  >
    {children}
  </button>
);

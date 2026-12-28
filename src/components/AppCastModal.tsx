import React, { useState } from 'react';
import { X, Send, Play, Pause, Camera, MessageCircle, Music, Volume2 } from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';

export const AppCastModal: React.FC = () => {
  const { activeCastApp, setActiveCastApp, activeDevice, pushToast, addGallerySnapshot } = useSynergi();
  const [message, setMessage] = useState('');
  const [chats, setChats] = useState([
    { from: 'Maya Lin', text: 'Did you get the updated Figma export?', time: '14:12' },
    { from: 'You', text: 'Opening it on SYNERGi Shift right now!', time: '14:13' },
  ]);
  const [playing, setPlaying] = useState(true);

  if (!activeCastApp) return null;

  const titleMap: Record<string, string> = {
    whatsapp: 'WhatsApp',
    spotify: 'Spotify',
    camera: 'Pro Camera',
  };

  const handleSend = () => {
    if (!message.trim()) return;
    setChats((prev) => [...prev, { from: 'You', text: message.trim(), time: 'Now' }]);
    setMessage('');
    pushToast('Sent via mirrored WhatsApp window', 'success');
  };

  return (
    <div className="fixed bottom-6 right-6 z-40 w-[360px] glass-panel border border-outline-variant rounded-xl shadow-[0_24px_60px_rgba(11,28,48,0.18)] overflow-hidden toast-enter">
      {/* Window chrome */}
      <div className="px-4 py-2.5 bg-surface border-b border-outline-variant flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-secondary live-dot" />
          <span className="font-headline text-title-md text-on-surface">{titleMap[activeCastApp] ?? 'App Cast'}</span>
          <span className="font-mono text-[11px] text-on-surface-variant">{activeDevice?.name ?? 'No Phone'}</span>
        </div>
        <button
          type="button"
          aria-label="Close App Cast window"
          onClick={() => setActiveCastApp(null)}
          className="w-7 h-7 rounded-full hover:bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:text-on-surface"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* App body */}
      {activeCastApp === 'whatsapp' && (
        <div className="p-4 flex flex-col gap-3 bg-surface-container-low/60">
          <div className="flex items-center gap-2.5 pb-2 border-b border-outline-variant/70">
            <div className="w-8 h-8 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center">
              <MessageCircle className="w-4 h-4" />
            </div>
            <div className="flex flex-col">
              <span className="text-title-md text-on-surface">Maya Lin</span>
              <span className="text-[11px] font-mono text-secondary">online • mirrored</span>
            </div>
          </div>
          <div className="flex flex-col gap-2 max-h-56 overflow-y-auto pr-1">
            {chats.map((c, idx) => (
              <div
                key={idx}
                className={`rounded-xl px-3 py-2 max-w-[85%] text-body-sm ${
                  c.from === 'You'
                    ? 'self-end bg-primary-container text-on-primary-container'
                    : 'self-start bg-surface-container border border-outline-variant text-on-surface'
                }`}
              >
                <p>{c.text}</p>
                <span className="text-[10px] opacity-70 block text-right mt-0.5 font-mono">{c.time}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Reply from desktop..."
              className="flex-1 px-3 py-2 rounded-full bg-surface-container border border-outline-variant text-body-sm focus:outline-none focus:border-primary"
            />
            <button
              type="button"
              onClick={handleSend}
              className="w-9 h-9 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center hover:bg-primary"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {activeCastApp === 'spotify' && (
        <div className="p-5 flex flex-col gap-4 bg-surface-container-low/50">
          <div className="flex items-center gap-3">
            <img
              src="./images/synergi_gallery_city.jpg"
              alt="Album art"
              className="w-16 h-16 rounded-lg object-cover border border-outline-variant"
            />
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-title-md text-on-surface truncate">Midnight Tokyo Rain</span>
              <span className="text-body-sm text-on-surface-variant truncate">Lo-Fi Continuity Mix</span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-secondary mt-1">
                <Volume2 className="w-3 h-3" /> Audio routed to Laptop
              </span>
            </div>
          </div>
          <div className="w-full h-1.5 rounded-full bg-surface-container border border-outline-variant overflow-hidden">
            <div className="h-full w-3/5 bg-secondary rounded-full" />
          </div>
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="w-11 h-11 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center hover:bg-primary"
            >
              {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
            </button>
          </div>
          <div className="flex items-center justify-center gap-1.5 text-[11px] font-mono text-on-surface-variant">
            <Music className="w-3.5 h-3.5 text-primary" /> 48 kHz lossless Wi-Fi bridge
          </div>
        </div>
      )}

      {activeCastApp === 'camera' && (
        <div className="p-4 flex flex-col gap-3">
          <div className="relative rounded-lg overflow-hidden border border-outline-variant">
            <img
              src="./images/synergi_gallery_desk.jpg"
              alt="Pro Camera viewfinder"
              className="w-full h-48 object-cover"
            />
            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-surface/85 font-mono text-[11px] text-on-surface">
              50MP • f/1.88 • ISO 64
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              addGallerySnapshot(`RemoteShutter_${Date.now()}.jpg`, './images/synergi_gallery_desk.jpg')
            }
            className="w-full py-2.5 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm flex items-center justify-center gap-2"
          >
            <Camera className="w-4 h-4" /> Capture Remote Shutter
          </button>
        </div>
      )}
    </div>
  );
};

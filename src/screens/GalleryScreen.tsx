import React, { useMemo, useState } from 'react';
import { Download, Copy, Eye } from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';

export const GalleryScreen: React.FC = () => {
  const { gallery, activeDevice, openPhotoPreview, downloadGalleryItem, copyImageToClipboard } = useSynergi();
  const [filter, setFilter] = useState<'all' | 'photo' | 'video'>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return gallery;
    return gallery.filter((g) => g.kind === filter);
  }, [gallery, filter]);

  const groups: Array<'Today' | 'Yesterday' | 'This Week'> = ['Today', 'Yesterday', 'This Week'];

  return (
    <div className="flex flex-col gap-gutter-xl min-w-0 w-full">
      <header className="flex items-center justify-between gap-gutter-md flex-wrap">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-headline-lg text-on-surface">Phone Gallery</h1>
          <p className="font-body text-body-sm text-on-surface-variant">
            {gallery.length > 0
              ? `${gallery.length} synced photo${gallery.length === 1 ? '' : 's'} & video${gallery.length === 1 ? '' : 's'}${activeDevice ? ` from ${activeDevice.name}` : ''}`
              : 'Photos & snapshots synced from your phone or camera will appear here.'}
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          {[
            { id: 'all', label: 'All Media' },
            { id: 'photo', label: 'Photos' },
            { id: 'video', label: 'Videos' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as 'all' | 'photo' | 'video')}
              className={`px-4 py-2 rounded-lg font-label text-label-sm transition-colors ${
                filter === tab.id
                  ? 'bg-primary-container text-on-primary-container'
                  : 'bg-surface-container-high border border-outline-variant text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {gallery.length === 0 ? (
        <div className="glass-panel border border-dashed border-outline-variant rounded-xl p-16 text-center flex flex-col items-center gap-2 text-on-surface-variant">
          <span className="font-headline text-title-lg text-on-surface">Gallery is empty</span>
          <span className="font-body text-body-sm max-w-sm">
            Send a photo from your connected Android phone or capture a snapshot in Webcam / Screen Mirror to view it here.
          </span>
        </div>
      ) : (
        groups.map((group) => {
        const items = filtered.filter((item) => item.group === group);
        if (items.length === 0) return null;
        return (
          <section key={group} className="flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-md text-on-surface-variant">{group}</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
              {items.map((item) => (
                <article
                  key={item.id}
                  onClick={() => openPhotoPreview(item.id)}
                  className="relative group rounded-lg overflow-hidden border border-outline-variant hover:border-primary/70 bg-surface-container-high cursor-pointer transition-all shadow-sm"
                >
                  <img
                    src={item.src}
                    alt={item.name}
                    className={`w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                      group === 'Today' ? 'h-48' : group === 'Yesterday' ? 'h-44' : 'h-36'
                    }`}
                  />
                  {item.duration && (
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-surface/90 border border-outline-variant font-mono text-mono-sm text-on-surface tabular-nums">
                      {item.duration}
                    </span>
                  )}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute inset-x-0 bottom-0 p-gutter-md bg-surface/90 backdrop-blur-md border-t border-outline-variant flex items-center justify-between gap-gutter-sm opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <button
                      type="button"
                      onClick={() => downloadGalleryItem(item)}
                      className="inline-flex items-center gap-1 text-on-surface hover:text-primary font-label text-label-sm"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => copyImageToClipboard(item.src, `Copied ${item.name}`)}
                      className="inline-flex items-center gap-1 text-on-surface hover:text-secondary font-label text-label-sm"
                    >
                      <Copy className="w-4 h-4" />
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      aria-label="Preview"
                      onClick={() => openPhotoPreview(item.id)}
                      className="text-on-surface-variant hover:text-on-surface flex items-center"
                    >
                      <Eye className="w-[18px] h-[18px]" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })
      )}
    </div>
  );
};

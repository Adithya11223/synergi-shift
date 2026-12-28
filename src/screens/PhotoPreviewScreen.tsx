import React, { useEffect } from 'react';
import { ArrowLeft, Copy, FilePlus2, Download, Trash2 } from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';

export const PhotoPreviewScreen: React.FC = () => {
  const {
    gallery,
    selectedPhotoId,
    openPhotoPreview,
    navigate,
    downloadGalleryItem,
    deleteGalleryItem,
    copyImageToClipboard,
    insertPhotoIntoNote,
  } = useSynergi();

  const currentIdx = gallery.findIndex((g) => g.id === selectedPhotoId);
  const photo = currentIdx >= 0 ? gallery[currentIdx] : gallery[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') navigate('gallery');
      else if (e.key === 'ArrowRight' && gallery.length > 1) {
        const next = gallery[(Math.max(0, currentIdx) + 1) % gallery.length];
        if (next) openPhotoPreview(next.id);
      } else if (e.key === 'ArrowLeft' && gallery.length > 1) {
        const prev = gallery[(Math.max(0, currentIdx) - 1 + gallery.length) % gallery.length];
        if (prev) openPhotoPreview(prev.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentIdx, gallery, navigate, openPhotoPreview]);

  if (!photo) return null;

  return (
    <div className="flex flex-col gap-gutter-lg h-full min-h-0">
      {/* Top Action Bar */}
      <header className="flex items-center justify-between gap-gutter-md flex-wrap">
        <div className="flex items-center gap-gutter-md min-w-0">
          <button
            type="button"
            aria-label="Back to Gallery"
            onClick={() => navigate('gallery')}
            className="w-10 h-10 rounded-full bg-surface-container border border-outline-variant text-on-surface flex items-center justify-center hover:border-primary transition-colors shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex flex-col min-w-0">
            <h1 className="font-headline text-headline-md text-on-surface truncate">{photo.name}</h1>
            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {photo.capturedAt} • {photo.dimensions} • {photo.size}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-gutter-sm shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => copyImageToClipboard(photo.src, `Copied ${photo.name}`)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container border border-outline-variant hover:border-primary font-label text-label-lg text-on-surface transition-colors"
          >
            <Copy className="w-[18px] h-[18px] text-primary" />
            <span>Copy Image</span>
          </button>
          <button
            type="button"
            onClick={() => {
              insertPhotoIntoNote({
                name: photo.name,
                src: photo.src,
                meta: `Inserted from ${photo.camera.split('•')[0].trim()} • ${photo.size}`,
              });
              navigate('notes');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container border border-outline-variant hover:border-primary font-label text-label-lg text-on-surface transition-colors"
          >
            <FilePlus2 className="w-[18px] h-[18px] text-primary" />
            <span>Insert in Note</span>
          </button>
          <button
            type="button"
            onClick={() => downloadGalleryItem(photo)}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-lg transition-colors"
          >
            <Download className="w-[18px] h-[18px]" />
            <span>Download to PC</span>
          </button>
          <button
            type="button"
            aria-label="Delete photo"
            onClick={() => deleteGalleryItem(photo.id)}
            className="w-10 h-10 rounded-full bg-surface-container border border-outline-variant hover:border-error hover:text-error text-on-surface-variant flex items-center justify-center transition-colors"
          >
            <Trash2 className="w-[18px] h-[18px]" />
          </button>
        </div>
      </header>

      {/* Photo Stage + EXIF Info */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg min-h-0">
        <div className="lg:col-span-9 glass-panel border border-outline-variant rounded-xl p-gutter-md flex items-center justify-center overflow-hidden">
          <img
            src={photo.src}
            alt={photo.name}
            className="max-h-[540px] w-full object-contain rounded-lg"
          />
        </div>

        <aside className="lg:col-span-3 glass-panel border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-lg h-fit">
          <h2 className="font-headline text-title-lg text-on-surface">Photo Details</h2>
          <div className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-on-surface-variant">CAMERA</span>
              <span className="font-body text-body-md text-on-surface">{photo.camera}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-on-surface-variant">EXPOSURE</span>
              <span className="font-mono text-mono-sm text-on-surface tabular-nums">{photo.exposure}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-on-surface-variant">PHONE PATH</span>
              <span className="font-mono text-mono-sm text-on-surface-variant break-all">{photo.phonePath}</span>
            </div>
          </div>
        </aside>
      </div>

      {/* Filmstrip Switcher */}
      <section aria-label="Gallery Filmstrip" className="flex items-center gap-gutter-sm overflow-x-auto pb-1">
        {gallery.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => openPhotoPreview(item.id)}
            className={`rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
              item.id === photo.id
                ? 'border-primary shadow-sm scale-[1.03]'
                : 'border-outline-variant opacity-75 hover:opacity-100'
            }`}
          >
            <img src={item.src} alt={item.name} className="w-20 h-14 object-cover" />
          </button>
        ))}
      </section>
    </div>
  );
};

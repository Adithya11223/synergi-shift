import React, { useState } from 'react';
import { Copy, Plus, ImagePlus, Trash2, ClipboardCheck, Pin } from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';

export const ClipboardScreen: React.FC = () => {
  const {
    clipboard,
    copyTextToClipboard,
    copyImageToClipboard,
    addClipboardItem,
    captureSystemClipboard,
    togglePinClipboardItem,
    clearClipboardHistory,
    deleteClipboardItem,
    notes,
    activeNoteId,
    createNote,
    updateNote,
    insertPhotoIntoNote,
    activeDevice,
    gallery,
  } = useSynergi();

  const [draftClip, setDraftClip] = useState('');
  const activeNote = notes.find((n) => n.id === activeNoteId) ?? notes[0];
  const sortedClipboard = [...clipboard].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));

  const handleAdd = () => {
    if (!draftClip.trim()) return;
    addClipboardItem(draftClip, 'From PC');
    setDraftClip('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl min-w-0 h-full">
      {/* Left Pane: Synced Clipboard History */}
      <section className="lg:col-span-5 flex flex-col gap-gutter-lg min-h-0">
        <header className="flex items-center justify-between gap-2 flex-wrap">
          <h1 className="font-headline text-headline-lg text-on-surface">Synced Clipboard</h1>
          <div className="flex items-center gap-2">
            <span className="font-mono text-mono-sm text-secondary">Two-way live</span>
            <button
              type="button"
              onClick={captureSystemClipboard}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container border border-outline-variant hover:border-primary font-label text-[11px] text-on-surface"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-primary" />
              Paste PC
            </button>
            <button
              type="button"
              onClick={clearClipboardHistory}
              className="px-2.5 py-1 rounded-full bg-surface-container border border-outline-variant hover:border-error hover:text-error font-label text-[11px] text-on-surface-variant"
            >
              Clear
            </button>
          </div>
        </header>

        {/* Quick push input */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draftClip}
            onChange={(e) => setDraftClip(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            placeholder="Type or paste text/URL to push to phone..."
            className="flex-1 px-3.5 py-2 rounded-lg bg-surface-container border border-outline-variant text-body-sm focus:outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm"
          >
            <Plus className="w-4 h-4" />
            Push
          </button>
        </div>

        <div className="flex flex-col gap-gutter-md overflow-y-auto pr-1">
          {sortedClipboard.map((item) => (
            <article
              key={item.id}
              className={`bg-surface-container-high border rounded-lg p-gutter-lg flex flex-col gap-gutter-md ${
                item.pinned ? 'border-primary/45' : 'border-outline-variant'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`px-2.5 py-1 rounded-full font-label text-label-sm ${
                    item.source === 'From Phone'
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'bg-primary-container text-on-primary-container'
                  }`}
                >
                  {item.kind === 'url' ? 'URL' : item.kind === 'image' ? 'Image' : 'Text'} • {item.source}
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {item.timeLabel}
                  </span>
                  <button
                    type="button"
                    aria-label={item.pinned ? 'Unpin clipboard item' : 'Pin clipboard item'}
                    onClick={() => togglePinClipboardItem(item.id)}
                    className={item.pinned ? 'text-primary' : 'text-on-surface-variant hover:text-primary'}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete clipboard item"
                    onClick={() => deleteClipboardItem(item.id)}
                    className="text-on-surface-variant hover:text-error"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {item.kind === 'text' && (
                <p className="font-mono text-mono-md text-on-surface bg-surface-container border border-outline-variant rounded-sm p-gutter-md break-words">
                  {item.content}
                </p>
              )}

              {item.kind === 'url' && (
                <a
                  href={item.content}
                  target="_blank"
                  rel="noreferrer"
                  className="font-body text-body-md text-secondary underline break-all"
                >
                  {item.content}
                </a>
              )}

              {item.kind === 'image' && item.imageSrc && (
                <img
                  src={item.imageSrc}
                  alt={item.content}
                  className="w-full h-36 object-cover rounded-sm border border-outline-variant"
                />
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    item.kind === 'image' && item.imageSrc
                      ? copyImageToClipboard(item.imageSrc, 'Copied clipboard image')
                      : copyTextToClipboard(item.content, 'Copied to PC clipboard')
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm transition-colors"
                >
                  <Copy className="w-4 h-4" />
                  <span>Copy</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Right Pane: Synced Notes Editor */}
      <section className="lg:col-span-7 flex flex-col gap-gutter-lg min-h-0">
        <header className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-gutter-sm">
            <h2 className="font-headline text-headline-lg text-on-surface">Synced Notes</h2>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
              Synced
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              const photo = gallery[2] ?? gallery[0];
              if (photo && activeNote) {
                insertPhotoIntoNote(
                  {
                    name: photo.name,
                    src: photo.src,
                    meta: `Inserted from ${activeDevice?.name ?? 'iQOO 13'} • ${photo.size}`,
                  },
                  activeNote.id
                );
              }
            }}
            className="inline-flex items-center gap-2 bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm px-4 py-2 rounded-lg transition-colors"
          >
            <ImagePlus className="w-[18px] h-[18px]" />
            <span>Insert Photo from Phone</span>
          </button>
        </header>

        {activeNote ? (
          <div className="flex-1 bg-surface-container-high border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-lg min-h-0">
            <input
              type="text"
              value={activeNote.title}
              onChange={(e) => updateNote(activeNote.id, { title: e.target.value })}
              aria-label="Note Title"
              className="w-full bg-transparent border-0 border-b border-outline-variant pb-gutter-md font-headline text-headline-md text-on-surface focus:outline-none focus:border-primary"
            />

            <textarea
              rows={8}
              value={activeNote.body}
              onChange={(e) => updateNote(activeNote.id, { body: e.target.value })}
              aria-label="Note Body"
              className="w-full flex-1 bg-surface-container border border-outline-variant rounded-lg p-gutter-lg font-body text-body-md text-on-surface focus:border-primary focus:outline-none resize-none"
            />

            {activeNote.attachments.length > 0 && (
              <div className="flex flex-col gap-2">
                {activeNote.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="bg-surface-container border border-outline-variant rounded-lg p-gutter-md flex items-center gap-gutter-md"
                  >
                    <img
                      src={att.src}
                      alt={att.name}
                      className="w-24 h-16 object-cover rounded-sm shrink-0"
                    />
                    <div className="flex flex-col">
                      <span className="font-headline text-title-md text-on-surface">{att.name}</span>
                      <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                        {att.meta}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 bg-surface-container-high border border-outline-variant rounded-xl p-10 flex flex-col items-center justify-center text-center gap-3 text-on-surface-variant">
            <p>No synced notes yet.</p>
            <button
              type="button"
              onClick={createNote}
              className="px-5 py-2 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm"
            >
              Create Note
            </button>
          </div>
        )}
      </section>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { ImagePlus, Plus, Search, Trash2, X } from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';

export const NotesScreen: React.FC = () => {
  const {
    notes,
    activeNoteId,
    setActiveNoteId,
    createNote,
    updateNote,
    deleteNote,
    insertPhotoIntoNote,
    removeNoteAttachment,
    exportNoteMarkdown,
    sendNoteToPhone,
    activeDevice,
    gallery,
  } = useSynergi();

  const [search, setSearch] = useState('');
  const [showPhotoPicker, setShowPhotoPicker] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q));
  }, [notes, search]);

  const activeNote = notes.find((n) => n.id === activeNoteId) ?? filtered[0] ?? notes[0] ?? null;

  return (
    <div className="flex flex-col gap-gutter-lg h-full min-h-0">
      {/* Top Header */}
      <header className="flex items-center justify-between gap-gutter-md flex-wrap">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-headline-lg text-on-surface">Synced Notes</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Drafted across {activeDevice?.name ?? 'iQOO 13'} and Laptop with instant Wi-Fi sync.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm flex-wrap">
          <button
            type="button"
            onClick={() => setShowPhotoPicker(true)}
            className="inline-flex items-center gap-2 bg-surface-container border border-outline-variant hover:border-primary text-on-surface font-label text-label-lg px-4 py-2.5 rounded-full transition-colors"
          >
            <ImagePlus className="w-[18px] h-[18px] text-primary" />
            <span>Insert Photo from Phone</span>
          </button>
          <button
            type="button"
            onClick={createNote}
            className="inline-flex items-center gap-2 bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-lg px-5 py-2.5 rounded-full transition-colors"
          >
            <Plus className="w-[18px] h-[18px]" />
            <span>New Note</span>
          </button>
        </div>
      </header>

      {/* Two-Column Notes List + Editor */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg min-h-0">
        {/* Left Notes List */}
        <section className="lg:col-span-4 glass-panel border border-outline-variant rounded-xl p-gutter-md flex flex-col gap-gutter-md min-h-0">
          <div className="relative">
            <Search className="w-[18px] h-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search synced notes..."
              aria-label="Search synced notes"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant focus:border-primary focus:outline-none font-body text-body-md text-on-surface placeholder:text-on-surface-variant"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs overflow-y-auto pr-1">
            {filtered.map((note) => {
              const selected = activeNote?.id === note.id;
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => setActiveNoteId(note.id)}
                  className={`text-left p-gutter-md rounded-lg border flex flex-col gap-1 transition-colors ${
                    selected
                      ? 'bg-surface-container-high border-primary/40 shadow-sm'
                      : 'hover:bg-surface-container-low border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-headline text-title-md text-on-surface truncate">
                      {note.title || 'Untitled Note'}
                    </span>
                    <span
                      className={`font-mono text-mono-sm shrink-0 ${
                        selected ? 'text-secondary' : 'text-on-surface-variant'
                      }`}
                    >
                      {note.updatedLabel}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant line-clamp-2">
                    {note.body || 'Empty note — start typing...'}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right Note Editor */}
        <section className="lg:col-span-8 glass-panel border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-lg min-h-0 overflow-y-auto">
          {activeNote ? (
            <>
              <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-md gap-gutter-md flex-wrap">
                <div className="flex items-center gap-gutter-sm">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
                    <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
                    Synced with {activeDevice?.name ?? 'iQOO 13'}
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    Updated {activeNote.updatedLabel}
                  </span>
                </div>
                <div className="flex items-center gap-gutter-xs flex-wrap">
                  <button
                    type="button"
                    onClick={() => sendNoteToPhone(activeNote)}
                    className="px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface transition-colors"
                  >
                    Copy to Phone
                  </button>
                  <button
                    type="button"
                    onClick={() => exportNoteMarkdown(activeNote)}
                    className="px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface transition-colors"
                  >
                    Export Markdown
                  </button>
                  <button
                    type="button"
                    aria-label="Delete note"
                    onClick={() => deleteNote(activeNote.id)}
                    className="w-8 h-8 rounded-full bg-surface-container-low border border-outline-variant hover:border-error hover:text-error text-on-surface-variant flex items-center justify-center transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-gutter-md flex-1">
                <input
                  type="text"
                  value={activeNote.title}
                  onChange={(e) => updateNote(activeNote.id, { title: e.target.value })}
                  placeholder="Note title..."
                  className="font-headline text-display-lg text-on-surface bg-transparent border-0 focus:outline-none w-full"
                />
                <textarea
                  value={activeNote.body}
                  onChange={(e) => updateNote(activeNote.id, { body: e.target.value })}
                  placeholder="Write synced notes here..."
                  rows={8}
                  className="font-body text-body-md text-on-surface leading-relaxed bg-transparent border-0 focus:outline-none resize-none flex-1"
                />
                {activeNote.attachments.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    {activeNote.attachments.map((att) => (
                      <div
                        key={att.id}
                        className="rounded-lg overflow-hidden border border-outline-variant bg-surface-container"
                      >
                        <div className="relative">
                          <img src={att.src} alt={att.name} className="w-full h-44 object-cover" />
                          <button
                            type="button"
                            aria-label={`Remove ${att.name}`}
                            onClick={() => removeNoteAttachment(activeNote.id, att.id)}
                            className="absolute top-2 right-2 w-7 h-7 rounded-full bg-surface/90 border border-outline-variant text-on-surface-variant hover:text-error flex items-center justify-center"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="px-3 py-2 flex items-center justify-between text-body-sm">
                          <span className="font-medium text-on-surface truncate">{att.name}</span>
                          <span className="font-mono text-[11px] text-on-surface-variant shrink-0 ml-2">
                            {att.meta}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 text-on-surface-variant">
              <p>No note selected.</p>
              <button
                type="button"
                onClick={createNote}
                className="px-5 py-2 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm"
              >
                Create First Note
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Insert Photo Picker Modal */}
      {showPhotoPicker && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/30 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowPhotoPicker(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel border border-outline-variant rounded-xl p-6 max-w-2xl w-full shadow-2xl flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-md text-on-surface">
                Insert Photo from {activeDevice?.name ?? 'iQOO 13'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPhotoPicker(false)}
                className="w-8 h-8 rounded-full hover:bg-surface-container-low flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3 max-h-80 overflow-y-auto">
              {gallery.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => {
                    insertPhotoIntoNote(
                      {
                        name: photo.name,
                        src: photo.src,
                        meta: `Inserted from ${activeDevice?.name ?? 'iQOO 13'} • ${photo.size}`,
                      },
                      activeNote?.id
                    );
                    setShowPhotoPicker(false);
                  }}
                  className="rounded-lg overflow-hidden border border-outline-variant hover:border-primary text-left bg-surface-container transition-all"
                >
                  <img src={photo.src} alt={photo.name} className="w-full h-28 object-cover" />
                  <div className="px-2 py-1.5 text-[11px] font-mono text-on-surface truncate">
                    {photo.name}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

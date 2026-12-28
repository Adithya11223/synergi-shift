import React, { useMemo, useRef, useState } from 'react';
import {
  HardDrive,
  Search,
  LayoutGrid,
  List,
  Upload,
  Download,
  FolderPlus,
  Folder,
  FileText,
  Smartphone,
  FileArchive,
  CloudUpload,
  ArrowUpDown,
  Trash2,
  X,
} from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';
import type { PhoneFileItem, PhoneFolder } from '../types';

const FOLDERS: PhoneFolder[] = ['Downloads', 'DCIM', 'Documents', 'WhatsApp Media', 'Screenshots', 'APKs'];

export const FilesScreen: React.FC = () => {
  const {
    files,
    activeFolder,
    setActiveFolder,
    uploadFilesFromPc,
    downloadFileToPc,
    createFolder,
    deleteFileItem,
    navigate,
    activeTransfersCount,
    pushToast,
  } = useSynergi();

  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [showNewFolderModal, setShowNewFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const visibleFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files.filter((f) => {
      if (q) return f.name.toLowerCase().includes(q) || f.folder.toLowerCase().includes(q);
      return f.folder === activeFolder;
    });
  }, [files, activeFolder, search]);

  const selectedFile = useMemo(
    () => visibleFiles.find((f) => f.id === selectedId) ?? visibleFiles[0] ?? null,
    [visibleFiles, selectedId]
  );

  const handleNewFolder = () => {
    setNewFolderName('');
    setShowNewFolderModal(true);
  };

  const confirmNewFolder = () => {
    if (!newFolderName.trim()) return;
    createFolder(newFolderName.trim());
    setShowNewFolderModal(false);
    setNewFolderName('');
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files?.length) {
      uploadFilesFromPc(e.dataTransfer.files);
    }
  };

  const renderIcon = (item: PhoneFileItem) => {
    if (item.kind === 'folder') return <Folder className="w-10 h-10 text-primary" />;
    if (item.kind === 'document') return <FileText className="w-10 h-10 text-secondary" />;
    if (item.kind === 'apk') return <Smartphone className="w-10 h-10 text-on-surface-variant" />;
    if (item.kind === 'archive') return <FileArchive className="w-10 h-10 text-primary" />;
    return <FileText className="w-10 h-10 text-primary" />;
  };

  return (
    <div className="flex flex-col gap-gutter-lg h-full min-h-0">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) uploadFilesFromPc(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Top Action Bar */}
      <header className="flex items-center justify-between gap-gutter-lg flex-wrap">
        <div className="flex items-center gap-gutter-sm">
          <HardDrive className="w-5 h-5 text-primary" />
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 font-headline text-title-md">
            <span className="text-on-surface-variant">Internal Storage</span>
            <span className="text-outline">/</span>
            <span className="text-on-surface">{activeFolder}</span>
            {activeFolder === 'DCIM' && (
              <>
                <span className="text-outline">/</span>
                <span className="text-on-surface">Camera</span>
              </>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-gutter-md flex-wrap">
          <button
            type="button"
            onClick={() => navigate('transfers')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-container border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface transition-colors"
          >
            <ArrowUpDown className="w-4 h-4 text-primary" />
            <span>Queue</span>
            {activeTransfersCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-mono text-[11px] leading-none">
                {activeTransfersCount}
              </span>
            )}
          </button>
          <div className="relative w-64">
            <Search className="w-[18px] h-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search phone files..."
              aria-label="Search phone files"
              className="w-full rounded-lg bg-surface-container border border-outline-variant text-on-surface placeholder:text-on-surface-variant font-body text-body-sm pl-9 pr-3 py-2 focus:border-primary focus:outline-none"
            />
          </div>
          <div className="inline-flex bg-surface-container border border-outline-variant rounded-lg p-0.5">
            <button
              type="button"
              aria-label="Grid View"
              onClick={() => setViewMode('grid')}
              className={`px-2.5 py-1.5 rounded-sm flex items-center ${
                viewMode === 'grid'
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <LayoutGrid className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              aria-label="List View"
              onClick={() => setViewMode('list')}
              className={`px-2.5 py-1.5 rounded-sm flex items-center ${
                viewMode === 'list'
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <List className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Quick-Access Folder Strip & Primary Actions */}
      <div className="flex items-center justify-between gap-gutter-md flex-wrap">
        <div className="flex items-center gap-gutter-sm flex-wrap">
          {FOLDERS.map((folder) => {
            const active = activeFolder === folder && !search;
            return (
              <button
                key={folder}
                type="button"
                onClick={() => {
                  setSearch('');
                  setActiveFolder(folder);
                  setSelectedId(null);
                }}
                className={`px-3.5 py-1.5 rounded-full border font-label text-label-sm transition-colors ${
                  active
                    ? 'bg-primary-container border-primary/40 text-on-primary-container'
                    : 'bg-surface-container-high border-outline-variant text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {folder}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-gutter-sm flex-wrap">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm px-4 py-2 rounded-lg transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span>Upload from PC</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (selectedFile) downloadFileToPc(selectedFile);
              else pushToast('Select a file to download', 'info');
            }}
            className="inline-flex items-center gap-1.5 bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm px-4 py-2 rounded-lg hover:border-primary transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Download to PC</span>
          </button>
          <button
            type="button"
            onClick={handleNewFolder}
            className="inline-flex items-center gap-1.5 bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm px-4 py-2 rounded-lg hover:border-primary transition-colors"
          >
            <FolderPlus className="w-4 h-4" />
            <span>New Folder</span>
          </button>
          {selectedFile && (
            <button
              type="button"
              onClick={() => {
                deleteFileItem(selectedFile.id);
                setSelectedId(null);
              }}
              aria-label="Delete selected file"
              className="inline-flex items-center gap-1.5 bg-surface-container-high border border-outline-variant text-error font-label text-label-sm px-3 py-2 rounded-lg hover:bg-error-container hover:border-error/40 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Split Content: File Grid/List + Right-Side Drop Zone */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg min-h-0">
        {viewMode === 'grid' ? (
          <section className="lg:col-span-9 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-gutter-md content-start overflow-y-auto pr-1">
            {visibleFiles.map((item) => {
              const isSelected = selectedFile?.id === item.id;
              return (
                <article
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  onDoubleClick={() => downloadFileToPc(item)}
                  className={`bg-surface-container-high border rounded-lg p-gutter-md flex flex-col gap-gutter-sm transition-all cursor-pointer ${
                    isSelected
                      ? 'border-primary ring-2 ring-primary/15 shadow-sm'
                      : 'border-outline-variant hover:border-primary/60'
                  }`}
                >
                  {item.thumbnail ? (
                    <img
                      src={item.thumbnail}
                      alt={item.name}
                      className="w-full h-28 object-cover rounded-sm"
                    />
                  ) : (
                    <div className="w-full h-28 rounded-sm bg-surface-container border border-outline-variant flex items-center justify-center">
                      {renderIcon(item)}
                    </div>
                  )}
                  <div className="flex flex-col min-w-0">
                    <span className="font-headline text-title-md text-on-surface truncate">
                      {item.name}
                    </span>
                    <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                      {item.kind === 'folder' ? item.size : `${item.size} • ${item.dateLabel}`}
                    </span>
                  </div>
                </article>
              );
            })}
            {visibleFiles.length === 0 && (
              <div className="col-span-full py-16 text-center text-on-surface-variant bg-surface-container/60 border border-dashed border-outline-variant rounded-xl">
                No files in this folder yet. Drop files on the right or click &ldquo;Upload from PC&rdquo;.
              </div>
            )}
          </section>
        ) : (
          <section className="lg:col-span-9 bg-surface-container border border-outline-variant rounded-xl overflow-hidden h-fit">
            <div className="divide-y divide-outline-variant">
              {visibleFiles.map((item) => {
                const isSelected = selectedFile?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`flex items-center justify-between px-4 py-3 cursor-pointer transition-colors ${
                      isSelected ? 'bg-primary/5' : 'hover:bg-surface-container-low'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {item.thumbnail ? (
                        <img src={item.thumbnail} alt={item.name} className="w-10 h-10 object-cover rounded-sm shrink-0" />
                      ) : (
                        <div className="w-10 h-10 rounded-sm bg-surface-container-low border border-outline-variant flex items-center justify-center shrink-0 [&>svg]:w-5 [&>svg]:h-5">
                          {renderIcon(item)}
                        </div>
                      )}
                      <div className="flex flex-col min-w-0">
                        <span className="font-headline text-title-md text-on-surface truncate">{item.name}</span>
                        <span className="font-mono text-[11px] text-on-surface-variant truncate">{item.path}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">{item.size}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          downloadFileToPc(item);
                        }}
                        className="px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface"
                      >
                        Download
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

      {/* Right-Side Drop Zone */}
        <aside
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`lg:col-span-3 border-2 border-dashed rounded-xl p-gutter-xl flex flex-col items-center justify-center text-center gap-gutter-md cursor-pointer transition-all ${
            dragOver
              ? 'bg-primary/5 border-primary scale-[1.01]'
              : 'bg-surface-container/90 border-primary/40 hover:border-primary/70'
          }`}
        >
          <div className="w-14 h-14 rounded-full bg-primary/10 border border-primary/30 text-primary flex items-center justify-center">
            <CloudUpload className="w-7 h-7" />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-title-md text-on-surface">Instant PC-to-Phone Drop</h2>
            <p className="font-body text-body-sm text-on-surface-variant text-pretty">
              Drag &amp; drop files here (or click to browse) to send instantly to phone.
            </p>
          </div>
          <span className="font-mono text-mono-sm text-secondary">Up to 866 Mbps LAN</span>
        </aside>
      </div>

      {/* Inline New Folder Modal (Electron-safe replacement for window.prompt) */}
      {showNewFolderModal && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/30 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowNewFolderModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel border border-outline-variant rounded-xl p-6 max-w-md w-full shadow-2xl flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-md text-on-surface">
                New Folder in {activeFolder}
              </h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowNewFolderModal(false)}
                className="w-8 h-8 rounded-full hover:bg-surface-container-low flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') confirmNewFolder();
                if (e.key === 'Escape') setShowNewFolderModal(false);
              }}
              placeholder="e.g. Trip Photos"
              className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container border border-outline-variant focus:border-primary focus:outline-none text-body-md"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewFolderModal(false)}
                className="px-4 py-2 rounded-full bg-surface-container-low border border-outline-variant font-label text-label-sm text-on-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmNewFolder}
                className="px-5 py-2 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm"
              >
                Create Folder
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

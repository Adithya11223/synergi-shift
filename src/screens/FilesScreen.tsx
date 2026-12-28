import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clock,
  Image as ImageIcon,
  Film,
  Music,
  FileText,
  MessageCircle,
  Send,
  HardDrive,
  Search,
  LayoutGrid,
  List,
  RefreshCw,
  Upload,
  Download,
  Folder,
  FolderOpen,
  FileArchive,
  Smartphone,
  CloudUpload,
  ChevronRight,
  Play,
} from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';

type CategoryKey =
  | 'recent'
  | 'images'
  | 'videos'
  | 'audio'
  | 'documents'
  | 'whatsapp'
  | 'telegram'
  | 'storage';

interface RemoteItem {
  id: string;
  uriId: number;
  type: 'image' | 'video' | 'audio' | 'file' | 'path' | 'dir';
  kind: 'image' | 'video' | 'audio' | 'document' | 'apk' | 'archive' | 'folder';
  name: string;
  sizeBytes: number;
  itemCount?: number;
  modifiedMs: number;
  mime: string;
  path: string;
  hasThumb?: boolean;
}

interface SummaryData {
  ok: boolean;
  deviceName?: string;
  totalBytes?: number;
  usedBytes?: number;
  allFilesAccess?: boolean;
  counts?: Record<string, number>;
}

const CATEGORIES: Array<{ key: CategoryKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'recent', label: 'Recent files', icon: Clock },
  { key: 'images', label: 'Images', icon: ImageIcon },
  { key: 'videos', label: 'Videos', icon: Film },
  { key: 'audio', label: 'Audio', icon: Music },
  { key: 'documents', label: 'Documents', icon: FileText },
  { key: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
  { key: 'telegram', label: 'Telegram', icon: Send },
  { key: 'storage', label: 'Phone storage', icon: HardDrive },
];

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDate(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const FilesScreen: React.FC = () => {
  const {
    activeDevice,
    systemInfo,
    settings,
    uploadFilesFromPc,
    openDownloadFolder,
    pushToast,
    navigate,
  } = useSynergi();

  const port = systemInfo.serverPort || 47820;
  const apiBase = `http://127.0.0.1:${port}`;

  const [category, setCategory] = useState<CategoryKey>('recent');
  const [storagePath, setStoragePath] = useState('');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [items, setItems] = useState<RemoteItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [pcDragOver, setPcDragOver] = useState(false);
  const [saveDragOver, setSaveDragOver] = useState(false);
  const [savingName, setSavingName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchSummary = useCallback(async () => {
    try {
      const res = await fetch(`${apiBase}/api/phone-fs/summary`, { signal: AbortSignal.timeout(6000) });
      const data = await res.json();
      if (res.ok && data.ok) {
        setSummary(data);
        setErrorMsg(null);
      } else {
        setSummary(null);
        setErrorMsg(data.error || 'Connect your Android phone (v2.4.7+) to browse live phone files.');
      }
    } catch {
      setSummary(null);
      setErrorMsg('Open SYNERGi Shift v2.4.7+ on your phone to browse live files, photos, audio & WhatsApp.');
    }
  }, [apiBase]);

  const fetchList = useCallback(
    async (cat: CategoryKey, subPath: string, q: string) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ category: cat, limit: '200' });
        if (cat === 'storage' && subPath) qs.set('path', subPath);
        if (q.trim()) qs.set('q', q.trim());
        const res = await fetch(`${apiBase}/api/phone-fs/list?${qs.toString()}`, {
          signal: AbortSignal.timeout(12000),
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          setItems(data.items || []);
          setErrorMsg(null);
        } else {
          setItems([]);
          setErrorMsg(data.error || 'Could not load phone files.');
        }
      } catch {
        setItems([]);
        setErrorMsg('Phone file browser unreachable — update Android app to v2.4.7+ and stay on the same Wi-Fi.');
      } finally {
        setLoading(false);
      }
    },
    [apiBase]
  );

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary, activeDevice?.id]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      fetchList(category, storagePath, search);
    }, search ? 200 : 0);
    return () => window.clearTimeout(t);
  }, [category, storagePath, search, fetchList, activeDevice?.id]);

  const saveRemoteItemToDefaultFolder = async (item: RemoteItem) => {
    if (item.kind === 'folder') {
      setCategory('storage');
      setStoragePath(item.path);
      return;
    }
    setSavingName(item.name);
    try {
      const res = await fetch(`${apiBase}/api/phone-fs/save-to-downloads`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: item.name,
          uriId: item.uriId,
          type: item.type,
          path: item.path,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        pushToast(`Saved "${data.name}" → ${data.downloadDir}`, 'success');
      } else {
        pushToast(data.error || 'Failed to save file to download folder', 'error');
      }
    } catch {
      pushToast('Failed to reach phone for download', 'error');
    } finally {
      setSavingName(null);
    }
  };

  const handleSaveSelected = async () => {
    const chosen = items.filter((i) => selectedIds.has(i.id) && i.kind !== 'folder');
    if (chosen.length === 0) {
      pushToast('Select one or more files first (or drag any file to the right box)', 'info');
      return;
    }
    for (const item of chosen) {
      await saveRemoteItemToDefaultFolder(item);
    }
  };

  const handlePhoneItemDragStart = (e: React.DragEvent, item: RemoteItem) => {
    e.dataTransfer.setData('application/x-synergi-phone-item', JSON.stringify(item));
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleSaveDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setSaveDragOver(false);
    const raw = e.dataTransfer.getData('application/x-synergi-phone-item');
    if (raw) {
      try {
        const item = JSON.parse(raw) as RemoteItem;
        await saveRemoteItemToDefaultFolder(item);
      } catch {
        pushToast('Invalid dragged item', 'error');
      }
      return;
    }
    if (e.dataTransfer.files?.length) {
      uploadFilesFromPc(e.dataTransfer.files);
    }
  };

  const handlePcDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setPcDragOver(false);
    if (e.dataTransfer.files?.length) {
      uploadFilesFromPc(e.dataTransfer.files);
    }
  };

  const thumbUrl = (item: RemoteItem) => {
    const qs = new URLSearchParams();
    if (item.uriId > 0) qs.set('id', String(item.uriId));
    if (item.type) qs.set('type', item.type);
    if (item.path) qs.set('path', item.path);
    return `${apiBase}/api/phone-fs/thumb?${qs.toString()}`;
  };

  const renderIcon = (item: RemoteItem) => {
    if (item.kind === 'folder') return <Folder className="w-10 h-10 text-primary" />;
    if (item.kind === 'video') return <Film className="w-10 h-10 text-primary" />;
    if (item.kind === 'audio') return <Music className="w-10 h-10 text-secondary" />;
    if (item.kind === 'apk') return <Smartphone className="w-10 h-10 text-on-surface-variant" />;
    if (item.kind === 'archive') return <FileArchive className="w-10 h-10 text-primary" />;
    return <FileText className="w-10 h-10 text-secondary" />;
  };

  const usedGb = summary?.usedBytes ? summary.usedBytes / (1024 ** 3) : 0;
  const totalGb = summary?.totalBytes ? summary.totalBytes / (1024 ** 3) : 0;
  const pctUsed = totalGb > 0 ? Math.min(100, Math.round((usedGb / totalGb) * 100)) : 0;

  return (
    <div className="flex flex-col gap-4 h-full min-h-0">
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

      {/* Top Phone Storage Banner (vivo Office Kit style) */}
      <header className="glass-panel border border-outline-variant rounded-xl px-5 py-3.5 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-headline text-title-lg text-on-surface truncate">
                {summary?.deviceName || activeDevice?.name || 'No Phone Connected'}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full font-label text-[11px] ${
                  summary
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'bg-surface-container-low text-on-surface-variant'
                }`}
              >
                {summary ? 'Connected' : 'Offline'}
              </span>
            </div>
            {totalGb > 0 ? (
              <div className="flex items-center gap-2 mt-0.5">
                <span className="font-mono text-[11.5px] text-on-surface-variant tabular-nums">
                  Phone storage: {usedGb.toFixed(1)} GB / {totalGb.toFixed(0)} GB used
                </span>
                <div className="w-28 h-1.5 rounded-full bg-surface-container-low overflow-hidden hidden sm:block">
                  <div className="h-full bg-primary rounded-full" style={{ width: `${pctUsed}%` }} />
                </div>
              </div>
            ) : (
              <span className="font-body text-[12px] text-on-surface-variant">
                Default PC download path: <code className="font-mono text-[11px]">{settings.downloadFolder}</code>
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative w-56">
            <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search phone files..."
              className="w-full rounded-full bg-surface-container border border-outline-variant text-on-surface placeholder:text-on-surface-variant text-body-sm pl-9 pr-3 py-1.5 focus:border-primary focus:outline-none"
            />
          </div>
          <button
            type="button"
            title="Refresh"
            onClick={() => {
              fetchSummary();
              fetchList(category, storagePath, search);
            }}
            className="w-9 h-9 rounded-full bg-surface-container border border-outline-variant hover:border-primary flex items-center justify-center"
          >
            <RefreshCw className={`w-4 h-4 text-on-surface ${loading ? 'animate-spin' : ''}`} />
          </button>
          <div className="inline-flex bg-surface-container border border-outline-variant rounded-full p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-full ${viewMode === 'grid' ? 'bg-primary-container text-on-primary-container' : 'text-on-surface-variant'}`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-full ${viewMode === 'list' ? 'bg-primary-container text-on-primary-container' : 'text-on-surface-variant'}`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm px-4 py-2 rounded-full"
          >
            <Upload className="w-4 h-4" />
            Import PC files
          </button>
          <button
            type="button"
            onClick={handleSaveSelected}
            className="inline-flex items-center gap-1.5 bg-surface-container border border-outline-variant hover:border-primary text-on-surface font-label text-label-sm px-3.5 py-2 rounded-full"
          >
            <Download className="w-4 h-4 text-primary" />
            Save to PC
          </button>
        </div>
      </header>

      {/* Main 3-Column vivo-Office-Kit Layout: Category Rail | File Browser | Drag & Drop Rail */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0">
        {/* Left Category Rail with REAL Live Counts */}
        <aside className="lg:col-span-2 glass-panel border border-outline-variant rounded-xl p-2.5 flex flex-col gap-1 overflow-y-auto">
          <span className="px-2.5 py-1.5 font-headline text-title-md text-on-surface">File Manager</span>
          {CATEGORIES.map(({ key, label, icon: Icon }) => {
            const active = category === key;
            const count = summary?.counts?.[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setCategory(key);
                  setSearch('');
                  if (key !== 'storage') setStoragePath('');
                  setSelectedIds(new Set());
                }}
                className={`w-full px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-left transition-colors ${
                  active
                    ? 'bg-primary/10 text-primary font-semibold'
                    : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-[13.5px] truncate">{label}</span>
                </span>
                {typeof count === 'number' && (
                  <span className="font-mono text-[11px] tabular-nums opacity-75 shrink-0">
                    {count.toLocaleString()}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        {/* Center File Grid / List */}
        <section className="lg:col-span-7 flex flex-col gap-2.5 min-h-0">
          {category === 'storage' && (
            <div className="flex items-center gap-1.5 px-1 font-mono text-[12px] text-on-surface-variant flex-wrap">
              <button
                type="button"
                onClick={() => setStoragePath('')}
                className="hover:text-primary font-semibold"
              >
                Phone Storage
              </button>
              {storagePath
                .split('/')
                .filter(Boolean)
                .map((seg, i, arr) => {
                  const target = arr.slice(0, i + 1).join('/');
                  return (
                    <React.Fragment key={target}>
                      <ChevronRight className="w-3.5 h-3.5" />
                      <button
                        type="button"
                        onClick={() => setStoragePath(target)}
                        className="hover:text-primary"
                      >
                        {seg}
                      </button>
                    </React.Fragment>
                  );
                })}
            </div>
          )}

          {summary && !summary.allFilesAccess && (category === 'whatsapp' || category === 'telegram' || category === 'storage') && (
            <div className="px-4 py-2.5 rounded-xl bg-primary/10 border border-primary/25 text-[12.5px] text-primary">
              Tip: Enable <strong>Files &amp; Photos (All Files Access)</strong> on your phone under Settings → Manage Permissions to view every WhatsApp, Telegram &amp; folder item.
            </div>
          )}

          <div className="flex-1 overflow-y-auto pr-1 min-h-0">
            {errorMsg && items.length === 0 ? (
              <div className="h-full min-h-[260px] glass-panel border border-dashed border-outline-variant rounded-xl flex flex-col items-center justify-center text-center gap-3 p-8">
                <HardDrive className="w-10 h-10 text-on-surface-variant" />
                <p className="font-headline text-title-md text-on-surface">
                  {activeDevice ? 'Phone File Browser Waiting' : 'No Phone Connected'}
                </p>
                <p className="font-body text-body-sm text-on-surface-variant max-w-sm">{errorMsg}</p>
                {!activeDevice && (
                  <button
                    type="button"
                    onClick={() => navigate('connect')}
                    className="px-4 py-2 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm"
                  >
                    Connect Phone
                  </button>
                )}
              </div>
            ) : loading && items.length === 0 ? (
              <div className="h-48 flex items-center justify-center font-mono text-mono-sm text-on-surface-variant">
                Loading {category} from phone...
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 content-start">
                {items.map((item) => {
                  const selected = selectedIds.has(item.id);
                  return (
                    <article
                      key={item.id}
                      draggable={item.kind !== 'folder'}
                      onDragStart={(e) => handlePhoneItemDragStart(e, item)}
                      onClick={() => {
                        if (item.kind === 'folder') {
                          setStoragePath(item.path);
                          return;
                        }
                        setSelectedIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(item.id)) next.delete(item.id);
                          else next.add(item.id);
                          return next;
                        });
                      }}
                      onDoubleClick={() => saveRemoteItemToDefaultFolder(item)}
                      className={`bg-surface-container border rounded-xl p-2.5 flex flex-col gap-2 cursor-pointer transition-all ${
                        selected
                          ? 'border-primary ring-2 ring-primary/20'
                          : 'border-outline-variant hover:border-primary/60'
                      }`}
                      title="Drag to Save box or double-click to save to default download folder"
                    >
                      <div className="relative w-full h-24 rounded-lg bg-surface-container-low overflow-hidden flex items-center justify-center">
                        {item.hasThumb ? (
                          <img
                            src={thumbUrl(item)}
                            alt={item.name}
                            loading="lazy"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          renderIcon(item)
                        )}
                        {item.kind === 'video' && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                            <span className="w-8 h-8 rounded-full bg-white/85 text-on-surface flex items-center justify-center">
                              <Play className="w-4 h-4 ml-0.5" />
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-headline text-[12.5px] font-semibold text-on-surface truncate">
                          {item.name}
                        </span>
                        <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                          {item.kind === 'folder'
                            ? `${item.itemCount ?? item.sizeBytes} items`
                            : `${formatBytes(item.sizeBytes)} • ${formatDate(item.modifiedMs)}`}
                        </span>
                      </div>
                    </article>
                  );
                })}
                {!loading && items.length === 0 && (
                  <div className="col-span-full py-12 text-center text-body-sm text-on-surface-variant bg-surface-container/60 border border-dashed border-outline-variant rounded-xl">
                    No files found in {category}.
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-surface-container border border-outline-variant rounded-xl overflow-hidden divide-y divide-outline-variant">
                {items.map((item) => (
                  <div
                    key={item.id}
                    draggable={item.kind !== 'folder'}
                    onDragStart={(e) => handlePhoneItemDragStart(e, item)}
                    onClick={() => (item.kind === 'folder' ? setStoragePath(item.path) : saveRemoteItemToDefaultFolder(item))}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-surface-container-low cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-md bg-surface-container-low overflow-hidden flex items-center justify-center shrink-0 [&>svg]:w-5 [&>svg]:h-5">
                        {item.hasThumb ? (
                          <img src={thumbUrl(item)} alt="" loading="lazy" className="w-full h-full object-cover" />
                        ) : (
                          renderIcon(item)
                        )}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-headline text-[13.5px] font-semibold text-on-surface truncate">
                          {item.name}
                        </span>
                        <span className="font-mono text-[11px] text-on-surface-variant truncate">{item.path}</span>
                      </div>
                    </div>
                    <span className="font-mono text-[11.5px] text-on-surface-variant whitespace-nowrap shrink-0 tabular-nums">
                      {item.kind === 'folder' ? `${item.itemCount ?? 0} items` : formatBytes(item.sizeBytes)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right Dual Drop Zones: Phone -> PC Default Folder AND PC -> Phone */}
        <aside className="lg:col-span-3 flex flex-col gap-3 min-h-0">
          {/* Drop Phone File here to save straight into default download folder */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setSaveDragOver(true);
            }}
            onDragLeave={() => setSaveDragOver(false)}
            onDrop={handleSaveDrop}
            className={`flex-1 border-2 border-dashed rounded-xl p-5 flex flex-col items-center justify-center text-center gap-2.5 transition-all ${
              saveDragOver
                ? 'bg-secondary-container/40 border-secondary scale-[1.01]'
                : 'bg-surface-container/90 border-secondary/45 hover:border-secondary'
            }`}
          >
            <div className="w-12 h-12 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center">
              <Download className="w-6 h-6" />
            </div>
            <h3 className="font-headline text-title-md text-on-surface">
              {savingName ? `Saving ${savingName}...` : 'Drop Mobile File to PC'}
            </h3>
            <p className="font-body text-[12px] text-on-surface-variant">
              Drag any phone file here (or double-click it) to save directly into your default download folder:
            </p>
            <code className="font-mono text-[11px] text-on-surface bg-surface-container-low px-2.5 py-1 rounded-md max-w-full truncate">
              {settings.downloadFolder}
            </code>
            <button
              type="button"
              onClick={openDownloadFolder}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant hover:border-secondary font-label text-[11.5px] text-on-surface"
            >
              <FolderOpen className="w-3.5 h-3.5 text-secondary" />
              Open Folder
            </button>
          </div>

          {/* Drop PC File here to send instantly to Phone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setPcDragOver(true);
            }}
            onDragLeave={() => setPcDragOver(false)}
            onDrop={handlePcDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`flex-1 border-2 border-dashed rounded-xl p-5 flex flex-col items-center justify-center text-center gap-2.5 cursor-pointer transition-all ${
              pcDragOver
                ? 'bg-primary/10 border-primary scale-[1.01]'
                : 'bg-surface-container/90 border-primary/40 hover:border-primary'
            }`}
          >
            <div className="w-12 h-12 rounded-full bg-primary/10 border border-primary/25 text-primary flex items-center justify-center">
              <CloudUpload className="w-6 h-6" />
            </div>
            <h3 className="font-headline text-title-md text-on-surface">Instant PC-to-Phone Drop</h3>
            <p className="font-body text-[12px] text-on-surface-variant">
              Drag files from Finder / Explorer (or click to browse) to send straight to your phone.
            </p>
            <span className="font-mono text-[11px] text-secondary">Direct Wi-Fi LAN</span>
          </div>
        </aside>
      </div>
    </div>
  );
};

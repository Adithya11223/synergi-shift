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
  X,
  ChevronLeft,
  CheckSquare,
  Square as SquareIcon,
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
  const [previewItem, setPreviewItem] = useState<RemoteItem | null>(null);
  const [pcDragOver, setPcDragOver] = useState(false);
  const [saveDragOver, setSaveDragOver] = useState(false);
  const [draggingPhoneItem, setDraggingPhoneItem] = useState(false);
  const [savingName, setSavingName] = useState<string | null>(null);
  const preparedKeysRef = useRef<Set<string>>(new Set());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const dragKeyOf = (item: RemoteItem) => `${item.uriId || 0}:${item.type || ''}:${item.path || ''}:${item.name}`;

  const prefetchForNativeDrag = (item: RemoteItem) => {
    if (!window.synergi?.prepareDragFile || item.kind === 'folder') return;
    if (item.sizeBytes > 40 * 1024 * 1024) return; // skip huge videos on hover prefetch
    const k = dragKeyOf(item);
    if (preparedKeysRef.current.has(k)) return;
    window.synergi.prepareDragFile({
      name: item.name,
      uriId: item.uriId,
      type: item.type,
      path: item.path,
    }).then((res) => {
      if (res?.ok) preparedKeysRef.current.add(k);
    }).catch(() => {});
  };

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

  const fileStreamUrl = (item: RemoteItem) => {
    const qs = new URLSearchParams();
    if (item.uriId > 0) qs.set('id', String(item.uriId));
    if (item.type) qs.set('type', item.type);
    if (item.path) qs.set('path', item.path);
    qs.set('name', item.name);
    return `${apiBase}/api/phone-fs/download?${qs.toString()}`;
  };

  const previewableItems = items.filter((i) => i.kind === 'image' || i.kind === 'video');
  const stepPreview = (delta: number) => {
    if (!previewItem || previewableItems.length === 0) return;
    const idx = previewableItems.findIndex((i) => i.id === previewItem.id);
    const nextIdx = (idx + delta + previewableItems.length) % previewableItems.length;
    setPreviewItem(previewableItems[nextIdx]);
  };

  useEffect(() => {
    if (!previewItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewItem(null);
      if (e.key === 'ArrowRight') stepPreview(1);
      if (e.key === 'ArrowLeft') stepPreview(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectableItems = items.filter((i) => i.kind !== 'folder');
  const allSelected = selectableItems.length > 0 && selectableItems.every((i) => selectedIds.has(i.id));
  const toggleSelectAll = () => {
    if (allSelected) setSelectedIds(new Set());
    else setSelectedIds(new Set(selectableItems.map((i) => i.id)));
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
    setDraggingPhoneItem(true);
    const k = dragKeyOf(item);
    // Real native OS drag-out (works straight into Desktop, Finder, Explorer, WhatsApp, Mail, Chrome!)
    if (window.synergi?.startNativeDrag && preparedKeysRef.current.has(k)) {
      e.preventDefault();
      window.synergi.startNativeDrag({
        name: item.name,
        uriId: item.uriId,
        type: item.type,
        path: item.path,
      });
      window.setTimeout(() => setDraggingPhoneItem(false), 300);
      return;
    }
    const payload = selectedIds.has(item.id) && selectedIds.size > 1
      ? items.filter((i) => selectedIds.has(i.id) && i.kind !== 'folder')
      : [item];
    e.dataTransfer.setData('application/x-synergi-phone-item', JSON.stringify(payload));
    const url = fileStreamUrl(item);
    e.dataTransfer.setData('DownloadURL', `${item.mime || 'application/octet-stream'}:${item.name}:${url}`);
    e.dataTransfer.setData('text/plain', url);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleSaveDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSaveDragOver(false);
    setPcDragOver(false);
    setDraggingPhoneItem(false);
    const raw = e.dataTransfer.getData('application/x-synergi-phone-item');
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        const list = Array.isArray(parsed) ? (parsed as RemoteItem[]) : [parsed as RemoteItem];
        for (const item of list) {
          await saveRemoteItemToDefaultFolder(item);
        }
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
    e.stopPropagation();
    setPcDragOver(false);
    setDraggingPhoneItem(false);
    const raw = e.dataTransfer.getData('application/x-synergi-phone-item');
    if (raw) {
      // Internal phone item dropped onto the file area -> ignore (only save bar triggers download)
      return;
    }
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
            onClick={toggleSelectAll}
            className="inline-flex items-center gap-1.5 bg-surface-container border border-outline-variant hover:border-primary text-on-surface font-label text-label-sm px-3 py-2 rounded-full"
          >
            {allSelected ? <CheckSquare className="w-4 h-4 text-primary" /> : <SquareIcon className="w-4 h-4" />}
            {selectedIds.size > 0 ? `${selectedIds.size} selected` : 'Select all'}
          </button>
          <button
            type="button"
            onClick={handleSaveSelected}
            className="inline-flex items-center gap-1.5 bg-surface-container border border-outline-variant hover:border-primary text-on-surface font-label text-label-sm px-3.5 py-2 rounded-full"
          >
            <Download className="w-4 h-4 text-primary" />
            {selectedIds.size > 0 ? `Save ${selectedIds.size} to PC` : 'Save to PC'}
          </button>
        </div>
      </header>

      {/* Main 2-Pane Stitch Layout: Side Category Rail on >=768px (shows file grid immediately even at 820px!) */}
      <div className="flex-1 flex flex-col md:flex-row gap-3.5 min-h-0">
        {/* Left Category Rail (horizontal scrollable pills below md, sleek rail on md+) */}
        <aside className="w-full md:w-[186px] lg:w-[216px] shrink-0 glass-panel border border-outline-variant/45 rounded-lg p-2.5 flex flex-row md:flex-col justify-between gap-2 overflow-x-auto md:overflow-y-auto">
          <div className="flex flex-row md:flex-col gap-1 shrink-0">
            <span className="hidden md:block px-2.5 pb-1.5 font-label text-label-sm text-on-surface-variant">Categories</span>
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
                  className={`md:w-full px-3 py-1.5 md:py-2 rounded-DEFAULT flex items-center justify-between gap-2 text-left shrink-0 whitespace-nowrap ${
                    active
                      ? 'bg-primary-container text-on-primary-container font-semibold shadow-sm'
                      : 'text-on-surface-variant hover:bg-surface-container-high/70 hover:text-on-surface'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="text-[12.5px] md:text-[13px] truncate">{label}</span>
                  </span>
                  {typeof count === 'number' && (
                    <span className={`font-mono text-[10.5px] tabular-nums shrink-0 ${active ? 'opacity-90' : 'opacity-65'}`}>
                      {count.toLocaleString()}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {totalGb > 0 && (
            <div className="hidden md:flex p-2.5 rounded-DEFAULT bg-surface-container-low/75 border border-outline-variant/35 flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
                <span>Storage</span>
                <span className="font-mono tabular-nums">{pctUsed}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-outline-variant/35 overflow-hidden">
                <div className="h-full bg-primary-container rounded-full" style={{ width: `${pctUsed}%` }} />
              </div>
              <span className="font-body text-[11px] text-on-surface-variant tabular-nums">
                {usedGb.toFixed(0)} GB of {totalGb.toFixed(0)} GB used
              </span>
            </div>
          )}
        </aside>

        {/* Center Full-Width File Grid / List — Drop ANYWHERE from Finder/Explorer to send to phone! */}
        <section
          className="relative flex-1 min-w-0 flex flex-col gap-3 min-h-0"
          onDragOver={(e) => {
            if (!draggingPhoneItem && e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
              setPcDragOver(true);
            }
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setPcDragOver(false);
          }}
          onDrop={handlePcDrop}
        >
          {pcDragOver && !draggingPhoneItem && (
            <div className="pointer-events-none absolute inset-0 z-30 rounded-xl bg-primary-container/15 backdrop-blur-sm border-2 border-dashed border-primary flex flex-col items-center justify-center gap-2 text-center">
              <CloudUpload className="w-10 h-10 text-primary" />
              <span className="font-headline text-title-lg text-on-surface">
                Drop files anywhere to send to {activeDevice?.name || 'your phone'}
              </span>
            </div>
          )}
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
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 content-start">
                {items.map((item) => {
                  const selected = selectedIds.has(item.id);
                  return (
                    <article
                      key={item.id}
                      draggable={item.kind !== 'folder'}
                      onPointerEnter={() => prefetchForNativeDrag(item)}
                      onPointerDown={() => prefetchForNativeDrag(item)}
                      onDragStart={(e) => handlePhoneItemDragStart(e, item)}
                      onDragEnd={() => {
                        setDraggingPhoneItem(false);
                        setSaveDragOver(false);
                      }}
                      onClick={() => {
                        if (item.kind === 'folder') {
                          setStoragePath(item.path);
                        } else if (item.kind === 'image' || item.kind === 'video') {
                          setPreviewItem(item);
                        } else {
                          toggleSelect(item.id);
                        }
                      }}
                      className={`group relative bg-surface-container border rounded-xl p-2.5 flex flex-col gap-2 cursor-pointer transition-all ${
                        selected
                          ? 'border-primary ring-2 ring-primary/20'
                          : 'border-outline-variant hover:border-primary/60'
                      }`}
                      title="Click photo/video to preview • Check box to multi-select • Drag to save box to download"
                    >
                      {item.kind !== 'folder' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSelect(item.id);
                          }}
                          aria-label={selected ? 'Deselect file' : 'Select file'}
                          className={`absolute top-2 right-2 z-10 w-6 h-6 rounded-[7px] flex items-center justify-center transition-all ${
                            selected
                              ? 'bg-primary-container text-on-primary-container shadow-md border border-primary'
                              : 'bg-black/45 text-white/90 border border-white/35 backdrop-blur-sm opacity-75 group-hover:opacity-100'
                          }`}
                        >
                          {selected ? <CheckSquare className="w-3.5 h-3.5" /> : <SquareIcon className="w-3.5 h-3.5" />}
                        </button>
                      )}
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
                          <div className="absolute inset-0 flex items-center justify-center bg-black/25 pointer-events-none">
                            <span className="w-9 h-9 rounded-full bg-black/60 backdrop-blur-sm border border-white/30 text-white flex items-center justify-center shadow-lg">
                              <Play className="w-4 h-4 ml-0.5 fill-white" />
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
                {items.map((item) => {
                  const selected = selectedIds.has(item.id);
                  return (
                    <div
                      key={item.id}
                      draggable={item.kind !== 'folder'}
                      onDragStart={(e) => handlePhoneItemDragStart(e, item)}
                      onClick={() => {
                        if (item.kind === 'folder') setStoragePath(item.path);
                        else if (item.kind === 'image' || item.kind === 'video') setPreviewItem(item);
                        else toggleSelect(item.id);
                      }}
                      className={`flex items-center justify-between gap-3 px-4 py-2.5 cursor-pointer ${
                        selected ? 'bg-primary/5' : 'hover:bg-surface-container-low'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.kind !== 'folder' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSelect(item.id);
                            }}
                            className="shrink-0 text-primary"
                          >
                            {selected ? <CheckSquare className="w-4 h-4" /> : <SquareIcon className="w-4 h-4 text-outline" />}
                          </button>
                        )}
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
                  );
                })}
              </div>
            )}
          </div>
          {/* Subtle Stitch Bottom Dual Drop-Zone Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 shrink-0">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setSaveDragOver(true);
              }}
              onDragLeave={() => setSaveDragOver(false)}
              onDrop={handleSaveDrop}
              className={`border-2 border-dashed rounded-DEFAULT px-4 py-3 flex items-center justify-between gap-3 transition-all ${
                saveDragOver || draggingPhoneItem
                  ? 'bg-secondary-container/45 border-secondary scale-[1.01] shadow-md'
                  : 'bg-surface-container/75 border-outline-variant/60 hover:border-secondary'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Download className="w-4 h-4 text-secondary shrink-0" />
                <span className="font-body text-[12.5px] text-on-surface-variant truncate">
                  {savingName ? `Saving ${savingName}...` : 'Drop a phone file here to save to PC'}
                </span>
              </div>
              <button
                type="button"
                onClick={openDownloadFolder}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-low border border-outline-variant/50 font-label text-[11px] text-on-surface shrink-0"
              >
                <FolderOpen className="w-3 h-3 text-secondary" />
                Open
              </button>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setPcDragOver(true);
              }}
              onDragLeave={() => setPcDragOver(false)}
              onDrop={handlePcDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border border-dashed rounded-DEFAULT px-4 py-2.5 flex items-center gap-2.5 cursor-pointer transition-all ${
                pcDragOver
                  ? 'bg-primary-container/15 border-primary'
                  : 'bg-surface-container/75 border-outline-variant/60 hover:border-primary'
              }`}
            >
              <CloudUpload className="w-4 h-4 text-primary shrink-0" />
              <span className="font-body text-[12.5px] text-on-surface-variant truncate">
                Drop files here to send to {activeDevice?.name || 'your phone'}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Full-Screen Frosted Image & Video Preview Lightbox */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center p-6 gap-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl flex items-center justify-between gap-3 text-white"
          >
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-title-md truncate">{previewItem.name}</span>
              <span className="font-mono text-[12px] text-white/70">
                {formatBytes(previewItem.sizeBytes)} • {formatDate(previewItem.modifiedMs)}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => saveRemoteItemToDefaultFolder(previewItem)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm"
              >
                <Download className="w-4 h-4" />
                Save to PC
              </button>
              <button
                type="button"
                aria-label="Close Preview"
                onClick={() => setPreviewItem(null)}
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-5xl flex-1 min-h-0 flex items-center justify-center"
          >
            <button
              type="button"
              aria-label="Previous"
              onClick={() => stepPreview(-1)}
              className="absolute left-2 z-10 w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            {previewItem.kind === 'video' ? (
              <video
                key={previewItem.id}
                src={fileStreamUrl(previewItem)}
                controls
                autoPlay
                className="max-h-full max-w-full rounded-xl shadow-2xl bg-black"
              />
            ) : (
              <img
                key={previewItem.id}
                src={fileStreamUrl(previewItem)}
                alt={previewItem.name}
                className="max-h-full max-w-full object-contain rounded-xl shadow-2xl"
              />
            )}

            <button
              type="button"
              aria-label="Next"
              onClick={() => stepPreview(1)}
              className="absolute right-2 z-10 w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

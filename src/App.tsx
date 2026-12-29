import React from 'react';
import { SynergiProvider, useSynergi } from './context/SynergiContext';
import { ThemeProvider } from './context/ThemeContext';
import { Sidebar } from './components/Sidebar';
import { ToastHost } from './components/ToastHost';
import { AppCastModal } from './components/AppCastModal';
import { MediaCapturePopup } from './components/MediaCapturePopup';
import { CallHandoffPopup } from './components/CallHandoffPopup';
import { TransferFloatingPill } from './components/TransferFloatingPill';
import { OtpPopup } from './components/OtpPopup';
import { SplashIntro } from './components/SplashIntro';
import { ConnectScreen } from './screens/ConnectScreen';
import { FilesScreen } from './screens/FilesScreen';
import { TransfersScreen } from './screens/TransfersScreen';
import { GalleryScreen } from './screens/GalleryScreen';
import { PhotoPreviewScreen } from './screens/PhotoPreviewScreen';
import { MirrorScreen } from './screens/MirrorScreen';
import { WebcamScreen } from './screens/WebcamScreen';
import { HotspotScreen } from './screens/HotspotScreen';
import { ClipboardScreen } from './screens/ClipboardScreen';
import { NotesScreen } from './screens/NotesScreen';
import { NotificationsScreen } from './screens/NotificationsScreen';
import { DiagnosticsScreen } from './screens/DiagnosticsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { VersionsScreen } from './screens/VersionsScreen';

const WorkspaceShell: React.FC = () => {
  const { route, toasts, dismissToast, availableUpdate, dismissUpdateBanner, navigate, systemInfo, checkingUpdate } = useSynergi();

  const renderScreen = () => {
    switch (route) {
      case 'connect':
        return <ConnectScreen />;
      case 'files':
        return <FilesScreen />;
      case 'transfers':
        return <TransfersScreen />;
      case 'gallery':
        return <GalleryScreen />;
      case 'photo-preview':
        return <PhotoPreviewScreen />;
      case 'mirror':
        return <MirrorScreen />;
      case 'webcam':
        return <WebcamScreen />;
      case 'hotspot':
        return <HotspotScreen />;
      case 'clipboard':
        return <ClipboardScreen />;
      case 'notes':
        return <NotesScreen />;
      case 'notifications':
        return <NotificationsScreen />;
      case 'diagnostics':
        return <DiagnosticsScreen />;
      case 'settings':
        return <SettingsScreen />;
      case 'versions':
        return <VersionsScreen />;
      default:
        return <ConnectScreen />;
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex min-w-0">
      <Sidebar />
      <main className="flex-1 h-full overflow-y-auto overflow-x-hidden p-4 sm:p-5 lg:p-gutter-xl min-w-0 flex flex-col gap-gutter-md">
        {availableUpdate && (
          <div className="glass-panel border border-outline-variant/60 rounded-lg px-4 py-3 flex items-center justify-between gap-3 flex-wrap screen-enter">
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-on-surface">
                Update available: SYNERGi Shift v{availableUpdate.version}
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">
                A newer version is ready to download.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('versions')}
                className="px-3 py-1.5 rounded-full bg-surface-container border border-outline-variant/70 font-label text-label-sm text-on-surface"
              >
                What&apos;s New
              </button>
              <a
                href={availableUpdate.downloadUrl}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => {
                  if (window.synergi?.isElectron) {
                    e.preventDefault();
                    void window.synergi.openExternal(availableUpdate.downloadUrl);
                  }
                }}
                className="px-4 py-1.5 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-sm"
              >
                Download
              </a>
              <button
                type="button"
                onClick={dismissUpdateBanner}
                className="px-2 py-1 text-on-surface-variant hover:text-on-surface font-label text-label-sm"
              >
                Later
              </button>
            </div>
          </div>
        )}
        <div key={route} className="screen-enter flex-1 min-h-0 flex flex-col">
          {renderScreen()}
        </div>
      </main>
      <AppCastModal />
      <TransferFloatingPill />
      <CallHandoffPopup />
      <OtpPopup />
      <MediaCapturePopup />
      {checkingUpdate && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[70] glass-panel border border-outline-variant/60 rounded-full px-4 py-2 flex items-center gap-2.5 shadow-lg text-[12.5px] font-label text-on-surface screen-enter">
          <span className="w-3.5 h-3.5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          <span>Checking for updates...</span>
        </div>
      )}
      <ToastHost toasts={toasts} onDismiss={dismissToast} />
      <SplashIntro version={systemInfo.version} />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <SynergiProvider>
        <WorkspaceShell />
      </SynergiProvider>
    </ThemeProvider>
  );
};

export default App;

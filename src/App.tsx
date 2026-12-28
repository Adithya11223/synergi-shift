import React from 'react';
import { SynergiProvider, useSynergi } from './context/SynergiContext';
import { Sidebar } from './components/Sidebar';
import { ToastHost } from './components/ToastHost';
import { AppCastModal } from './components/AppCastModal';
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
  const { route, toasts, dismissToast } = useSynergi();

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
    <div className="h-screen w-screen overflow-hidden flex">
      <Sidebar />
      <main className="flex-1 h-full overflow-y-auto p-gutter-xl min-w-0 flex flex-col">
        {renderScreen()}
      </main>
      <AppCastModal />
      <ToastHost toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <SynergiProvider>
      <WorkspaceShell />
    </SynergiProvider>
  );
};

export default App;

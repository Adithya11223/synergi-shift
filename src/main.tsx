import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { FloatingMirrorWindow } from './components/FloatingMirrorWindow';
import './index.css';

const isFloatingMirror = window.location.hash === '#floating-mirror';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isFloatingMirror ? <FloatingMirrorWindow /> : <App />}
  </React.StrictMode>
);

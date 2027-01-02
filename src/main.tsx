import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { WebSearchApp } from './components/WebSearchApp.tsx';
import { isNativeDesktop } from './utils/nativeBridge';
import './index.css';

// Pure tao + wry desktop host injects window.__FOGSER_DESKTOP__ = true before boot,
// loading the full frameless browser shell (sidebar, tab bar, address bar, window controls).
// Regular web visitors receive the standalone Google-style Fogser Search engine only.
const Root = isNativeDesktop() ? App : WebSearchApp;

createRoot(document.getElementById('root')!).render(<Root />);

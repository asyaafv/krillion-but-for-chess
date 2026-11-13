import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import '@fontsource/nunito/latin-500.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import './index.css';
import App from './App.tsx';
import { ErrorBoundary } from './app/ErrorBoundary';
import { installAudioUnlock } from './lib/sound';
import { runMigrations } from './lib/storage';

runMigrations();
installAudioUnlock();

// Dev-only UI gallery (workstream D): http://localhost:5173/?demo=ui
// `import.meta.env.DEV` is false in production builds, so the gallery isn't shipped.
const Gallery = import.meta.env.DEV ? lazy(() => import('./screens/Gallery')) : null;
const demo = new URLSearchParams(window.location.search).get('demo');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <Suspense>{Gallery && demo === 'ui' ? <Gallery /> : <App />}</Suspense>
    </ErrorBoundary>
  </StrictMode>,
);

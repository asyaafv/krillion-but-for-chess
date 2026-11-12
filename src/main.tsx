import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';

// Dev-only UI gallery (workstream D): http://localhost:5173/?demo=ui
// `import.meta.env.DEV` is false in production builds, so the gallery isn't shipped.
const Gallery = import.meta.env.DEV ? lazy(() => import('./screens/Gallery')) : null;
const demo = new URLSearchParams(window.location.search).get('demo');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense>{Gallery && demo === 'ui' ? <Gallery /> : <App />}</Suspense>
  </StrictMode>,
);

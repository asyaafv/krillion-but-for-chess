import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../index.css';
import BoardDemo from './BoardDemo';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BoardDemo />
  </StrictMode>,
);

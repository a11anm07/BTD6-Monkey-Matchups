import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App, { currentEntity } from './App';
import { preloadDetails } from './data/loadDetails';

const initialEntity = currentEntity();
if (initialEntity) preloadDetails(initialEntity.id);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

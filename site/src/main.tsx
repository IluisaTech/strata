import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DialogHost, KitProvider, KIT_DEFAULTS, ToastRegion } from '@iluisa/strata/kit';
import { App } from './App';
import './styles.css';

// The site has no product behind it: the kit's defaults (a plain link, the
// thrown value's own message, Retry where offered, no trace look-up). One
// DialogHost and one ToastRegion at the root, as Get started says: the
// examples raise confirms and toasts, and never mount their own.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <KitProvider value={KIT_DEFAULTS}>
      <App />
      <DialogHost />
      <ToastRegion />
    </KitProvider>
  </StrictMode>,
);

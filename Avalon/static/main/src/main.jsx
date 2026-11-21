// Entry point of the Avalon Custom UI page (brief I3/I4).
// `view.theme.enable()` loads Jira's design tokens (light or dark, following
// the user's Jira theme) into this iframe, so every `var(--ds-*)` colour and
// every Atlaskit component matches Jira.
import React from 'react';
import { createRoot } from 'react-dom/client';
import { view } from '@forge/bridge';
import '@atlaskit/css-reset';
import './styles.css';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';

view.theme.enable().catch(() => {
  // Outside Jira (e.g. `vite dev`) there is no theme to load; tokens fall back.
});

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);

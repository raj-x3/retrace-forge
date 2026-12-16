import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RetraceWorkspaceApp } from './components/app/RetraceWorkspaceApp';
import { forgeClientApi } from './services/forgeClientApi';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RetraceWorkspaceApp isStandaloneForge={true} apiClient={forgeClientApi} />
  </StrictMode>
);

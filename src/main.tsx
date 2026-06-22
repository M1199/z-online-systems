import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Silencing benign WebSocket connection rejection alerts originating from the sandbox HMR proxy
if (typeof window !== 'undefined') {
  const muteBenignWebSocketError = (event: PromiseRejectionEvent) => {
    const reasonStr = event.reason ? String(event.reason.message || event.reason) : '';
    if (
      reasonStr.includes('WebSocket') ||
      reasonStr.includes('websocket') ||
      reasonStr.includes('failed to connect')
    ) {
      event.preventDefault(); // Suppress browser runtime crash overlays
    }
  };

  window.addEventListener('unhandledrejection', muteBenignWebSocketError);

  // Also catch standard window error alerts for WebSocket failures
  window.addEventListener('error', (event) => {
    if (event.message && (event.message.includes('WebSocket') || event.message.includes('websocket'))) {
      event.preventDefault();
    }
  }, true);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);


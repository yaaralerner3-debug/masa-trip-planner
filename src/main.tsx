import './ui/fonts';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

createRoot(document.getElementById('root')!).render(<App />);

// Offline support + installable app (production only, so development and tests are not affected)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  // A new deploy: the new worker takes over and the page reloads once, so nobody keeps an old version.
  const hadWorker = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadWorker && !reloaded) { reloaded = true; location.reload(); } });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => reg.update()).catch(() => { /* private mode or unsupported: the site still works online */ });
  });
}

// Ask the browser to keep this site's saved data (choices, questionnaire answers, journal) instead of
// clearing it when space runs low or after a while without visits. Silent: no prompt on most browsers.
navigator.storage?.persist?.().catch(() => {});

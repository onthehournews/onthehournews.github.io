/* Registers the On The Hour News service worker. Loaded with defer; no inline JS needed. */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

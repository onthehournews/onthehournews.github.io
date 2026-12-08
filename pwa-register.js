/* Registers the On The Hour News service worker and exposes push helpers.
   window.othPushSubscribe(): subscribe this device to hourly push notifications.
   Throws Error with .reason 'unsupported' when push is unavailable (e.g. iOS Safari
   not running as an installed Home-Screen app); callers should fall back to plain
   Notification permission. Loaded with defer; no inline JS needed. */
const OTH_PUSH = 'https://oth-push.engpeterwaguih.workers.dev';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

function othB64ToUint8(base64) {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function othUnsupported() {
  return Object.assign(new Error('push unsupported'), { reason: 'unsupported' });
}

async function othReg() {
  if (!('serviceWorker' in navigator)) throw othUnsupported();
  return navigator.serviceWorker.ready;
}

window.othPushSubscribe = async function () {
  if (!('PushManager' in window) || !('Notification' in window)) throw othUnsupported();
  const reg = await othReg();
  const res = await fetch(OTH_PUSH + '/vapid.json');
  if (!res.ok) throw new Error('vapid fetch failed');
  const body = await res.json();
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: othB64ToUint8(body.publicKey)
  });
  const r = await fetch(OTH_PUSH + '/subscribe', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(sub)
  });
  if (!r.ok) throw new Error('subscribe failed');
  return true;
};

window.othPushIsSubscribed = async function () {
  try {
    if (!('PushManager' in window)) return false;
    const reg = await othReg();
    return !!(await reg.pushManager.getSubscription());
  } catch (e) {
    return false;
  }
};

window.othPushUnsubscribe = async function () {
  try {
    const reg = await othReg();
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch(OTH_PUSH + '/unsubscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ endpoint: sub.endpoint })
      }).catch(() => {});
      await sub.unsubscribe();
    }
  } catch (e) {}
};

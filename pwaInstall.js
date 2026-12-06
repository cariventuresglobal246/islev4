let controller;

export function createInstallController(browser = window) {
  let promptEvent = null;
  const listeners = new Set();
  const media = browser.matchMedia?.('(display-mode: standalone)');
  let installed = Boolean(media?.matches || browser.navigator?.standalone);
  const notify = () => listeners.forEach((listener) => listener());
  const onPrompt = (event) => { event.preventDefault(); promptEvent = event; notify(); };
  const onInstalled = () => { installed = true; promptEvent = null; notify(); };
  const onDisplayChange = () => { installed = Boolean(media?.matches || browser.navigator?.standalone); notify(); };
  browser.addEventListener('beforeinstallprompt', onPrompt);
  browser.addEventListener('appinstalled', onInstalled);
  media?.addEventListener?.('change', onDisplayChange);
  return {
    getSnapshot: () => ({ installed, ready: Boolean(promptEvent) }),
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    async install() {
      if (!promptEvent) return 'unavailable';
      const event = promptEvent;
      promptEvent = null;
      notify();
      await event.prompt();
      return (await event.userChoice)?.outcome || 'dismissed';
    },
    dispose() {
      browser.removeEventListener('beforeinstallprompt', onPrompt);
      browser.removeEventListener('appinstalled', onInstalled);
      media?.removeEventListener?.('change', onDisplayChange);
      listeners.clear();
    },
  };
}

export function getInstallController() {
  if (!controller) controller = createInstallController();
  return controller;
}

export function getInstallPlatform(browserNavigator = navigator) {
  const agent = browserNavigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(agent) || (/Macintosh/i.test(agent) && browserNavigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(agent)) return 'android';
  return 'desktop';
}

export function isSamsungInternet(browserNavigator = navigator) {
  const agent = browserNavigator.userAgent || '';
  return /Android/i.test(agent) && /SamsungBrowser\//i.test(agent);
}

export function initializePwa() {
  getInstallController();
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const register = () => navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
    .catch(() => { /* Online use and manual installation remain available. */ });
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

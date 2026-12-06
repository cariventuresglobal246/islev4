// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { createInstallController, getInstallPlatform, isSamsungInternet } from './pwaInstall';
let controller;
afterEach(() => { controller?.dispose(); vi.restoreAllMocks(); });
it('captures a prompt, uses it once, and does not fake installed status', async () => {
  controller = createInstallController(window);
  const event = new Event('beforeinstallprompt', { cancelable: true });
  event.prompt = vi.fn(async () => {});
  event.userChoice = Promise.resolve({ outcome: 'accepted' });
  const listener = vi.fn(); const unsubscribe = controller.subscribe(listener);
  window.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  expect(controller.getSnapshot()).toMatchObject({ ready: true, installed: false });
  expect(await controller.install()).toBe('accepted');
  expect(event.prompt).toHaveBeenCalledOnce();
  expect(await controller.install()).toBe('unavailable');
  expect(controller.getSnapshot().installed).toBe(false);
  window.dispatchEvent(new Event('appinstalled'));
  expect(controller.getSnapshot()).toEqual({ ready: false, installed: true });
  expect(listener).toHaveBeenCalled(); unsubscribe();
});
it('does not prompt without a supported install event', async () => {
  controller = createInstallController(window);
  expect(await controller.install()).toBe('unavailable');
});
it('cleans up event listeners', () => {
  controller = createInstallController(window); controller.dispose();
  window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true }));
  expect(controller.getSnapshot().ready).toBe(false);
});
it('handles phones, iPad desktop mode and ordinary computers', () => {
  expect(getInstallPlatform({ userAgent: 'iPhone' })).toBe('ios');
  expect(getInstallPlatform({ userAgent: 'Macintosh', maxTouchPoints: 5 })).toBe('ios');
  expect(getInstallPlatform({ userAgent: 'Android' })).toBe('android');
  expect(getInstallPlatform({ userAgent: 'Windows' })).toBe('desktop');
});
it('identifies Samsung Internet on Android without blocking Chrome or other devices', () => {
  expect(isSamsungInternet({ userAgent: 'Mozilla/5.0 (Linux; Android 15) SamsungBrowser/27.0 Chrome/125.0' })).toBe(true);
  expect(isSamsungInternet({ userAgent: 'Mozilla/5.0 (Linux; Android 15) Chrome/125.0' })).toBe(false);
  expect(isSamsungInternet({ userAgent: 'SamsungBrowser/27.0 Windows' })).toBe(false);
});

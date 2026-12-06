// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import InstallApp from '../InstallApp';
const state = vi.hoisted(() => ({ snapshot: { ready: false, installed: false }, install: vi.fn(), samsung: false }));
vi.mock('../pwaInstall', () => ({ getInstallPlatform: () => 'ios', isSamsungInternet: () => state.samsung, getInstallController: () => ({ getSnapshot: () => state.snapshot, subscribe: () => () => {}, install: state.install }) }));
beforeEach(() => { state.snapshot = { ready: false, installed: false }; state.install.mockReset(); state.samsung = false; });
afterEach(cleanup);
const mount = () => render(<MemoryRouter><InstallApp /></MemoryRouter>);
it('provides iOS instructions and platform choices when a prompt is unavailable', () => {
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'How to install' }));
  expect(document.activeElement.id).toBe('install-instructions');
  expect(screen.getByText(/Tap Share, then Add to Home Screen/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Android' }));
  expect(screen.getByText(/If Android shows a Play Protect warning/)).toBeVisible();
  expect(state.install).not.toHaveBeenCalled();
});
it('steers Samsung Internet users away from its install prompt', () => {
  state.samsung = true; state.snapshot.ready = true; mount();
  expect(screen.getByRole('alert')).toHaveTextContent('Do not bypass that warning');
  fireEvent.click(screen.getByRole('button', { name: 'Chrome install steps' }));
  expect(document.activeElement.id).toBe('install-instructions');
  expect(screen.getByText(/Open isleai.org\/install in Chrome/)).toBeVisible();
  expect(state.install).not.toHaveBeenCalled();
});
it('uses the browser prompt only after the Install button is clicked', async () => {
  state.snapshot.ready = true; state.install.mockResolvedValue('accepted'); mount();
  expect(state.install).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Install ISLE' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Installation requested'));
  expect(state.install).toHaveBeenCalledOnce();
});
it('offers Open ISLE when already installed', () => {
  state.snapshot.installed = true; mount();
  expect(screen.getByRole('link', { name: 'Open ISLE' })).toHaveAttribute('href', '/chat');
  expect(screen.queryByRole('button', { name: 'Install ISLE' })).not.toBeInTheDocument();
});
it('falls back to instructions after a failed install prompt', async () => {
  state.snapshot.ready = true; state.install.mockRejectedValue(new Error('unsupported')); mount();
  fireEvent.click(screen.getByRole('button', { name: 'Install ISLE' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Follow the browser instructions'));
});

// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://isleai.org/chat"}
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WanderlustNotifier from '../touristtabs/WanderlustNotifier';

const challenges = [{ id: 'nearby', title: 'Explore Barbados', latitude: 13.137757, longitude: -59.604003 }];
let watchPosition;
let clearWatch;

beforeEach(() => {
  watchPosition = vi.fn(() => 42);
  clearWatch = vi.fn();
  vi.stubGlobal('Notification', undefined);
  vi.stubGlobal('navigator', { geolocation: { watchPosition, clearWatch } });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Wanderlust on the production domain', () => {
  it('shows the card without requesting location or notifications on mount', () => {
    const requestPermission = vi.fn();
    vi.stubGlobal('Notification', { permission: 'default', requestPermission });
    render(<WanderlustNotifier challenges={challenges} />);
    expect(window.location.hostname).toBe('isleai.org');
    expect(screen.getByText('Wanderlust')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Enable nearby alerts' })).toBeVisible();
    expect(watchPosition).not.toHaveBeenCalled();
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it('enables nearby alerts only on click and stops the location watch on turn off', async () => {
    render(<WanderlustNotifier challenges={challenges} />);
    fireEvent.click(screen.getByRole('button', { name: 'Enable nearby alerts' }));
    await waitFor(() => expect(watchPosition).toHaveBeenCalledOnce());
    watchPosition.mock.calls[0][0]({ coords: { latitude: 13.137757, longitude: -59.604003 } });
    const notices = JSON.parse(localStorage.getItem('isle_wanderlust_notifications'));
    expect(notices[0]).toMatchObject({
      title: 'Wanderlust: Explore Barbados',
      destination: { latitude: 13.137757, longitude: -59.604003 },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Turn off' }));
    expect(clearWatch).toHaveBeenCalledWith(42);
    expect(screen.getByText('Wanderlust is off.')).toBeVisible();
  });

  it('cleans up an active location watch when leaving Challenges', async () => {
    const { unmount } = render(<WanderlustNotifier challenges={challenges} />);
    fireEvent.click(screen.getByRole('button', { name: 'Enable nearby alerts' }));
    await waitFor(() => expect(watchPosition).toHaveBeenCalledOnce());
    unmount();
    expect(clearWatch).toHaveBeenCalledWith(42);
  });

  it('keeps permission denial visible without starting location tracking', () => {
    vi.stubGlobal('Notification', { permission: 'denied' });
    render(<WanderlustNotifier challenges={challenges} />);
    fireEvent.click(screen.getByRole('button', { name: 'Enable nearby alerts' }));
    expect(screen.getByText('Allow notifications in your browser settings to enable Wanderlust.')).toBeVisible();
    expect(watchPosition).not.toHaveBeenCalled();
  });
});

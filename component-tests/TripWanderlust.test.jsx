// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import TripWanderlust from '../TripWanderlust';
vi.mock('../authToken', () => ({ getLiveAccessToken: async () => 'user-token', refreshAccessToken: vi.fn() }));
vi.mock('../lib/supabaseClient', () => ({ supabase: { auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }) } } }));
let watch, clear;
const view = (visible = true) => <><div id="orb-wanderlust-alert-controls" /><TripWanderlust visible={visible} /></>;
beforeEach(() => {
  watch = vi.fn(() => 9); clear = vi.fn();
  vi.stubGlobal('navigator', { geolocation: { watchPosition: watch, clearWatch: clear } });
  vi.stubGlobal('Notification', undefined);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ userId: 'u1', trips: [], wallet: { balance: 100, offers: [{ id: 'reward', title: 'Local bakery reward', points_cost: 10, country: 'Barbados', gps_latitude: 13.1, gps_longitude: -59.6 }] }, unavailable: [] }) }));
});
afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals(); });
it('shows only the opt-in control without requesting GPS or user data', () => {
  render(view());
  expect(screen.getByRole('button', { name: 'Enable nearby alerts' })).toBeVisible();
  expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
  expect(watch).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled();
});
it('publishes nearby wallet opportunities, avoids duplicate alerts and clears GPS on stop', async () => {
  const listener = vi.fn(); window.addEventListener('isle:wanderlust-notification', listener);
  try {
    render(view());
    fireEvent.click(screen.getByRole('button', { name: 'Enable nearby alerts' }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    watch.mock.calls[0][0]({ coords: { latitude: 13.1, longitude: -59.6 } });
    await waitFor(() => expect(listener).toHaveBeenCalledOnce());
    const note = listener.mock.calls[0][0].detail;
    expect(note).toMatchObject({ opportunityType: 'loyalty', ownerUserId: 'u1', destination: { latitude: 13.1, longitude: -59.6 } });
    expect(listener).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Turn off nearby alerts' }));
    expect(clear).toHaveBeenCalledWith(9);
  } finally { window.removeEventListener('isle:wanderlust-notification', listener); }
});
it('continues watching when the settings popover is closed and cleans up on unmount', async () => {
  const { rerender, unmount } = render(view());
  fireEvent.click(screen.getByRole('button', { name: 'Enable nearby alerts' }));
  await waitFor(() => expect(watch).toHaveBeenCalledOnce());
  rerender(view(false));
  expect(clear).not.toHaveBeenCalled();
  unmount(); expect(clear).toHaveBeenCalledWith(9);
});
it('upgrades a saved promo alert to a clearly marked area route despite its cooldown', async () => {
  const id = 'wanderlust:opportunity:promo:promo';
  localStorage.setItem('isle_wanderlust_notifications', JSON.stringify([{ id, opportunityType: 'promo', title: 'Old promo' }]));
  localStorage.setItem('wanderlust:u1:promo:promo', String(Date.now()));
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({
    userId: 'u1', trips: [], providerLocations: [{ id: 'provider', gps_latitude: 13.18672, gps_longitude: -59.63808, gps_is_approximate: true, gps_location_label: 'Holetown area, Barbados' }],
    wallet: { balance: 0, offers: [{ id: 'promo', title: 'BJJ promo', kind: 'promo_code', provider_entity_id: 'provider', points_cost: 10, country: 'Barbados' }] }, unavailable: [],
  }) }));
  render(view());
  fireEvent.click(screen.getByRole('button', { name: 'Enable nearby alerts' }));
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  watch.mock.calls[0][0]({ coords: { latitude: 13.1, longitude: -59.6 } });
  await waitFor(() => expect(JSON.parse(localStorage.getItem('isle_wanderlust_notifications'))[0]).toMatchObject({
    id, approximateLocation: true, routeVerified: false, destination: { latitude: 13.18672, longitude: -59.63808 },
  }));
});

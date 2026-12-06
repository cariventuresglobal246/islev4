// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ChallengeRouteButton from '../ChallengeRouteButton.jsx';
import { forgetWanderlustGps, rememberWanderlustGps } from '../wanderlustGps.js';

const note = { challengeTitle: 'Future Caribbean Demo Day', destination: { latitude: 13.186063375791148, longitude: -59.6361515644177 } };
beforeEach(() => { forgetWanderlustGps(); vi.stubEnv('VITE_GOOGLE_MAPS_EMBED_KEY', 'restricted-maps-key'); vi.stubGlobal('fetch', vi.fn()); });
afterEach(() => { cleanup(); forgetWanderlustGps(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('Wanderlust route display', () => {
  it('shows the destination map and usable directions when GPS works', async () => {
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: (success) => success({ coords: { latitude: 13.185, longitude: -59.635 } }) } });
    const user = userEvent.setup();
    render(<ChallengeRouteButton note={note} />);
    await user.click(screen.getByRole('button', { name: 'Show route to challenge' }));
    expect(screen.getByRole('dialog', { name: 'Route to challenge' })).toBeInTheDocument();
    const map = screen.getByTitle('Google Maps road route to the challenge');
    const url = new URL(map.getAttribute('src'));
    expect(url.pathname).toBe('/maps/embed/v1/directions');
    expect(url.searchParams.get('origin')).toBe('13.185,-59.635');
    expect(url.searchParams.get('destination')).toBe('13.186063375791148,-59.6361515644177');
    expect(map).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'View in Google Maps' })).toHaveAttribute('href', expect.stringContaining('query=13.186063375791148'));
    expect(screen.queryByRole('link', { name: /Open road directions/ })).not.toBeInTheDocument();
    expect(screen.getByText(/straight line/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close challenge route' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the map and directions available after GPS is denied', async () => {
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: (_success, failure) => failure({ code: 1 }) } });
    render(<ChallengeRouteButton note={note} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Show route to challenge' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Location permission is blocked');
    expect(screen.getByTitle('Google Maps preview of the challenge destination')).toHaveAttribute('src', expect.stringContaining('/maps/embed/v1/place?'));
    expect(screen.queryByRole('link', { name: /Open road directions/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try GPS again' })).toBeEnabled();
  });
  it('uses GPS already received for nearby alerts without requesting it again', async () => {
    rememberWanderlustGps({ latitude: 13.185, longitude: -59.635 });
    const getCurrentPosition = vi.fn();
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } });
    render(<ChallengeRouteButton note={note} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Show route to challenge' }));
    expect(screen.getByTitle('Google Maps road route to the challenge')).toHaveAttribute('src', expect.stringContaining('origin=13.185'));
    expect(getCurrentPosition).not.toHaveBeenCalled();
  });
  it('labels old offer routes as approximate area routes', () => {
    render(<ChallengeRouteButton note={{ ...note, opportunityType: 'promo' }} />);
    expect(screen.getByRole('button', { name: 'Show route to area' })).toBeInTheDocument();
  });
});

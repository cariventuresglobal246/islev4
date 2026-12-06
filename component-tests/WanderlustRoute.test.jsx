// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ChallengeRouteButton from '../ChallengeRouteButton';
import TriggerSuggestionSlider from '../TriggerSuggestionSlider';
vi.mock('../lib/supabaseClient', () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: [], error: null }) }) }) }) }) } }));
beforeEach(() => vi.stubEnv('VITE_GOOGLE_MAPS_EMBED_KEY', 'restricted-maps-key'));
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); vi.unstubAllEnvs(); });
describe('notification route and phrase controls', () => {
  it('requests fresh GPS only after pressing the notification button', async () => {
    const locate = vi.fn((success) => success({ coords: { latitude: 13.06, longitude: -59.55 } }));
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: locate } });
    render(<ChallengeRouteButton note={{ title: 'Be Bold', destination: { latitude: 13.06554, longitude: -59.54954 } }} />);
    expect(locate).not.toHaveBeenCalled();
    const routeButton = screen.getByRole('button', { name: 'Show route to challenge' });
    expect(routeButton).toHaveClass('challenge-route-trigger');
    expect(routeButton.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    fireEvent.click(routeButton);
    await waitFor(() => expect(screen.getByTitle('Google Maps road route to the challenge')).toBeInTheDocument());
    expect(locate).toHaveBeenCalledOnce();
    expect(screen.getByTitle('Google Maps road route to the challenge').src).toContain('destination=13.06554%2C-59.54954');
    expect(screen.queryByRole('link', { name: /Open road directions/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close challenge route' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('shows location denial inline instead of drawing a fabricated origin', async () => {
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (_ok, error) => error({ code: 1 }) } });
    render(<ChallengeRouteButton note={{ title: 'Be Bold', destination: { latitude: 13, longitude: -59 } }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show route to challenge' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Allow location access');
    expect(screen.getByTitle('Google Maps preview of the challenge destination')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Open road directions/ })).not.toBeInTheDocument();
  });
  it('does not show routing for notices without valid coordinates', () => {
    render(<ChallengeRouteButton note={{ title: 'Wanderlust is on' }} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it('toggles phrase chips and remembers the preference', () => {
    const select = vi.fn(); render(<TriggerSuggestionSlider onSelect={select} />);
    expect(screen.getByRole('button', { name: 'Show phrases to say' })).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Show phrases to say' }));
    expect(localStorage.getItem('isle_phrases_expanded')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /Suggested triggerPlan a trip to Barbados/ }));
    expect(select).toHaveBeenCalledWith('Plan a trip to Barbados.');
    fireEvent.click(screen.getByRole('button', { name: 'Hide phrases to say' }));
    expect(screen.queryByRole('button', { name: /Suggested triggerPlan a trip/ })).not.toBeInTheDocument();
  });
  it('shows centered accessible wallet and challenge quick actions', () => {
    const onOpenWallet = vi.fn(); const onOpenChallenges = vi.fn();
    const { container } = render(<TriggerSuggestionSlider onOpenWallet={onOpenWallet} onOpenChallenges={onOpenChallenges} />);
    expect(container.querySelector('.orb-quick-actions')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open rewards wallet' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open challenges' }));
    expect(onOpenWallet).toHaveBeenCalledOnce();
    expect(onOpenChallenges).toHaveBeenCalledOnce();
  });
});

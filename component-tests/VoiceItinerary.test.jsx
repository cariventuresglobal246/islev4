// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import VoiceLeisureComponent from '../VoiceLeisureComponent';
import { getLeisureVoiceIntent } from '../leisureVoiceIntent';

vi.mock('axios', () => ({ default: {
  get: vi.fn(),
  post: vi.fn().mockResolvedValue({ data: {} }),
  patch: vi.fn().mockResolvedValue({ data: {} }),
} }));
vi.mock('../authToken', () => ({
  getStoredAccessToken: () => 'test-token',
  getLiveAccessToken: async () => 'test-token',
}));
vi.mock('../lib/supabaseClient', () => ({ supabase: { auth: {
  getSession: async () => ({ data: { session: null } }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
} } }));
vi.mock('react-i18next', async (importOriginal) => ({
  ...await importOriginal(),
  useTranslation: () => ({ i18n: { language: 'en', resolvedLanguage: 'en' } }),
}));
vi.mock('../RewardsWallet', () => ({ default: () => null }));
vi.mock('../touristtabs/ChallengesTab', () => ({ default: () => null }));
vi.mock('../touristtabs/CollaborationTab', () => ({ default: () => null }));

beforeEach(() => {
  localStorage.clear();
  axios.get.mockImplementation(async (url) => ({ data: String(url).endsWith('/trip') ? {
    found: true,
    onboarding_id: '00000000-0000-4000-8000-000000000001',
    trip: {
      id: '00000000-0000-4000-8000-000000000002',
      start_date: '2099-10-01',
      end_date: '2099-10-07',
      destination_country: 'Barbados',
    },
    accommodation: { name: 'Test stay' },
    budget: { total: 100, spent: 0, categories: [] },
    tasks: [],
    selectedActivities: [],
    hasCompletedOnboarding: true,
  } : { data: [], total_spent: 0, categories: [] } }));
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('itinerary command presentation', () => {
  it.each(['show me my itinerary', 'show me my itenary', 'show me my trip callendar'])(
    'presents the saved trip calendar for %s', async (command) => {
      render(<MemoryRouter><VoiceLeisureComponent
        target={getLeisureVoiceIntent(command)} country="Barbados"
      /></MemoryRouter>);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: 'October 2099' })).toBeVisible();
      });
      expect(screen.queryByText('No active trip yet')).not.toBeInTheDocument();
    },
  );
});

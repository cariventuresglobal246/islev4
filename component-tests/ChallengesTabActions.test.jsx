// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import ChallengesTab from '../touristtabs/ChallengesTab.jsx';

vi.mock('axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('react-i18next', () => {
  const i18n = { language: 'en', resolvedLanguage: 'en', getResourceBundle: () => ({}) };
  return { useTranslation: () => ({ i18n }) };
});
vi.mock('../lib/supabaseClient', () => ({ supabase: {} }));
vi.mock('../touristtabs/WanderlustNotifier', () => ({ default: () => null }));
vi.mock('../PhotoCaptureScan', () => ({ default: () => <p>Photo scanner ready</p> }));

const tasks = ['Check in', 'Explore showcase', 'Attend demo', 'Complete finale'].map((title, index) => ({ id: `step-${index + 1}`, title, description: `Step ${index + 1}`, completion_mode: 'single_qr', requires_second_pass: false }));
const challenge = { id: 'demo-day-test', title: 'Future Caribbean Demo Day', status: 'Live', country: 'Barbados',
  competitor_type: 'for all', traveler_type: 'for all', details: 'Four on-site checkpoints', tasks,
  gps_latitude: 13.186063375791148, gps_longitude: -59.6361515644177 };

beforeEach(() => {
  axios.get.mockImplementation(async (url) => {
    if (url.includes('/onboarding/status')) return { data: { data: { traveler_type: 'tourist' } } };
    if (url.includes('tasks-progress')) return { data: { data: tasks.map(task => ({ ...task, pass: { status: 'pending' } })) } };
    if (url.includes('leaderboard')) return { data: { data: [], me: null } };
    if (url.includes('challenge-memberships/mine')) return { data: { data: [] } };
    return { data: { data: [challenge] } };
  });
  axios.post.mockResolvedValue({ data: { ok: true } });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('Challenge actions', () => {
  it('keeps a closed challenge Details modal open and lists all four tasks', async () => {
    axios.get.mockImplementation(async () => ({ data: { data: [{ ...challenge, status: 'Closed' }] } }));
    const user = userEvent.setup();
    render(<ChallengesTab S={{}} selectedCountryName="Barbados" />);
    await user.click(await screen.findByRole('button', { name: 'Details' }));
    const modal = screen.getByRole('dialog');
    expect(within(modal).getByText('Complete finale')).toBeInTheDocument();
    await waitFor(() => expect(modal).toHaveTextContent('This challenge is closed.'));
    await user.click(within(modal).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('joins, opens all task scan buttons, and loads the leaderboard', async () => {
    const user = userEvent.setup();
    render(<ChallengesTab S={{}} accessToken="test-token" selectedCountryName="Barbados" />);
    await user.click(await screen.findByRole('button', { name: 'Details' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Join Challenge' }));
    await waitFor(() => expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/challenges/demo-day-test/join'), expect.anything(), expect.anything()));
    await user.click(await within(screen.getByRole('dialog')).findByRole('button', { name: 'Earn Points' }));
    await waitFor(() => expect(within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Scan checkpoint QR' })).toHaveLength(4));
    await user.click(within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Scan checkpoint QR' })[0]);
    expect(within(screen.getByRole('dialog')).getByText('Photo scanner ready')).toBeInTheDocument();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    expect(within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Scan checkpoint QR' })).toHaveLength(4);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'Leaderboard' }));
    expect(await screen.findByText('No scores yet.')).toBeInTheDocument();
  });
});

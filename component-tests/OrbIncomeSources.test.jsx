// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import OrbBillsComponent from '../OrbBillsComponent';
import { getBillVoiceView } from '../billsVoiceIntent';

vi.mock('axios', () => ({ default: vi.fn() }));
vi.mock('../authToken', () => ({ getLiveAccessToken: async () => 'test-token', refreshAccessToken: vi.fn() }));

const summary = { monthlyIncome: 3500, incomeSources: [{ id: 'salary', name: 'Salary', monthlyAmount: 3000 }, { id: 'tutoring', name: 'Tutoring', monthlyAmount: 500 }] };
const openCard = () => render(<MemoryRouter><OrbBillsComponent view={getBillVoiceView('show me my income sources')} accessToken="test-token" /></MemoryRouter>);

beforeEach(() => {
  localStorage.clear();
  axios.mockReset();
  axios.mockResolvedValue({ data: { data: summary } });
  vi.stubGlobal('fetch', vi.fn());
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('orb Income Sources card', () => {
  it('keeps the selected guide when switching to Sprig and shows its assistant reply', async () => {
    const guide = { id: 'baking', title: 'Bajan baking', summary: 'Bake for local customers.', tasks: [], guide: { sections: [{ title: 'Startup costs', content: 'Price ingredients first.' }] } };
    axios.mockImplementation(async ({ url }) => {
      if (url.endsWith('/assist')) return { data: { data: { answer: 'Test one batch.' }, assistantLog: [{ question: 'Where do I begin?', answer: 'Test one batch.' }] } };
      if (url.endsWith('/guides/baking')) return { data: { data: guide } };
      if (url.endsWith('/guides')) return { data: { data: [guide] } };
      return { data: { data: summary } };
    });
    openCard(); await screen.findByText('Salary');
    fireEvent.click(screen.getByRole('tab', { name: 'Guide' }));
    fireEvent.click(await screen.findByRole('button', { name: /Bajan baking/ }));
    await screen.findByRole('heading', { name: 'Bajan baking' });
    fireEvent.click(screen.getByRole('tab', { name: 'Sprig' }));
    expect(await screen.findByRole('heading', { name: 'Bajan baking' })).toBeVisible();
    const question = await screen.findByLabelText(/Talk to Sprig about startup costs/);
    fireEvent.change(question, { target: { value: 'Where do I begin?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send to Sprig' }));
    expect(await screen.findByText('Test one batch.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Open full Guide' }));
    expect(screen.getByRole('tab', { name: 'Guide' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: 'Bajan baking' })).toBeVisible();
  });
  it('opens the existing centered card with saved sources and all income tabs', async () => {
    openCard();
    expect(await screen.findByText('Salary')).toBeVisible();
    expect(screen.getByText('Tutoring')).toBeVisible();
    expect(screen.getByRole('region', { name: 'Income Sources' })).toHaveClass('income-planner-card');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Active' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Ideas' }));
    expect(screen.getByRole('button', { name: 'Brainstorm ideas' })).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Guide' })).toBeVisible();
    expect(axios).toHaveBeenCalledWith(expect.objectContaining({ url: expect.stringContaining('/api/bills/financial-summary'), headers: { Authorization: 'Bearer test-token' } }));
    expect(fetch).not.toHaveBeenCalled();
    expect(axios).toHaveBeenCalledTimes(1);
  });
  it('retains the add-income action and refreshes sources after saving', async () => {
    openCard();
    await screen.findByText('Salary');
    axios.mockResolvedValue({ data: { data: { ...summary, incomeSources: [...summary.incomeSources, { id: 'freelance', name: 'Freelance', monthlyAmount: 100 }] } } });
    fireEvent.change(screen.getByPlaceholderText('Salary or side hustle'), { target: { value: 'Freelance' } });
    fireEvent.change(screen.getByPlaceholderText('Monthly amount'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('Freelance')).toBeVisible();
    expect(axios).toHaveBeenLastCalledWith(expect.objectContaining({ method: 'post', url: expect.stringContaining('/api/bills/income-sources'), data: { name: 'Freelance', monthlyAmount: 100 } }));
  });
  it('shows an empty state and API failures within the card', async () => {
    axios.mockRejectedValue(new Error('Income service unavailable'));
    openCard();
    await waitFor(() => expect(screen.getByText('Income service unavailable')).toBeVisible());
    expect(screen.getByText('No income sources recorded yet.')).toBeVisible();
    expect(screen.getByRole('region', { name: 'Income Sources' })).toBeVisible();
  });
});

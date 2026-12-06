// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import OrbBillsComponent from '../OrbBillsComponent.jsx';

const apiResponse = (data) => Promise.resolve({ ok: true, json: () => Promise.resolve({ data }) });

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn((url) => String(url).includes('financial-summary')
    ? apiResponse({ monthlyBills: 0, budgetLimit: null, goals: [] })
    : apiResponse([])));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('OrbBillsComponent bill-entry routing', () => {
  it.each([
    ['water', 'Water bill drill'],
    ['electricity', 'Electricity bill drill'],
    ['gas', 'Gas bill drill'],
    ['grocery_bill', 'Add Grocery Bill'],
  ])('renders the existing /bills entry UI for %s', async (view, title) => {
    render(<OrbBillsComponent view={view} accessToken="test-token" />);
    expect(await screen.findByRole('dialog', { name: title })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Manual/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /OCR upload/i })).toBeInTheDocument();
    await waitFor(() => expect(fetch).toHaveBeenCalled());
  });

  it('keeps the entry card visible when bill APIs fail', async () => {
    fetch.mockResolvedValue({ ok: false, status: 500, json: () => Promise.resolve({ error: 'Database unavailable' }) });
    render(<OrbBillsComponent view="water" accessToken="test-token" />);
    expect(await screen.findByRole('dialog', { name: 'Water bill drill' })).toBeInTheDocument();
  });
});

// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ChatBarBills from '../ChatBarBills.jsx';

afterEach(cleanup);

describe('ChatBarBills', () => {
  it('summarizes bills and the financial dashboard', () => {
    render(
      <ChatBarBills
        bills={[{ amount: 125.5 }, { amount: '74.50' }]}
        reminders
        financialSummary={{ monthlyIncome: 3200, calculatedSavings: 450, goals: [{ id: 1 }] }}
        onPrompt={vi.fn()}
        onAddBill={vi.fn()}
      />
    );

    expect(screen.getByRole('complementary', { name: 'Bills Agent tools' })).toBeInTheDocument();
    expect(screen.getByText('$200.00')).toBeInTheDocument();
    expect(screen.getByText('2 upcoming payments')).toBeInTheDocument();
    expect(screen.getByText('Reminders on')).toBeInTheDocument();
    expect(screen.getByText('$3,200.00')).toBeInTheDocument();
    expect(screen.getByText('$450.00')).toBeInTheDocument();
  });

  it('shows empty, loading, and error states', () => {
    render(
      <ChatBarBills
        loading
        error="Dashboard unavailable"
        onPrompt={vi.fn()}
        onAddBill={vi.fn()}
      />
    );

    expect(screen.getByText('$0.00')).toBeInTheDocument();
    expect(screen.getByText('0 upcoming payments')).toBeInTheDocument();
    expect(screen.getByText('Reminders off')).toBeInTheDocument();
    expect(screen.getByText('Dashboard unavailable')).toHaveClass('bills-chatbar-error');
  });

  it('sends the selected money-tool prompt', async () => {
    const user = userEvent.setup();
    const onPrompt = vi.fn();
    render(<ChatBarBills onPrompt={onPrompt} onAddBill={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /Energy coach/i }));

    expect(onPrompt).toHaveBeenCalledOnce();
    expect(onPrompt).toHaveBeenCalledWith(
      'Help me lower my energy bill. Ask about my appliances, household and routines.'
    );
  });

  it('opens budget chat and invokes Add another bill', async () => {
    const user = userEvent.setup();
    const onPrompt = vi.fn();
    const onAddBill = vi.fn();
    render(<ChatBarBills onPrompt={onPrompt} onAddBill={onAddBill} />);

    await user.click(screen.getByRole('button', { name: /Chat about my budget/i }));
    await user.click(screen.getByRole('button', { name: 'Add another bill' }));

    expect(onPrompt).toHaveBeenCalledWith(
      'Review my monthly bills and help me build a realistic Barbados budget. Ask one question at a time.'
    );
    expect(onAddBill).toHaveBeenCalledOnce();
  });

});

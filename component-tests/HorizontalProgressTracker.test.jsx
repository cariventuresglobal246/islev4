// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HorizontalProgressTracker from '../HorizontalProgressTracker.jsx';

afterEach(cleanup);

describe('Horizontal loyalty task tracker', () => {
  it('shows purchase-backed progress without allowing steps to be advanced manually', async () => {
    const onGoalClick = vi.fn();
    render(<HorizontalProgressTracker taskTitle="Cafe visits" currentPoints={15} targetPoints={60} discountPercent={10} onGoalClick={onGoalClick} />);

    expect(screen.getByText('15 / 60 points')).toBeInTheDocument();
    expect(screen.getByText('25% complete')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Cafe visits points progress' })).toHaveAttribute('aria-valuenow', '15');
    expect(screen.getByRole('progressbar', { name: 'Cafe visits points progress' })).toHaveAttribute('aria-valuemax', '60');
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await userEvent.setup().click(screen.getByRole('button', { name: /45 more points needed/ }));
    expect(onGoalClick).toHaveBeenCalledOnce();
    expect(screen.getByText('25% complete')).toBeInTheDocument();
  });

  it('marks a reached reward as redeemable', async () => {
    const onGoalClick = vi.fn();
    render(<HorizontalProgressTracker taskTitle="Cafe visits" currentPoints={60} targetPoints={60} discountPercent={10} onGoalClick={onGoalClick} />);

    expect(screen.getByText('100% complete')).toBeInTheDocument();
    expect(screen.getByText('10% off unlocked — select Reward to redeem')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: /goal reached. Click to redeem/ }));
    expect(onGoalClick).toHaveBeenCalledOnce();
  });

  it('keeps the line visible without inventing a goal when a task has no discount tier', () => {
    render(<HorizontalProgressTracker taskTitle="Cafe visits" currentPoints={15} />);
    expect(screen.getByRole('group', { name: 'Cafe visits discount goals' })).toBeInTheDocument();
    expect(screen.getByText('15 points earned')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cafe visits: no discount goal set' })).toBeDisabled();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });
});

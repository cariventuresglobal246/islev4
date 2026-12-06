// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SprigGuide from '../SprigGuide';

afterEach(cleanup);
const plan = { id: 'guide-1', title: 'Bajan baked goods', summary: 'Bake for local customers.', tasks: [{ id: 'task-1', title: 'Test your offer', description: 'Ask five customers.', completed: false }], guide: { sections: [{ title: 'Product or service', content: 'Sell coconut bread.', achievements: ['Test a batch'] }, { title: 'Startup costs', content: 'Begin with a small test budget.', advice: 'Price ingredients before buying.' }] } };
const setup = (props = {}) => render(<SprigGuide plan={plan} guides={[plan]} onSelectGuide={vi.fn()} onAsk={vi.fn().mockResolvedValue({ answer: 'Try one small batch first.' })} onOpenGuide={vi.fn()} onIdeas={vi.fn()} renderSection={(section) => <div>Workspace for {section.title}</div>} onToggleTask={vi.fn()} onStartTimer={vi.fn()} {...props} />);

describe('Sprig guide companion', () => {
  it('presents requested saved sections locally and navigates through them', () => {
    const onAsk = vi.fn(); setup({ onAsk });
    fireEvent.change(screen.getByLabelText(/Talk to Sprig about/), { target: { value: 'Show startup costs' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send to Sprig' }));
    expect(screen.getByRole('heading', { name: 'Startup costs' })).toBeVisible();
    expect(screen.getByText('Workspace for Startup costs')).toBeVisible();
    expect(onAsk).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(screen.getByRole('heading', { name: 'Product or service' })).toBeVisible();
  });
  it('asks the selected section and places the response in the talk bubble', async () => {
    const onAsk = vi.fn().mockResolvedValue({ answer: 'Try one small batch first.' }); setup({ onAsk });
    fireEvent.click(screen.getByRole('button', { name: 'Startup costs' }));
    fireEvent.change(screen.getByLabelText(/Talk to Sprig about/), { target: { value: 'How can I spend less?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send to Sprig' }));
    expect(onAsk).toHaveBeenCalledWith('Startup costs', 'How can I spend less?');
    expect(await screen.findByText('Try one small batch first.')).toBeVisible();
    expect(screen.getByText('How can I spend less?')).toBeVisible();
  });
  it('shows actionable missions using existing task handlers', () => {
    const onToggleTask = vi.fn(), onStartTimer = vi.fn(); setup({ onToggleTask, onStartTimer });
    fireEvent.click(screen.getByRole('button', { name: 'Next mission' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Test your offer/ }));
    expect(onToggleTask).toHaveBeenCalledWith(plan.tasks[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Start timer' }));
    expect(onStartTimer).toHaveBeenCalledWith(plan.tasks[0]);
  });
  it('ignores delayed replies after changing guides', async () => {
    let finish;
    const onAsk = vi.fn(() => new Promise((resolve) => { finish = resolve; }));
    const props = { plan, guides: [plan], onAsk, renderSection: () => null };
    const view = render(<SprigGuide {...props} />);
    fireEvent.change(screen.getByLabelText(/Talk to Sprig about/), { target: { value: 'Help me price this' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send to Sprig' }));
    view.rerender(<SprigGuide {...props} plan={{ ...plan, id: 'guide-2', title: 'Garden services' }} />);
    finish({ answer: 'Stale bakery answer' });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Garden services'));
    expect(screen.queryByText('Stale bakery answer')).not.toBeInTheDocument();
  });
  it('provides a route to ideas when there are no saved guides', () => {
    const onIdeas = vi.fn(); setup({ plan: null, guides: [], onIdeas });
    fireEvent.click(screen.getByRole('button', { name: 'Explore ideas' }));
    expect(onIdeas).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'Send to Sprig' })).not.toBeInTheDocument();
  });
});

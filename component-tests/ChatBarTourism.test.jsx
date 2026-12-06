// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ChatBarTourism from '../ChatBarTourism.jsx';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    i18n: { language: 'en', resolvedLanguage: 'en' },
  }),
}));

afterEach(cleanup);

const renderLeisureTools = (props = {}) => render(
  <MemoryRouter>
    <ChatBarTourism
      visible
      selectedCountry={{ name: 'Barbados' }}
      hasCompletedOnboarding={false}
      {...props}
    />
  </MemoryRouter>
);

describe('Leisure agent sidebar', () => {
  it('prompts a user without a completed trip to start onboarding', () => {
    renderLeisureTools();

    expect(screen.getByText(/Start a new onboarding/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Start New Onboarding/i })).toBeInTheDocument();
  });

  it('starts onboarding through the supplied chat callback', async () => {
    const user = userEvent.setup();
    const onStartOnboarding = vi.fn();
    renderLeisureTools({ onStartOnboarding });

    await user.click(screen.getByRole('button', { name: /Start New Onboarding/i }));

    expect(onStartOnboarding).toHaveBeenCalledOnce();
  });

  it('marks the sidebar hidden when the Leisure tools are closed', () => {
    renderLeisureTools({ visible: false });

    expect(screen.getByText(/Start a new onboarding/i).closest('aside')).toHaveAttribute('aria-hidden', 'true');
  });
});

// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HelpPage from '../FAQ';
import { helpPolicies } from '../helpResources';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (text) => text }) }));
afterEach(cleanup);

describe('Help policies and contact', () => {
  it('links all six original PDFs for viewing and downloading', () => {
    render(<MemoryRouter><HelpPage /></MemoryRouter>);
    expect(screen.getByRole('img', { name: 'Isle Logo' })).toHaveAttribute('src', '/isle-ai-logo.png');
    expect(helpPolicies).toHaveLength(6);
    for (const policy of helpPolicies) {
      const view = screen.getByRole('link', { name: `View PDF: ${policy.title}` });
      expect(view).toHaveAttribute('href', policy.href);
      expect(view).toHaveAttribute('target', '_blank');
      expect(view).toHaveAttribute('rel', 'noopener noreferrer');
      const download = screen.getByRole('link', { name: `Download: ${policy.title}` });
      expect(download).toHaveAttribute('href', policy.href);
      expect(download).toHaveAttribute('download');
    }
    expect(document.getElementById('policies')).toBeInTheDocument();
  });
  it('provides the requested telephone number and retains email support', () => {
    render(<MemoryRouter><HelpPage /></MemoryRouter>);
    const phones = screen.getAllByRole('link', { name: '+1 246 283 5025' });
    expect(phones).toHaveLength(2);
    for (const phone of phones) expect(phone).toHaveAttribute('href', 'tel:+12462835025');
    expect(screen.getAllByRole('link', { name: 'Email Support' })).toHaveLength(2);
    expect(document.getElementById('contact')).toBeInTheDocument();
  });
});

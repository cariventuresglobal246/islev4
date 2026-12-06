// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RewardsWallet from '../RewardsWallet.jsx';

vi.mock('../authToken', () => ({ getLiveAccessToken: vi.fn(async () => 'test-token') }));
const fixture = {
  walletReady: true, cardholder: 'Test traveler', cardNumber: 'ISLE-0142739865014830', balance: 250, earned: 350, spent: 100,
  membership: { tier: 'vip', operator: { name: 'Island Adventures', logo_url: 'https://example.com/logo.png' } },
  offers: [{ id: 'offer-1', title: 'Island dining discount', partner_name: 'Island Adventures', benefit_label: '10% off', points_cost: 100, kind: 'discount' }],
  redemptions: [], prizes: [],
};
beforeEach(() => vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => fixture }))));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('Single flippable rewards wallet', () => {
  it('uses the supplied ISLE logo on the default member card', async () => {
    fetch.mockResolvedValue({ ok: true, json: async () => ({ ...fixture, membership: { tier: 'standard', operator: null } }) });
    render(<RewardsWallet />);
    await screen.findByText('Standard member');
    expect(screen.getByAltText('ISLE logo')).toHaveAttribute('src', '/isle-ai-logo.png');
    expect(screen.queryByLabelText('ISLE logo placeholder')).not.toBeInTheDocument();
  });
  it('shows multiple purchase earning tasks behind the reward card',async()=>{
    fetch.mockResolvedValue({ok:true,json:async()=>({...fixture,loyaltyProgrammes:[{id:'p',name:'Island Club',currency:'BBD',purchase_tasks:[{id:'d',title:'Dining',points_per_unit:2,details:'Meals'},{id:'a',title:'Activities',points_per_unit:5,details:'Tickets'}]}]})});
    const user=userEvent.setup();render(<RewardsWallet/>);await screen.findByText('VIP member');
    await user.click(screen.getByRole('button',{name:'Flip card to see rewards'}));
    await user.click(screen.getByRole('button',{name:'View loyalty point progress'}));
    expect(screen.getByText('Earn with purchases')).toBeInTheDocument();
    expect(screen.getByText('Dining')).toBeInTheDocument();expect(screen.getByText('Activities')).toBeInTheDocument();
    expect(screen.getByText('5 pts / BBD $1.00')).toBeInTheDocument();
  });
  it('shows saved operator branding and membership on one card', async () => {
    const { container } = render(<RewardsWallet />);
    expect(await screen.findByText('VIP member')).toBeInTheDocument();
    expect(screen.getByAltText('Island Adventures logo')).toHaveAttribute('src', 'https://example.com/logo.png');
    expect(screen.queryByAltText('ISLE logo')).not.toBeInTheDocument();
    expect(container.querySelectorAll('.rewards-wallet__flip')).toHaveLength(1);
    expect(container.querySelector('.rewards-wallet__back')).toHaveAttribute('inert');
    expect(container.querySelector('.rewards-wallet__front')).not.toHaveTextContent('YOUR ISLE POINTS');
    expect(container.querySelector('.rewards-wallet__front')).not.toHaveTextContent('250');
    expect(container.querySelector('.rewards-wallet__gold-chip')).toBeInTheDocument();
    expect(container.querySelector('.rewards-wallet__gold-chip')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('ISLE 0142 7398 6501 4830')).toBeInTheDocument();
  });
  it('shows a direct company voucher without charging points',async()=>{
    fetch.mockResolvedValue({ok:true,json:async()=>({...fixture,offers:[],redemptions:[{id:'gift',offer_title:'Island gift',points_cost:0,issued_source:'company',status:'issued',voucher_code:'ISLE-ONEUSE',offer:{benefit_label:'10% off',redemption_instructions:'Show at reception'}}]})});
    render(<RewardsWallet/>);await screen.findByText('VIP member');
    await userEvent.setup().click(screen.getByRole('button',{name:'Flip card to see rewards'}));
    await userEvent.setup().click(screen.getByRole('tab',{name:/My vouchers/}));
    expect(screen.getByText('Company gift')).toBeInTheDocument();expect(screen.getByText('10% off. Show at reception')).toBeInTheDocument();
  });
  it('flips to rewards and keeps redemption confirmation', async () => {
    const user = userEvent.setup();
    const { container } = render(<RewardsWallet />);
    await screen.findByText('VIP member');
    await user.click(screen.getByRole('button', { name: 'Flip card to see rewards' }));
    expect(container.querySelector('.rewards-wallet__flip')).toHaveClass('is-flipped');
    await user.click(screen.getByRole('button', { name: 'Redeem' }));
    expect(screen.getByRole('dialog', { name: 'Confirm reward redemption' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(screen.getByRole('button', { name: 'Return to card front' }));
    expect(container.querySelector('.rewards-wallet__flip')).not.toHaveClass('is-flipped');
  });
  it('opens point progress with the chevron and returns to rewards', async () => {
    const user = userEvent.setup();
    render(<RewardsWallet />);
    await screen.findByText('VIP member');
    await user.click(screen.getByRole('button', { name: 'Flip card to see rewards' }));
    await user.click(screen.getByRole('button', { name: 'View loyalty point progress' }));
    expect(screen.getByRole('progressbar', { name: 'Points toward next reward' })).toHaveAttribute('value', '100');
    expect(screen.getByText('Ready to redeem')).toBeInTheDocument();
    expect(screen.getByText(/Upgrade criteria are set by/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'View rewards list' }));
    expect(screen.getByRole('tab', { name: /Loyalty Rewards/ })).toBeInTheDocument();
  });
  it('shows a real empty state instead of fabricated rewards', async () => {
    fetch.mockResolvedValue({ ok: true, json: async () => ({ ...fixture, offers: [], membership: null }) });
    const user = userEvent.setup();
    render(<RewardsWallet />);
    await screen.findByText('Standard member');
    await user.click(screen.getByRole('button', { name: 'Flip card to see rewards' }));
    expect(screen.getByText('No published rewards yet')).toBeInTheDocument();
  });
  it('searches active loyalty programmes and joins a selected programme', async () => {
    const programme = { id: 'programme-1', name: 'Island Dining Club', description: 'Earn points at cafes', earning_rules: 'Food purchases', currency: 'BBD', points_per_unit: 2, point_value: 0.25, joined: false, purchase_tasks: [{ id: 'task-1', title: 'Cafe visits' }] };
    fetch.mockImplementation(async (url, options = {}) => {
      if (url === '/api/tourist/wallet/programmes/programme-1/join') return { ok: true, json: async () => ({ joined: true }) };
      if (url === '/api/tourist/wallet' && options.method === 'GET') return { ok: true, json: async () => ({ ...fixture, offers: [], loyaltyProgrammes: [programme] }) };
      return { ok: true, json: async () => fixture };
    });
    const user = userEvent.setup();
    render(<RewardsWallet />);
    await screen.findByText('VIP member');
    await user.click(screen.getByRole('button', { name: 'Flip card to see rewards' }));
    await user.type(screen.getByLabelText('Search programmes'), 'dining');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(screen.getByRole('heading', { name: 'Island Dining Club' })).toBeInTheDocument();
    expect(await screen.findByRole('group', { name: 'Cafe visits discount goals' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Join programme' }));
    expect(await screen.findByRole('button', { name: 'Joined' })).toBeDisabled();
    expect(fetch).toHaveBeenCalledWith('/api/tourist/wallet/programmes/programme-1/join', expect.objectContaining({ method: 'POST' }));
  });
  it('opens the matching redemption when a reached task goal circle is clicked', async () => {
    const programme = { id: 'programme-1', name: 'Island Dining Club', currency: 'BBD', points_per_unit: 2, point_value: 0.25, purchase_tasks: [{ id: 'task-1', title: 'Cafe visits', details: 'Cafe spend', available_points: 30, discount_tiers: [{ id: 'tier-1', points: 30, discount_percent: 10 }] }] };
    const reward = { id: 'task-reward', title: 'Cafe discount', partner_name: 'Island Cafe', benefit_label: '10% off', points_cost: 30, kind: 'loyalty', loyalty_programme_id: programme.id, loyalty_task_id: 'task-1', task_available_points: 30, redemption_instructions: 'Show this voucher.' };
    fetch.mockImplementation(async (url, options = {}) => {
      if (url === '/api/tourist/wallet/offers/task-reward/redeem') return { ok: true, json: async () => ({ redemption: { code: 'ISLE-CAFE-1234' } }) };
      if (url === '/api/tourist/wallet' && options.method === 'GET') return { ok: true, json: async () => ({ ...fixture, offers: [reward], loyaltyProgrammes: [programme] }) };
      return { ok: true, json: async () => fixture };
    });
    const user = userEvent.setup();
    render(<RewardsWallet />);
    await screen.findByText('VIP member');
    await user.click(screen.getByRole('button', { name: 'Flip card to see rewards' }));
    await user.click(screen.getByRole('button', { name: 'View loyalty point progress' }));
    await user.click(screen.getByRole('button', { name: /Cafe visits: 30 points for 10% off, goal reached/ }));
    expect(screen.getByRole('dialog', { name: 'Confirm reward redemption' })).toHaveTextContent('Cafe discount');
    await user.click(screen.getByRole('button', { name: 'Confirm redemption' }));
    await waitFor(() => expect(fetch).toHaveBeenCalledWith('/api/tourist/wallet/offers/task-reward/redeem', expect.objectContaining({ method: 'POST' })));
  });
  it('preserves authentication on wallet requests', async () => {
    render(<RewardsWallet />);
    await waitFor(() => expect(fetch).toHaveBeenCalledWith('/api/tourist/wallet', expect.objectContaining({ headers: { Authorization: 'Bearer test-token' } })));
  });
});

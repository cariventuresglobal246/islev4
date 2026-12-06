// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RewardClaimApprover from '../RewardClaimApprover';

vi.mock('../lib/approvalAccess', () => ({ getApprovalToken: async () => 'approver-token' }));
const { recognize, terminate } = vi.hoisted(() => ({ recognize: vi.fn(), terminate: vi.fn(async () => {}) }));
vi.mock('tesseract.js', () => ({ createWorker: async () => ({ recognize, terminate }) }));
const response = (payload, ok = false) => ({ ok, json: async () => payload });
const scan = () => fireEvent.change(screen.getByLabelText('Take photo or choose image'), { target: { files: [new File(['photo'], 'card.png', { type: 'image/png' })] } });
beforeEach(() => {
  recognize.mockReset().mockResolvedValue({ data: { text: 'ISLE 0123 4567 8901 2345' } });
  terminate.mockClear();
  vi.stubGlobal('fetch', vi.fn());
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 900, height: 600, close: vi.fn() })));
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:card-test', revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('card photo verification recovery', () => {
  it('shows the missing-session error once and retries the same card after member consent', async () => {
    fetch.mockResolvedValueOnce(response({ error: 'No active approval session. Ask the member to generate a new code in their wallet.' })).mockResolvedValueOnce(response({ claims: [{ id: 'claim-1', type: 'voucher', title: 'Dining voucher', claim_type: 'voucher' }] }, true));
    render(<RewardClaimApprover compact />); scan();
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(1));
    expect(screen.getByText('Ask the member to enable approval')).toBeVisible();
    expect(screen.getByText('ISLE-0123 4567 8901 2345')).toBeVisible();
    await screen.findByText('Photo read. Verification needs attention below.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry card verification' }));
    expect(await screen.findByText('Dining voucher')).toBeVisible();
    expect(recognize).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ identifier: 'ISLE-0123456789012345' });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('lets the approver switch to a fresh backup code without retaining a card number in that field', async () => {
    fetch.mockResolvedValue(response({ error: 'No active approval session.', code: 'APPROVAL_SESSION_REQUIRED' }));
    render(<RewardClaimApprover compact />); scan();
    fireEvent.click(await screen.findByRole('button', { name: 'Use backup code' }));
    expect(screen.getByRole('tab', { name: 'Backup code' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('Approval code')).toHaveValue('');
  });
  it('reports an unrecognized scanned number once without claiming consent is missing', async () => {
    fetch.mockResolvedValue(response({ error: 'Card number not recognized.', code: 'CARD_NOT_FOUND' }));
    render(<RewardClaimApprover compact />); scan();
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(1));
    expect(screen.getByRole('alert')).toHaveTextContent('Card number not recognized.');
    expect(screen.queryByText('Ask the member to enable approval')).not.toBeInTheDocument();
  });
  it('still displays local OCR errors and does not send them to the API', async () => {
    recognize.mockResolvedValue({ data: { text: 'Unreadable card' } });
    render(<RewardClaimApprover compact />); scan();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not read one complete card number.');
    expect(fetch).not.toHaveBeenCalled();
  });
});

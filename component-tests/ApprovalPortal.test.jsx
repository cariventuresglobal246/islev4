// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import { operatorRequest } from '../lib/approvalAccess';
import ApprovalPortal from '../ApprovalPortal';
vi.mock('axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../lib/approvalAccess', () => ({ operatorRequest: vi.fn(), getApprovalToken: vi.fn(async () => 'test-token') }));
vi.mock('../lib/entitySupabaseClient', () => ({ entitySupabase: { auth: { getSession: vi.fn(async () => ({ data: { session: null } })) } } }));
const challenges = [{ id: 'challenge-a', title: 'Island Quest', tasks: [
  { id: 'task-a', title: 'Guided stop', requires_second_pass: true },
  { id: 'task-b', title: 'QR checkpoint', completion_mode: 'single_qr', qr_payload: 'isle:test:checkpoint' },
] }];
beforeEach(() => { operatorRequest.mockImplementation(async (path) => path === '/session' ? { kind:'approver',display_name:'Test Approver',can_rewards:true,can_challenges:true,requires_password_change:false } : path === '/challenges' ? { data:challenges } : { code:'123456' }); });
afterEach(() => { cleanup(); vi.clearAllMocks(); });
async function selectTask(id) {
  fireEvent.click(screen.getByRole('tab', { name: 'Challenges' }));
  await waitFor(() => expect(screen.getByLabelText('Challenge')).not.toBeDisabled());
  fireEvent.change(screen.getByLabelText('Challenge'), { target: { value: 'challenge-a' } });
  fireEvent.change(screen.getByLabelText('Task'), { target: { value: id } });
}
describe('compact approver portal', () => {
  it('separates workflows and puts extra instructions behind help', () => {
    render(<ApprovalPortal />);
    expect(screen.getByRole('tab', { name: 'Rewards' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByText('Before you approve')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show approval help' }));
    expect(screen.getByText('Before you approve')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Hide approval help' }));
    expect(screen.queryByText('Before you approve')).not.toBeInTheDocument();
  });
  it('generates an authenticated challenge code with no browser-supplied approver identity', async () => {
    render(<ApprovalPortal />); await selectTask('task-a');
    fireEvent.click(screen.getByRole('button', { name: 'Generate code' }));
    expect(await screen.findByText('123456')).toBeInTheDocument();
    expect(operatorRequest).toHaveBeenCalledWith('/challenge-code', { method:'POST',body:{challenge_id:'challenge-a',task_id:'task-a'} });
    expect(screen.getByRole('button', { name: 'Code active' })).toBeDisabled();
    expect(screen.getByText('Ready to share')).toBeInTheDocument();
  });
  it('shows QR-only tasks without generating an unnecessary second pass', async () => {
    render(<ApprovalPortal />); await selectTask('task-b');
    expect(screen.getByText('QR-only task. No second pass needed.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Generate code' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show QR' }));
    expect(document.getElementById('approval-task-qr').querySelector('svg')).toBeInTheDocument();
    expect(axios.post).not.toHaveBeenCalled();
  });
  it('keeps errors inline without a browser alert', async () => {
    const original = operatorRequest.getMockImplementation();
    operatorRequest.mockImplementation((path,...args) => path === '/challenge-code' ? Promise.reject(new Error('Approver did not match.')) : original(path,...args));
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    render(<ApprovalPortal />); await selectTask('task-a');
    fireEvent.click(screen.getByRole('button', { name: 'Generate code' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Approver did not match.');
    expect(alert).not.toHaveBeenCalled(); alert.mockRestore();
  });
  it('uses keyboard navigation and exposes the backup code method', async () => {
    render(<ApprovalPortal />);
    await screen.findByRole('button', {name:'Sign out'});
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Rewards' }), { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Challenges' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Challenges' }), { key: 'Home' });
    fireEvent.click(screen.getByRole('tab', { name: 'Backup code' }));
    expect(screen.getByLabelText('Approval code')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Verify code' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Open camera' })).not.toBeInTheDocument();
  });
  it('requires login before displaying scanning controls', async () => {
    operatorRequest.mockRejectedValue(new Error('Please sign in first.'));
    render(<ApprovalPortal />);
    expect(await screen.findByText('Please sign in first.')).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Open camera'})).not.toBeInTheDocument();
    expect(screen.getByRole('link',{name:'Sign in',exact:true})).toHaveAttribute('href','/approver-login');
  });
  it('requires password change before displaying approval tools', async () => {
    operatorRequest.mockResolvedValue({kind:'approver',display_name:'New staff',requires_password_change:true});
    render(<ApprovalPortal />);
    expect(await screen.findByRole('link',{name:'Change temporary password'})).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Open camera'})).not.toBeInTheDocument();
  });
});

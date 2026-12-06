// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter,Route,Routes} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import ApproverLogin from '../ApproverLogin';
import {getApproverSupabase} from '../lib/approverSupabaseClient';
import {operatorRequest} from '../lib/approvalAccess';
vi.mock('../lib/approverSupabaseClient',()=>({getApproverSupabase:vi.fn()}));
vi.mock('../lib/approvalAccess',()=>({operatorRequest:vi.fn()}));
const auth={getSession:vi.fn(),signInWithPassword:vi.fn(),signOut:vi.fn()};
beforeEach(()=>{getApproverSupabase.mockReturnValue({auth});auth.getSession.mockResolvedValue({data:{session:null}});auth.signInWithPassword.mockResolvedValue({data:{session:{access_token:'staff-token'}}});operatorRequest.mockImplementation(async(path)=>path==='/session'?{kind:'approver',requires_password_change:true}:{changed:true});});
afterEach(()=>{cleanup();vi.clearAllMocks();});
function mount(){render(<MemoryRouter initialEntries={['/approver-login']}><Routes><Route path="/approver-login" element={<ApproverLogin/>}/><Route path="/approval-portal" element={<p>Approval workspace</p>}/></Routes></MemoryRouter>);}
it('shows the supplied ISLE logo in the partner workspace header', () => {
 mount();expect(screen.getByAltText('ISLE logo')).toHaveAttribute('src','/isle-ai-logo.png');
});
it('requires password change before entering the approval workspace',async()=>{
 mount();fireEvent.change(screen.getByLabelText('Staff email'),{target:{value:'staff@example.invalid'}});fireEvent.change(screen.getByLabelText('Password'),{target:{value:'temporary'}});fireEvent.click(screen.getByRole('button',{name:'Sign in'}));
 await screen.findByText('Make it yours');expect(screen.queryByText('Approval workspace')).not.toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('New password'),{target:{value:'New-strong-password1'}});fireEvent.change(screen.getByLabelText('Confirm password'),{target:{value:'New-strong-password1'}});fireEvent.click(screen.getByRole('button',{name:'Save password & continue'}));
 await screen.findByText('Approval workspace');expect(operatorRequest).toHaveBeenCalledWith('/password',{method:'POST',body:{password:'New-strong-password1'}});
});
it('rejects an operator account from the dedicated staff login',async()=>{
 operatorRequest.mockResolvedValue({kind:'owner'});mount();fireEvent.change(screen.getByLabelText('Staff email'),{target:{value:'owner@example.invalid'}});fireEvent.change(screen.getByLabelText('Password'),{target:{value:'owner-password'}});fireEvent.click(screen.getByRole('button',{name:'Sign in'}));
 expect(await screen.findByRole('alert')).toHaveTextContent('Use the operator login');await waitFor(()=>expect(auth.signOut).toHaveBeenCalledWith({scope:'local'}));
});

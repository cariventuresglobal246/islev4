import { getApproverSupabase } from './approverSupabaseClient';
import { entitySupabase } from './entitySupabaseClient';
export async function getApprovalToken() {
  const staff = await getApproverSupabase().auth.getSession();
  if (staff.data?.session?.access_token) return staff.data.session.access_token;
  const owner = await entitySupabase.auth.getSession();
  return owner.data?.session?.access_token || null;
}
export async function operatorRequest(path, { method = 'GET', body, owner = false, token } = {}) {
  if (!token) token = owner ? (await entitySupabase.auth.getSession()).data?.session?.access_token : await getApprovalToken();
  if (!token) throw new Error('Please sign in to your approver or operator account.');
  const response = await fetch(`${(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')}/api/operator${path}`, {
    method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}), cache: 'no-store',
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

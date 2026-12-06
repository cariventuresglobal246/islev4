import pg from 'pg';
let pool;
export const accessError = (status, message) => Object.assign(new Error(message), { status });
export function operatorDb() {
  const connectionString = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || process.env.SUPABASE_DB_CONNECTION_STRING;
  if (!connectionString) throw accessError(503, 'Operator management is not configured.');
  pool ||= new pg.Pool({ connectionString, ssl: { rejectUnauthorized: false }, max: 4, connectionTimeoutMillis: 8000 });
  return pool;
}
// DB ownership, never an entity ID or role supplied by the browser.
export async function resolveOperatorActor(client, userId, { ownerOnly = false, allowPasswordChange = false, permission } = {}) {
  const owner = await client.query('select id from tourism_entities.entity_profiles where auth_user_id=$1', [userId]);
  if (owner.rows.length === 1) return { entityId: owner.rows[0].id, kind: 'owner', can_rewards: true, can_challenges: true, requires_password_change: false };
  if (ownerOnly) throw accessError(403, 'Only the linked tourism operator can manage rewards and approvers.');
  const staff = await client.query(`select id,provider_entity_id,display_name,can_rewards,can_challenges,requires_password_change,temporary_expires_at
    from tourism_entities.entity_approvers where auth_user_id=$1 and active=true for share`, [userId]);
  const row = staff.rows[0];
  if (!row) throw accessError(403, 'Sign in with the linked tourism operator or an active approver account.');
  if (row.requires_password_change && new Date(row.temporary_expires_at).getTime() <= Date.now()) throw accessError(403, 'Temporary credentials expired. Ask your operator for a replacement account.');
  if (row.requires_password_change && !allowPasswordChange) throw accessError(403, 'Change your temporary password before approving.');
  if (permission && !row[`can_${permission}`]) throw accessError(403, 'This approval permission is not assigned to your account.');
  return { ...row, entityId: row.provider_entity_id, kind: 'approver' };
}

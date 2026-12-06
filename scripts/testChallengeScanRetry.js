import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { saveChallengeFirstPass } from '../lib/challengeFirstPass.js';

const connectionString = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || process.env.SUPABASE_DB_CONNECTION_STRING;
if (!connectionString) throw new Error('Database connection is required.');
const pool = new pg.Pool({ connectionString, ssl: { rejectUnauthorized: false }, max: 1 });
const client = await pool.connect();
try {
  await client.query('begin');
  const challenge = (await client.query('select id from tourism_entities.entity_challenges limit 1')).rows[0];
  const user = (await client.query('select id from auth.users limit 1')).rows[0];
  assert.ok(challenge && user, 'A challenge and registered user are required for this rollback-only test.');
  const taskId = `codex-scan-qa-${randomBytes(6).toString('hex')}`;
  const input = { challengeId: challenge.id, taskId, userId: user.id, lat: 13.1, lng: -59.6,
    completesOnQrScan: true, taskPoints: 7, taskTitle: 'Rollback-only scan test' };
  const first = await saveChallengeFirstPass(client, input);
  const repeated = await saveChallengeFirstPass(client, input);
  assert.equal(first.pass.status, 'completed');
  assert.equal(first.alreadyRecorded, false);
  assert.equal(repeated.pass.status, 'completed');
  assert.equal(repeated.alreadyRecorded, true);
  const ledger = await client.query(
    'select count(*)::integer as count from tourism_entities.points_ledger where user_id=$1 and challenge_id=$2 and task_id=$3',
    [user.id, challenge.id, taskId]
  );
  assert.equal(ledger.rows[0].count, 1);
  console.log('Passed: repeated QR scan preserves completion and awards points once. All test rows rolled back.');
} finally {
  await client.query('rollback').catch(() => {});
  client.release();
  await pool.end();
}

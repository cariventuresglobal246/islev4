// Existing identities, temporary delegation rows, always rolled back. No auth accounts created.
import assert from 'node:assert/strict';
import dotenv from 'dotenv';
import pg from 'pg';
import { resolveOperatorActor } from '../lib/operatorAccess.js';
dotenv.config({path:'backend/.env',quiet:true});
const client = new pg.Client({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
await client.connect();
try {
  await client.query('begin');
  const ops = (await client.query('select id,auth_user_id from tourism_entities.entity_profiles where auth_user_id is not null limit 2')).rows;
  assert.equal(ops.length,2);
  const user = (await client.query(`select id from auth.users where id not in (select auth_user_id from tourism_entities.entity_profiles where auth_user_id is not null)
    and id not in (select auth_user_id from tourism_entities.entity_approvers) limit 1`)).rows[0]?.id;
  assert(user,'Need an existing non-operator for rollback-only delegation testing.');
  assert.equal((await resolveOperatorActor(client,ops[0].auth_user_id,{ownerOnly:true})).entityId,ops[0].id);
  await assert.rejects(resolveOperatorActor(client,user,{ownerOnly:true}),/Only the linked/);
  await client.query(`insert into tourism_entities.entity_approvers(auth_user_id,provider_entity_id,display_name,email,created_by)
    values($1,$2,'Rollback staff','rollback@example.invalid',$3)`,[user,ops[0].id,ops[0].auth_user_id]);
  assert.equal((await resolveOperatorActor(client,user,{allowPasswordChange:true})).requires_password_change,true);
  await assert.rejects(resolveOperatorActor(client,user,{permission:'rewards'}),/Change your temporary/);
  await client.query('update tourism_entities.entity_approvers set requires_password_change=false,can_challenges=false where auth_user_id=$1',[user]);
  const staff = await resolveOperatorActor(client,user,{permission:'rewards'});
  assert.equal(staff.entityId,ops[0].id); assert.notEqual(staff.entityId,ops[1].id);
  await assert.rejects(resolveOperatorActor(client,user,{permission:'challenges'}),/not assigned/);
  await assert.rejects(resolveOperatorActor(client,user,{ownerOnly:true}),/Only the linked/);
  await client.query('update tourism_entities.entity_approvers set active=false where auth_user_id=$1',[user]);
  await assert.rejects(resolveOperatorActor(client,user,{permission:'rewards'}),/active approver/);
  await client.query("update tourism_entities.entity_approvers set active=true,requires_password_change=true,temporary_expires_at=now()-interval '1 minute' where auth_user_id=$1",[user]);
  await assert.rejects(resolveOperatorActor(client,user,{allowPasswordChange:true}),/expired/);
  console.log('Passed: owner-only management, pending password gate, delegated entity scope, permission enforcement, disabled staff rejection, expired temporary credentials.');
} finally {await client.query('rollback');await client.end();console.log('All delegated staff test rows rolled back.');}

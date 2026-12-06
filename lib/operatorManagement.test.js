// @vitest-environment node
// Mocked Auth/DB services: this test never creates a real account or resets a password.
import {afterAll,beforeAll,beforeEach,expect,it,vi} from 'vitest';
import express from 'express';
const mock=vi.hoisted(()=>({query:vi.fn(),createUser:vi.fn(),deleteUser:vi.fn(),updateUserById:vi.fn(),getUser:vi.fn()}));
vi.mock('pg',()=>({default:{Pool:class{query(...args){return mock.query(...args);} async connect(){return {query:mock.query,release(){}};}}}}));
vi.mock('@supabase/supabase-js',()=>({createClient:()=>({auth:{getUser:mock.getUser,admin:{createUser:mock.createUser,deleteUser:mock.deleteUser,updateUserById:mock.updateUserById}}})}));
import router from '../routes/operatorManagement.js';
const OWNER='11111111-1111-4111-8111-111111111111', ENTITY='22222222-2222-4222-8222-222222222222', STAFF='33333333-3333-4333-8333-333333333333';
let server,base;
beforeAll(async()=>{vi.stubEnv('DATABASE_URL','postgres://mock.invalid');const app=express();app.use(express.json());app.use('/api/operator',router);server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});base=`http://127.0.0.1:${server.address().port}/api/operator`;});
afterAll(async()=>{await new Promise(resolve=>server.close(resolve));vi.unstubAllEnvs();});
beforeEach(()=>{
 vi.clearAllMocks();mock.getUser.mockImplementation(async token=>({data:{user:{id:token==='owner'?OWNER:STAFF,email:'staff@example.invalid'}}}));
 mock.query.mockImplementation(async(sql,params)=>{
  if(sql.includes('select id from tourism_entities.entity_profiles'))return {rows:params[0]===OWNER?[{id:ENTITY}]:[]};
  if(sql.includes('from tourism_entities.entity_approvers where auth_user_id'))return {rows:[{id:STAFF,provider_entity_id:ENTITY,display_name:'Guide',can_rewards:true,can_challenges:false,requires_password_change:true,temporary_expires_at:new Date(Date.now()+86400000)}]};
  if(sql.includes('insert into tourism_entities.entity_approvers'))return {rows:[{id:STAFF,temporary_expires_at:new Date(Date.now()+86400000)}],rowCount:1};
  return {rows:[],rowCount:0};
 });
 mock.createUser.mockResolvedValue({data:{user:{id:STAFF}},error:null});mock.deleteUser.mockResolvedValue({error:null});mock.updateUserById.mockResolvedValue({error:null});
});
async function request(path,{token='owner',body,method=body?'POST':'GET',headers={}}={}){const r=await fetch(base+path,{method,headers:{Authorization:`Bearer ${token}`,...headers,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json()};}
const staff={display_name:'Guide',email:'guide@example.invalid',can_rewards:true,can_challenges:true};
it('creates only a new scoped staff account and returns a generated temporary password once',async()=>{
 const result=await request('/approvers',{body:staff});expect(result.status).toBe(201);expect(result.data.temporaryPassword.length).toBeGreaterThan(24);
 const authPayload=mock.createUser.mock.calls[0][0];expect(authPayload.app_metadata.account_type).toBe('approver');
 const insert=mock.query.mock.calls.find(([sql])=>sql.includes('insert into tourism_entities.entity_approvers'));expect(insert[1]).toEqual([STAFF,ENTITY,'Guide','guide@example.invalid',true,true,OWNER]);expect(insert[1]).not.toContain(result.data.temporaryPassword);
});
it('never overwrites or deletes an existing email account',async()=>{
 mock.createUser.mockResolvedValue({error:{message:'already registered'}});const result=await request('/approvers',{body:staff});expect(result.status).toBe(409);expect(mock.updateUserById).not.toHaveBeenCalled();expect(mock.deleteUser).not.toHaveBeenCalled();
});
it('compensates only the newly created Auth account if delegation insert fails',async()=>{
 const original=mock.query.getMockImplementation();mock.query.mockImplementation((sql,...args)=>sql.includes('insert into tourism_entities.entity_approvers')?Promise.reject(new Error('mock DB unavailable')):original(sql,...args));
 expect((await request('/approvers',{body:staff})).status).toBe(503);expect(mock.deleteUser).toHaveBeenCalledWith(STAFF);
});
it('rejects staff management despite a forged entity header',async()=>{
 expect((await request('/approvers',{token:'staff',body:staff,headers:{'X-Entity-Id':ENTITY}})).status).toBe(403);expect(mock.createUser).not.toHaveBeenCalled();
});
it('uses DB owner scope instead of the browser entity header',async()=>{
 expect((await request('/management',{headers:{'X-Entity-Id':'44444444-4444-4444-8444-444444444444'}})).status).toBe(200);
 for(const [sql,params] of mock.query.mock.calls.filter(([sql])=>!sql.includes('entity_profiles')))expect(params).toEqual([ENTITY]);
});
it('rejects blank permissions before provisioning any account',async()=>{
 expect((await request('/approvers',{body:{...staff,can_rewards:false,can_challenges:false}})).status).toBe(400);expect(mock.createUser).not.toHaveBeenCalled();
});
it('enforces temporary password strength and leaves the first-login gate pending on failure',async()=>{
 expect((await request('/password',{token:'staff',body:{password:'weak'}})).status).toBe(400);expect(mock.updateUserById).not.toHaveBeenCalled();
 mock.updateUserById.mockResolvedValue({error:{message:'Auth rejected'}});expect((await request('/password',{token:'staff',body:{password:'Long-new-password1'}})).status).toBe(400);expect(mock.query.mock.calls.some(([sql])=>sql.includes('set requires_password_change=false'))).toBe(false);
});
it('records completion only after Supabase accepts the replacement password',async()=>{
 expect((await request('/password',{token:'staff',body:{password:'Long-new-password1'}})).status).toBe(200);expect(mock.updateUserById).toHaveBeenCalledWith(STAFF,{password:'Long-new-password1'});expect(mock.query).toHaveBeenCalledWith(expect.stringContaining('set requires_password_change=false'),[STAFF]);
});
it('generates a promo code linked to the creator name, but only for the owner',async()=>{
 expect((await request('/promo-code/generate',{token:'staff',body:{creator_name:'Island Creator'}})).status).toBe(403);
 const result=await request('/promo-code/generate',{body:{creator_name:'Island Creator'}});
 expect(result.status).toBe(200);expect(result.data.promo_code).toMatch(/^ISLANDCREA-[0-9A-F]{8}$/);
});
it('does not allow staff to search app users or issue vouchers with a forged entity ID',async()=>{
 expect((await request('/users?q=Avery',{token:'staff'})).status).toBe(403);
 expect((await request(`/offers/${ENTITY}/issue`,{token:'staff',body:{user_id:STAFF},headers:{'X-Entity-Id':ENTITY}})).status).toBe(403);
});
it('issues a direct voucher with zero points only to a registered selected user',async()=>{
 const original=mock.query.getMockImplementation();
 mock.query.mockImplementation(async(sql,...args)=>{
  if(sql.includes('select id,title,max_redemptions'))return {rows:[{id:ENTITY,title:'Island discount',max_redemptions:null}]};
  if(sql.includes('select p.id,coalesce')&&sql.includes('p.id=$1'))return {rows:[{id:STAFF,name:'Avery Guest'}]};
  if(sql.includes('insert into tourism_entities.wallet_redemptions'))return {rows:[{id:ENTITY,voucher_code:'ISLE-ONEUSE'}],rowCount:1};
  return original(sql,...args);
 });
 const result=await request(`/offers/${ENTITY}/issue`,{body:{user_id:STAFF}});
 expect(result.status).toBe(201);expect(result.data.recipient_name).toBe('Avery Guest');
 const insert=mock.query.mock.calls.find(([sql])=>sql.includes('insert into tourism_entities.wallet_redemptions'));
 expect(insert[1][0]).toBe(STAFF);expect(insert[1][3]).toMatch(/^ISLE-[0-9A-F]{16}$/);expect(insert[1][5]).toBe(OWNER);
 expect(mock.query.mock.calls.some(([sql])=>sql==='commit')).toBe(true);
});
it('atomically creates and issues a selected customer voucher from the offer form',async()=>{
 const original=mock.query.getMockImplementation();
 mock.query.mockImplementation(async(sql,...args)=>{
  if(sql.includes('select p.id,coalesce')&&sql.includes('p.id=$1'))return {rows:[{id:STAFF,name:'Avery Guest'}]};
  if(sql.includes('insert into tourism_entities.reward_offers'))return {rows:[{id:ENTITY}],rowCount:1};
  if(sql.includes('insert into tourism_entities.wallet_redemptions'))return {rows:[{id:ENTITY,voucher_code:'ISLE-ONEUSE'}],rowCount:1};
  return original(sql,...args);
 });
 const result=await request('/offers',{body:{title:'Dining',partner_name:'Island partner',kind:'discount',benefit_label:'10% off',redemption_instructions:'Show at reception',active:true,recipient_user_id:STAFF}});
 expect(result.status).toBe(201);expect(result.data.recipient_name).toBe('Avery Guest');
 expect(result.data.voucher.voucher_code).toBe('ISLE-ONEUSE');
 const offer=mock.query.mock.calls.find(([sql])=>sql.includes('insert into tourism_entities.reward_offers'));
 const issue=mock.query.mock.calls.find(([sql])=>sql.includes('insert into tourism_entities.wallet_redemptions'));
 expect(offer[1][0]).toBe(ENTITY);expect(issue[1][0]).toBe(STAFF);expect(issue[1][1]).toBe(ENTITY);
 expect(mock.query.mock.calls.some(([sql])=>sql==='begin')).toBe(true);
 expect(mock.query.mock.calls.some(([sql])=>sql==='commit')).toBe(true);
});
it('records purchase points atomically from the programme rate and selected member',async()=>{
 const original=mock.query.getMockImplementation();
 mock.query.mockImplementation(async(sql,...args)=>{
  if(sql.includes('select id,currency,points_per_unit'))return {rows:[{id:ENTITY,currency:'BBD',points_per_unit:2}]};
  if(sql.includes('select p.id,coalesce')&&sql.includes('p.id=$1'))return {rows:[{id:STAFF,name:'Avery Guest'}]};
  if(sql.includes('insert into tourism_entities.points_ledger'))return {rows:[{id:ENTITY}],rowCount:1};
  if(sql.includes('insert into tourism_entities.loyalty_purchases'))return {rows:[{id:ENTITY}],rowCount:1};
  return original(sql,...args);
 });
 const result=await request(`/programmes/${ENTITY}/purchases`,{body:{user_id:STAFF,amount:'45.25',receipt_reference:'inv-001'}});
 expect(result.status).toBe(201);expect(result.data.points_awarded).toBe(90);
 const purchase=mock.query.mock.calls.find(([sql])=>sql.includes('insert into tourism_entities.loyalty_purchases'));
 expect(purchase[1]).toEqual([ENTITY,ENTITY,STAFF,'INV-001',4525,'BBD',90,ENTITY,OWNER,null,null,2]);
 expect(mock.query.mock.calls.some(([sql])=>sql==='commit')).toBe(true);
});
it('uses the stored task rate instead of any client-supplied award rate',async()=>{
 const original=mock.query.getMockImplementation(),taskId='55555555-5555-4555-8555-555555555555';
 mock.query.mockImplementation(async(sql,...args)=>{
  if(sql.includes('select id,currency,points_per_unit'))return {rows:[{id:ENTITY,currency:'BBD',points_per_unit:1,purchase_tasks:[{id:taskId,title:'Dining',points_per_unit:5}]}]};
  if(sql.includes('select p.id,coalesce')&&sql.includes('p.id=$1'))return {rows:[{id:STAFF,name:'Avery Guest'}]};
  if(sql.includes('insert into tourism_entities.points_ledger'))return {rows:[{id:ENTITY}]};
  if(sql.includes('insert into tourism_entities.loyalty_purchases'))return {rows:[{id:ENTITY}]};
  return original(sql,...args);
 });
 const body={user_id:STAFF,amount:'45.25',receipt_reference:'inv-001',purchase_task_id:taskId,points_per_unit:1000,points_awarded:1000000};
 const result=await request(`/programmes/${ENTITY}/purchases`,{body});
 expect(result.status).toBe(201);expect(result.data.points_awarded).toBe(226);
 const purchase=mock.query.mock.calls.find(([sql])=>sql.includes('insert into tourism_entities.loyalty_purchases'));
 expect(purchase[1].slice(-3)).toEqual([taskId,'Dining',5]);
 const invalid=await request(`/programmes/${ENTITY}/purchases`,{body:{...body,purchase_task_id:OWNER}});
 expect(invalid.status).toBe(400);
});

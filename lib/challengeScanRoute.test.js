// @vitest-environment node
import {afterAll,beforeAll,beforeEach,expect,it,vi} from 'vitest';
import express from 'express';
const mock=vi.hoisted(()=>({query:vi.fn(),getUser:vi.fn(),release:vi.fn()}));
vi.mock('./operatorAccess.js',()=>({operatorDb:()=>({query:mock.query,connect:async()=>({query:mock.query,release:mock.release})})}));
vi.mock('@supabase/supabase-js',()=>({createClient:()=>({auth:{getUser:mock.getUser}})}));
let server,base;
const challengeId='11111111-1111-4111-8111-111111111111',userId='22222222-2222-4222-8222-222222222222';
beforeAll(async()=>{
  vi.stubEnv('SUPABASE_URL','https://example.invalid');vi.stubEnv('SUPABASE_ANON_KEY','mock');
  const {default:router}=await import('../routes/touristcontroller.js');
  const app=express();app.use(express.json());app.use('/api/tourist',router);
  server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  base=`http://127.0.0.1:${server.address().port}/api/tourist/challenges/${challengeId}/tasks/stop-1/pass/1`;
});
afterAll(async()=>{await new Promise(resolve=>server.close(resolve));vi.unstubAllEnvs();});
beforeEach(()=>{
  vi.clearAllMocks();
  mock.getUser.mockResolvedValue({data:{user:{id:userId}},error:null});
  mock.query.mockImplementation(async sql=>{
    const text=typeof sql==='string'?sql:sql.text;
    if(text.includes('select tasks, gps_latitude'))return {rows:[{tasks:[{id:'stop-1',title:'First stop',points:10,completion_mode:'single_qr',qr_payload:'challenge:scan-test'}],gps_latitude:13.1,gps_longitude:-59.6}]};
    if(text.startsWith('insert into tourism_entities.challenge_passes'))return {rows:[{id:'pass',task_id:'stop-1',status:'completed',first_pass_at:new Date().toISOString()}]};
    return {rows:[]};
  });
});
async function scan(body={lat:13.1,lng:-59.6,scanned_qr:'challenge:scan-test'}){
  const response=await fetch(base,{method:'POST',headers:{Authorization:'Bearer mock','Content-Type':'application/json'},body:JSON.stringify(body)});
  return {status:response.status,data:await response.json()};
}
it('validates QR and GPS, then commits the pass and points together',async()=>{
  const result=await scan();expect(result.status).toBe(200);expect(result.data.data.status).toBe('completed');
  expect(mock.query.mock.calls.some(([sql])=>sql==='commit')).toBe(true);
  expect(mock.query.mock.calls.some(([sql])=>typeof sql==='string'&&sql.includes('insert into tourism_entities.points_ledger'))).toBe(true);
  expect(mock.release).toHaveBeenCalledOnce();
});
it('rejects incorrect QR and distant GPS without saving or awarding',async()=>{
  expect((await scan({lat:13.1,lng:-59.6,scanned_qr:'wrong'})).status).toBe(400);
  expect((await scan({lat:14,lng:-59.6,scanned_qr:'challenge:scan-test'})).status).toBe(400);
  expect(mock.query.mock.calls.some(([sql])=>sql==='begin')).toBe(false);
});
it('returns an existing completed pass without awarding again',async()=>{
  const original=mock.query.getMockImplementation();
  mock.query.mockImplementation(async(sql,...args)=>{
    if(typeof sql==='string'&&sql.startsWith('insert into tourism_entities.challenge_passes'))return {rows:[]};
    if(typeof sql==='string'&&sql.startsWith('select * from tourism_entities.challenge_passes'))return {rows:[{status:'completed',first_pass_at:new Date().toISOString()}]};
    return original(sql,...args);
  });
  const result=await scan();expect(result.status).toBe(200);expect(result.data.already_recorded).toBe(true);
  expect(mock.query.mock.calls.some(([sql])=>typeof sql==='string'&&sql.includes('insert into tourism_entities.points_ledger'))).toBe(false);
});
it('rolls back and returns a visible error when the award cannot be saved',async()=>{
  const original=mock.query.getMockImplementation();
  mock.query.mockImplementation(async(sql,...args)=>{
    if(typeof sql==='string'&&sql.includes('insert into tourism_entities.points_ledger'))throw new Error('mock statement timeout');
    return original(sql,...args);
  });
  expect((await scan()).status).toBe(503);
  expect(mock.query.mock.calls.some(([sql])=>sql==='rollback')).toBe(true);
  expect(mock.query.mock.calls.some(([sql])=>sql==='commit')).toBe(false);
});

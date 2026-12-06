import { useCallback, useEffect, useState } from 'react';
import { Gift, Plus, RefreshCw, ShieldCheck, TicketPercent, Users, Sparkles, Send, ShoppingBag } from 'lucide-react';
import { operatorRequest } from './lib/approvalAccess';
import RecipientPicker from './RecipientPicker.jsx';
import LoyaltyTaskEditor from './LoyaltyTaskEditor.jsx';
import LoyaltyPurchaseForm from './LoyaltyPurchaseForm.jsx';
import {formatCurrencyAmount,formatCurrencyUnit} from './loyaltyCurrency.js';
import './entityRewardsManagement.css';

const emptyOffer = { title:'', description:'', partner_name:'', kind:'discount', benefit_label:'', points_cost:100, redemption_instructions:'', ends_at:'', active:false, creator_name:'',promo_code:'',loyalty_programme_id:'',loyalty_task_id:'' };
const emptyProgramme = { name:'', description:'', earning_rules:'', vip_points:1000, exclusive_points:5000, active:false,currency:'BBD',points_per_unit:1,point_value:1,purchase_tasks:[],discount_tiers:[] };
const emptyStaff = { display_name:'', email:'', password:'', can_rewards:true, can_challenges:true };
export default function EntityRewardsManagement() {
  const [tab,setTab] = useState('vouchers'), [data,setData] = useState({ offers:[], programmes:[], approvers:[], vouchers:[],purchases:[] });
  const [offer,setOffer] = useState(emptyOffer), [programme,setProgramme] = useState(emptyProgramme), [staff,setStaff] = useState(emptyStaff);
  const [editing,setEditing] = useState('');
  const [issueOffer,setIssueOffer]=useState(''),[voucherRecipient,setVoucherRecipient]=useState(null);
  const [newVoucherRecipient,setNewVoucherRecipient]=useState(null);
  const [purchaseProgramme,setPurchaseProgramme]=useState('');
  const [loading,setLoading] = useState(true), [busy,setBusy] = useState(false), [error,setError] = useState(''), [notice,setNotice] = useState('');
  const refresh = useCallback(async () => {
    setLoading(true);
    try { setData(await operatorRequest('/management', { owner:true })); } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const mutate = async (path,body,method='POST') => {
    setBusy(true); setError(''); setNotice('');
    try { const result = await operatorRequest(path,{method,body,owner:true}); await refresh(); return result; }
    catch(e) { setError(e.message); return null; } finally { setBusy(false); }
  };
  const submit = async (event) => {
    event.preventDefault();
    if (tab==='approvers') {
      const result = await mutate('/approvers',staff);
      if(result) { setStaff(emptyStaff); setNotice('Approver created. They can sign in with their name or email and the long-term password you set.'); }
    } else if(tab==='loyalty') {
      const result = await mutate(editing ? `/programmes/${editing}` : '/programmes',programme,editing ? 'PATCH':'POST');
      if(result) { setProgramme(emptyProgramme); setEditing(''); setNotice('Programme saved.'); }
    } else {
      if(offer.kind==='discount'&&newVoucherRecipient&&!offer.active){setError('Publish the voucher before assigning it to a customer.');return;}
      const result = await mutate('/offers',{...offer,recipient_user_id:offer.kind==='discount'?newVoucherRecipient?.id||null:null,ends_at:offer.ends_at ? new Date(offer.ends_at).toISOString() : null});
      if(result) { setOffer(emptyOffer); setNewVoucherRecipient(null); setNotice(result.voucher ? `Voucher created and issued to ${result.recipient_name}. It is now in their wallet.` : 'Reward offer saved.'); }
    }
  };
  const field = (label,key,values,setValues,{type='text',...props}={}) => <label key={key}>{label}<input type={type} value={values[key]} onChange={(e)=>setValues({...values,[key]:e.target.value})} {...props}/></label>;
  const generatePromo=async()=>{
    setBusy(true);setError('');
    try{const data=await operatorRequest('/promo-code/generate',{method:'POST',body:{creator_name:offer.creator_name},owner:true});setOffer(current=>({...current,creator_name:data.creator_name,promo_code:data.promo_code}));}
    catch(next){setError(next.message);}finally{setBusy(false);}
  };
  const issueVoucher=async(event,item)=>{
    event.preventDefault();if(!voucherRecipient){setError('Search and select a registered user first.');return;}
    const result=await mutate(`/offers/${item.id}/issue`,{user_id:voucherRecipient.id});
    if(result){setNotice(`One-time voucher issued to ${result.recipient_name}. It is now in their wallet.`);setVoucherRecipient(null);setIssueOffer('');}
  };
  const recordPurchase=async(item,body)=>{
    const result=await mutate(`/programmes/${item.id}/purchases`,body);
    if(result){setNotice(`${result.points_awarded} points awarded to ${result.recipient_name}. Their reward-card balance is updated.`);setPurchaseProgramme('');}
    return result;
  };
  return <section className="entity-rewards" aria-label="Rewards and approvers management">
    <header className="entity-rewards-heading"><div><p>PARTNER TOOLS</p><h2>Rewards & team</h2><span>Create offers. Build loyalty. Delegate approvals.</span></div><button type="button" onClick={()=>{setError('');refresh();}} disabled={busy||loading} aria-label="Refresh management"><RefreshCw size={18}/></button></header>
    <nav className="entity-rewards-tabs" aria-label="Management sections">{[['vouchers','Vouchers',TicketPercent],['loyalty','Loyalty',Gift],['approvers','Approvers',Users]].map(([id,label,Icon])=><button key={id} type="button" aria-pressed={tab===id} onClick={()=>{setTab(id);setNotice('');setError('');}}><Icon size={18}/>{label}<span>{id==='vouchers'?data.offers.length:id==='loyalty'?data.programmes.length:data.approvers.length}</span></button>)}</nav>
    {error&&<p role="alert" className="entity-rewards-error">{error}</p>}{notice&&<p role="status" className="entity-rewards-notice">{notice}</p>}
    {loading?<p role="status">Loading your business workspace…</p>:<>
    <div className="entity-rewards-grid"><form className="entity-rewards-form" onSubmit={submit}><h3>{tab==='vouchers'?'Create a reward offer':tab==='loyalty'?(editing?'Edit programme':'Create a loyalty programme'):'Create an approver'}</h3>
      {tab==='vouchers'?<>
        {field('Offer title','title',offer,setOffer,{required:true,maxLength:150})}{field('Operator / partner name','partner_name',offer,setOffer,{required:true,maxLength:150})}
        <label>Reward type<select value={offer.kind} onChange={(e)=>{setOffer({...offer,kind:e.target.value,promo_code:'',creator_name:'',loyalty_programme_id:'',loyalty_task_id:''});setNewVoucherRecipient(null);}}><option value="discount">Discount voucher</option><option value="promo_code">Promo code</option><option value="loyalty">Loyalty reward</option></select></label>
        {offer.kind==='discount'&&<div className="entity-voucher-recipient"><RecipientPicker selected={newVoucherRecipient} onSelect={(user)=>{setNewVoucherRecipient(user);if(user)setOffer(current=>({...current,active:true}));}} label="Assign one-time voucher to app user"/><small>Select a customer to create and issue the voucher now. Leave blank to save an offer template and issue vouchers later.</small></div>}
        {offer.kind==='promo_code'&&<div className="entity-promo-generator">{field('Content creator name','creator_name',offer,(next)=>setOffer({...next,promo_code:''}),{required:true,maxLength:100})}<button type="button" disabled={busy||!offer.creator_name.trim()} onClick={generatePromo}><Sparkles size={17}/>Generate code</button>{offer.promo_code&&<div className="entity-promo-code" role="status"><span>Creator promo code</span><code>{offer.promo_code}</code><small>Share this campaign code with the creator after saving.</small></div>}</div>}
        {offer.kind==='loyalty'&&<label>Loyalty programme<select aria-label="Loyalty programme" required value={offer.loyalty_programme_id} onChange={(e)=>setOffer({...offer,loyalty_programme_id:e.target.value,loyalty_task_id:'',points_cost:100,benefit_label:''})}><option value="">Choose a programme</option>{data.programmes.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select><small>Members can spend earned points on this reward, including free items.</small></label>}
        {offer.kind==='loyalty'&&(()=>{const programme=data.programmes.find(item=>item.id===offer.loyalty_programme_id);const task=programme?.purchase_tasks?.find(item=>item.id===offer.loyalty_task_id);return programme?.purchase_tasks?.length?<div><label>Points earned through task<select required value={offer.loyalty_task_id} onChange={e=>setOffer(current=>({...current,loyalty_task_id:e.target.value,points_cost:100,benefit_label:''}))}><option value="">Choose the earning task</option>{programme.purchase_tasks.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>{task?.discount_tiers?.length?<label>Task discount tier<select value="" onChange={e=>{const tier=task.discount_tiers.find(item=>item.id===e.target.value);if(tier)setOffer(current=>({...current,points_cost:tier.points,benefit_label:`${tier.discount_percent}% off`}));}}><option value="">Choose a tier to fill points and discount</option>{task.discount_tiers.map(tier=><option key={tier.id} value={tier.id}>{Number(tier.points).toLocaleString()} points → {tier.discount_percent}% off</option>)}</select></label>:<small>This task has no discount tiers yet.</small>}</div>:null;})()}
        {field('Benefit (e.g. 10% off or a free item)','benefit_label',offer,setOffer,{required:true,maxLength:300})}
        {offer.kind!=='discount'&&field('Points to redeem','points_cost',offer,setOffer,{type:'number',min:1,max:10000000,required:true})}
        {offer.kind==='loyalty'&&(()=>{const programme=data.programmes.find(item=>item.id===offer.loyalty_programme_id);const points=Number(offer.points_cost)||0;const value=programme?points*Number(programme.point_value||0):0;return programme&&points>0?<small role="status">{points.toLocaleString()} points = {formatCurrencyAmount(value,programme.currency)} · about {(value/100*100).toFixed(2)}% of a {formatCurrencyAmount(100,programme.currency)} purchase. The actual percentage depends on the eligible purchase total.</small>:null;})()}
        <label>Description<textarea value={offer.description} maxLength={2000} onChange={(e)=>setOffer({...offer,description:e.target.value})}/></label>
        <label>Redemption instructions<textarea required value={offer.redemption_instructions} maxLength={2000} onChange={(e)=>setOffer({...offer,redemption_instructions:e.target.value})}/></label>
        {field('Expires (optional)','ends_at',offer,setOffer,{type:'datetime-local'})}<label className="entity-check"><input type="checkbox" checked={offer.active} onChange={(e)=>setOffer({...offer,active:e.target.checked})}/>Publish to members now</label>
        <small>{offer.kind==='discount'?'Issue this one-time discount directly to a registered customer. No points are deducted.':offer.kind==='promo_code'?'The creator code is saved with this published offer. Members redeem points for an individual voucher.':'Members spend purchase-earned points on this discount or free item.'} Pausing an offer does not invalidate issued vouchers.</small>
      </>:tab==='loyalty'?<>
        {field('Programme name','name',programme,setProgramme,{required:true,maxLength:150})}
        <label>Description<textarea value={programme.description} maxLength={2000} onChange={(e)=>setProgramme({...programme,description:e.target.value})}/></label>
        <label>Earning rules<textarea required value={programme.earning_rules} maxLength={2000} placeholder="Describe eligible stays, dining, attractions or activities." onChange={(e)=>setProgramme({...programme,earning_rules:e.target.value})}/></label>
        <div className="entity-rewards-pair">{field('VIP points threshold','vip_points',programme,setProgramme,{type:'number',min:1,required:true})}{field('Exclusive points threshold','exclusive_points',programme,setProgramme,{type:'number',min:1,required:true})}</div>
        <div className="entity-rewards-pair"><label>Purchase currency<select value={programme.currency} onChange={e=>setProgramme({...programme,currency:e.target.value})}>{['BBD','USD','XCD','JMD','TTD','GYD','BSD','BZD','KYD','DOP','HTG','AWG','ANG','SRD','EUR','GBP'].map(code=><option key={code} value={code}>{code}</option>)}</select></label><label>Default points<input type="number" min={1} max={100} step={1} required value={programme.points_per_unit} onChange={e=>setProgramme({...programme,points_per_unit:e.target.value})}/></label></div>
        <label>Cash value<input type="number" min="0.000001" max="100" step="0.000001" required value={programme.point_value} onChange={e=>setProgramme({...programme,point_value:e.target.value})}/></label>
        <small>Set this cash value independently. Changing points earned per purchase does not change the value of a point.</small>
        <LoyaltyTaskEditor tasks={programme.purchase_tasks||[]} currency={programme.currency} disabled={busy} onChange={tasks=>setProgramme({...programme,purchase_tasks:tasks})}/>
        <small>Each earning task has its own points thresholds and discount rates. Add a loyalty reward and select the specific task and tier it honours.</small>
        <label className="entity-check"><input type="checkbox" checked={programme.active} onChange={(e)=>setProgramme({...programme,active:e.target.checked})}/>Active programme</label>
        <small>Set the points earned for each BBD $1.00 spent (or the selected currency’s $1.00 unit). Record only a verified customer purchase; purchases do not charge customers.</small>
      </>:<>
        {field('Approver name','display_name',staff,setStaff,{required:true,maxLength:100,autoComplete:'name'})}{field('Staff email','email',staff,setStaff,{type:'email',required:true,maxLength:254,autoComplete:'off'})}{field('Long-term password','password',staff,setStaff,{type:'password',required:true,minLength:12,maxLength:128,autoComplete:'new-password'})}<small>Use 12–128 characters, including at least one letter and one number. Share the password securely with the approver.</small>
        <label className="entity-check"><input type="checkbox" checked={staff.can_rewards} onChange={(e)=>setStaff({...staff,can_rewards:e.target.checked})}/>Vouchers, loyalty rewards & prize claims</label>
        <label className="entity-check"><input type="checkbox" checked={staff.can_challenges} onChange={(e)=>setStaff({...staff,can_challenges:e.target.checked})}/>Challenge verification</label>
        <small>Creates a staff login, not an operator account. Approvers can sign in using this exact name or their email. Existing emails are never overwritten.</small>
      </>}
      <button className="entity-rewards-primary" disabled={busy}><Plus size={17}/>{busy?'Saving…':tab==='approvers'?'Create login':tab==='loyalty'?'Save programme':offer.kind==='discount'&&newVoucherRecipient?'Create & issue voucher':'Save offer'}</button>
      {editing&&tab==='loyalty'&&<button type="button" disabled={busy} onClick={()=>{setEditing('');setProgramme(emptyProgramme);}}>Cancel edit</button>}
    </form>
    <div className="entity-rewards-list"><h3>{tab==='vouchers'?'Your offers':tab==='loyalty'?'Your programmes':'Your approvers'}</h3>
    {tab==='vouchers'?<>{!data.offers.length&&<p>No offers yet. Create your first reward.</p>}{data.offers.map(item=><article className="entity-reward-record" key={item.id}><div><strong>{item.title}</strong><span>{item.benefit_label}{item.distribution==='direct'?' · One-time voucher':` · ${item.points_cost} points`}</span><small>{item.kind.replace(/_/g,' ')} · {item.active?'Published':'Paused'}</small>{item.promo_code&&<div className="entity-promo-code"><span>Creator: {item.creator_name}</span><code>{item.promo_code}</code></div>}{item.distribution==='direct'&&issueOffer===item.id&&<form className="entity-issue-form" onSubmit={event=>issueVoucher(event,item)}><RecipientPicker selected={voucherRecipient} onSelect={setVoucherRecipient} label="Assign this voucher to"/><small>One voucher per user, visible in their wallet. Approval uses the existing single-use claim flow.</small><button className="entity-rewards-primary" disabled={busy||!voucherRecipient}><Send size={16}/>Issue one-time voucher</button></form>}</div><div className="entity-record-actions"><button type="button" disabled={busy} onClick={()=>mutate(`/offers/${item.id}`,{active:!item.active},'PATCH')}>{item.active?'Pause':'Publish'}</button>{item.distribution==='direct'&&item.active&&<button type="button" onClick={()=>{setIssueOffer(issueOffer===item.id?'':item.id);setVoucherRecipient(null);}}>{issueOffer===item.id?'Cancel':'Issue voucher'}</button>}</div></article>)}<h3>Issued vouchers</h3><small>Latest 100 · Redemption remains in the approval desk.</small>{!data.vouchers.length&&<p>No issued vouchers yet.</p>}{data.vouchers.map(item=><article key={item.id}><div><strong>{item.offer_title}</strong><span>{item.recipient_name||'Member'} · {item.issued_source==='company'?'Company-issued':'Points redeemed'}</span><code>{item.voucher_code}</code><small>{item.status} · {new Date(item.created_at).toLocaleDateString()}</small></div></article>)}</>:tab==='loyalty'?<>{!data.programmes.length&&<p>No loyalty programme yet.</p>}{data.programmes.map(item=><article className="entity-reward-record" key={item.id}><div><strong>{item.name}</strong><span>{item.active?'Active':'Paused'} · {item.points_per_unit} pts per {item.currency} {Number(item.point_value||0).toFixed(2)}</span><small>VIP {item.vip_points} · Exclusive {item.exclusive_points}</small><p>{item.earning_rules}</p>{(item.purchase_tasks||[]).map(task=><div className="entity-loyalty-task-summary" key={task.id}><strong>{task.title}</strong><small>{task.details}</small></div>)}<button type="button" onClick={()=>{setTab('vouchers');setOffer({...emptyOffer,kind:'loyalty',loyalty_programme_id:item.id});}}>Add discount / free-item reward</button>{purchaseProgramme===item.id&&<LoyaltyPurchaseForm key={item.id} programme={item} busy={busy} onAward={body=>recordPurchase(item,body)}/> }</div><div className="entity-record-actions"><button type="button" disabled={busy} onClick={()=>{setProgramme(item);setEditing(item.id);}}>Edit</button>{item.active&&<button type="button" onClick={()=>{setPurchaseProgramme(purchaseProgramme===item.id?'':item.id);}}> {purchaseProgramme===item.id?'Cancel':'Record purchase'}</button>}</div></article>)}<h3>Purchase points awarded</h3><small>Latest 100 · Points appear in customer wallets.</small>{!data.purchases?.length&&<p>No purchases recorded yet.</p>}{data.purchases?.map(item=><article key={item.id}><div><strong>{item.recipient_name||'Member'} · +{item.points_awarded} points</strong><span>{(item.amount_minor/100).toFixed(2)} {item.currency} · Receipt {item.receipt_reference}{item.purchase_task_title && ' · '+item.purchase_task_title}</span><small>{new Date(item.created_at).toLocaleDateString()}</small></div></article>)}</>:<><a className="entity-approver-link" href="/approver-login"><ShieldCheck size={17}/>Open approver login</a>{!data.approvers.length&&<p>No approvers yet. Create a staff account.</p>}{data.approvers.map(item=><article className="entity-staff-row" key={item.id}><div><strong>{item.display_name}</strong><span>{item.email}</span><small>{!item.active?'Disabled':item.requires_password_change?(new Date(item.temporary_expires_at)<new Date()?'Temporary login expired':'Password change pending'):'Active'}</small><div className="entity-staff-permissions">{[['can_rewards','Rewards'],['can_challenges','Challenges']].map(([key,label])=><label className="entity-check" key={key}><input type="checkbox" checked={item[key]} disabled={busy} onChange={(e)=>mutate(`/approvers/${item.id}`,{active:item.active,can_rewards:item.can_rewards,can_challenges:item.can_challenges,[key]:e.target.checked},'PATCH')}/>{label}</label>)}</div></div><button type="button" disabled={busy} onClick={()=>mutate(`/approvers/${item.id}`,{active:!item.active,can_rewards:item.can_rewards,can_challenges:item.can_challenges},'PATCH')}>{item.active?'Disable':'Enable'}</button></article>)}</>}
    </div></div></>}
  </section>;
}

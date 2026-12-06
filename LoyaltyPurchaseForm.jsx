import {useState} from 'react';
import {ShoppingBag} from 'lucide-react';
import RecipientPicker from './RecipientPicker.jsx';
export default function LoyaltyPurchaseForm({programme,busy,onAward}){
  const [recipient,setRecipient]=useState(null),[amount,setAmount]=useState(''),[receipt,setReceipt]=useState(''),[taskId,setTaskId]=useState(''),[review,setReview]=useState(null),[error,setError]=useState('');
  const tasks=programme.purchase_tasks||[];
  const task=tasks.find(item=>item.id===taskId);
  const rate=programme.points_per_unit;
  const key=`${programme.id}|${recipient?.id}|${amount}|${receipt}|${taskId}|${rate}`;
  const submit=async event=>{
    event.preventDefault();setError('');
    if(!recipient){setError('Search and select a registered user first.');return;}
    if(tasks.length&&!task){setError('Choose the purchase task that matches this receipt.');return;}
    if(review?.key!==key){
      const match=amount.trim().match(/^([1-9]\d{0,5}|0)(?:\.(\d{1,2}))?$/);
      const cents=match?Number(match[1])*100+Number((match[2]||'').padEnd(2,'0')):0;
      const points=Math.floor(cents*Number(rate)/100);
      if(!cents||points<1||points>1000000){setError('Enter a valid amount that earns between 1 and 1,000,000 whole points.');return;}
      if(!/^[A-Za-z0-9][A-Za-z0-9._\/-]{2,79}$/.test(receipt.trim())){setError('Enter a valid unique receipt reference.');return;}
      setReview({key,points});return;
    }
    await onAward({user_id:recipient.id,amount,receipt_reference:receipt,...(tasks.length?{purchase_task_id:taskId}:{})});
  };
  return <form className="entity-issue-form" onSubmit={submit}>
    <RecipientPicker selected={recipient} onSelect={setRecipient} label="Customer who made the purchase"/>
    {tasks.length>0&&<label>Purchase earning task<select required value={taskId} onChange={event=>{const selected=tasks.find(item=>item.id===event.target.value);setTaskId(event.target.value);setAmount(selected?.item_value?Number(selected.item_value).toFixed(2):'');setReview(null);}}><option value="">Choose the matching task</option>{tasks.map(item=>{const tier=item.discount_tiers?.[0];return <option key={item.id} value={item.id}>{item.title} · {tier?`${Number(tier.points).toLocaleString()} pts → ${tier.discount_percent}% off`:'No discount configured'}</option>;})}</select>{task?.details&&<small>{task.details}</small>}</label>}
    <label>Purchase amount ({programme.currency})<input inputMode="decimal" type="text" value={amount} required placeholder="0.00" onChange={event=>{setAmount(event.target.value);setReview(null);}}/></label>
    <label>Unique receipt reference<input type="text" value={receipt} required minLength={3} maxLength={80} placeholder="e.g. INV-2026-001" onChange={event=>setReceipt(event.target.value)}/></label>
    <small>Only record a purchase your business has verified. One task per receipt; a receipt earns points once. This does not charge the customer.</small>
    {error&&<p role="alert">{error}</p>}
    {review?.key===key&&<div className="entity-purchase-review" role="status"><strong>Confirm this award</strong><span>{recipient?.name} · {amount} {programme.currency} · {receipt}{task?` · ${task.title}`:''}</span><b>+{review.points} points</b><small>This immediately increases the customer’s reward-card balance. Check the receipt before confirming.</small></div>}
    <button className="entity-rewards-primary" disabled={busy||!recipient}><ShoppingBag size={16}/>{review?.key===key?`Confirm & award ${review.points} points`:'Review purchase points'}</button>
  </form>;
}

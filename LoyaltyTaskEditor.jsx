import {Plus,Trash2} from 'lucide-react';
export default function LoyaltyTaskEditor({tasks=[],currency='BBD',onChange,disabled=false}){
  const update=(id,key,value)=>onChange(tasks.map(task=>task.id===id?{...task,[key]:value}:task));
  const updateTier=(taskId,key,value)=>{
    const task=tasks.find(item=>item.id===taskId);
    const tier=task?.discount_tiers?.[0]||{id:crypto.randomUUID(),points:'',discount_percent:''};
    update(taskId,'discount_tiers',[{...tier,[key]:value}]);
  };
  return <fieldset className="entity-loyalty-tasks" disabled={disabled}>
    <legend>Purchase earning tasks</legend>
    <p>Create separate rules for stays, dining, activities or other purchases. Choose one rule per receipt; earned points can be redeemed for card rewards.</p>
    {tasks.map((task,index)=><div className="entity-loyalty-task" key={task.id}>
      <header><strong>Task {index+1}</strong><button type="button" aria-label={`Remove purchase task ${index+1}`} onClick={()=>onChange(tasks.filter(item=>item.id!==task.id))}><Trash2 size={16}/></button></header>
      <label>Task {index+1} name<input required maxLength={120} value={task.title} placeholder="e.g. Dine with us" onChange={event=>update(task.id,'title',event.target.value)}/></label>
      <label>Task {index+1} eligible purchases<textarea maxLength={500} value={task.details} placeholder="Which purchases qualify?" onChange={event=>update(task.id,'details',event.target.value)}/></label>
      <label>Activity/item value ({currency})<input type="number" min="0.01" max="999999.99" step="0.01" value={task.item_value??''} placeholder="Optional fixed value" onChange={event=>update(task.id,'item_value',event.target.value)}/></label>
      <fieldset className="entity-loyalty-tasks__discounts"><legend>{task.title||`Task ${index+1}`} discount</legend><p>Set one discount unlocked by points earned from this task. Purchases use the programme’s shared points earning rate.</p>
        {(()=>{const tier=task.discount_tiers?.[0]||{points:'',discount_percent:''};return <div className="entity-loyalty-tier" key={tier.id||task.id}><div className="entity-rewards-pair"><label>Points required<input type="number" min={1} max={10000000} step={1} required value={tier.points} onChange={event=>updateTier(task.id,'points',event.target.value)}/></label><label>Discount rate (%)<input type="number" min={0.01} max={100} step={0.01} required value={tier.discount_percent} onChange={event=>updateTier(task.id,'discount_percent',event.target.value)}/></label></div></div>;})()}
      </fieldset>
    </div>)}
    <button type="button" disabled={tasks.length>=20} onClick={()=>onChange([...tasks,{id:crypto.randomUUID(),title:'',details:'',item_value:'',points_per_unit:1,discount_tiers:[{id:crypto.randomUUID(),points:'',discount_percent:''}]}])}><Plus size={17}/>Add purchase task</button>
    <small>{tasks.length}/20 tasks. Every task has one discount rule; all purchases use the programme’s shared points earning rate.</small>
  </fieldset>;
}

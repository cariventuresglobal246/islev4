-- Multiple purchase-earning rules per programme. Existing rates remain valid.
alter table tourism_entities.loyalty_programmes
  add column if not exists purchase_tasks jsonb not null default '[]'::jsonb;
alter table tourism_entities.loyalty_programmes
  drop constraint if exists loyalty_programmes_purchase_tasks_check;
alter table tourism_entities.loyalty_programmes
  add constraint loyalty_programmes_purchase_tasks_check
  check(jsonb_typeof(purchase_tasks)='array' and jsonb_array_length(purchase_tasks)<=20);
alter table tourism_entities.loyalty_purchases
  add column if not exists purchase_task_id uuid,
  add column if not exists purchase_task_title text,
  add column if not exists points_per_unit integer;
notify pgrst,'reload schema';

alter table bills.other_bills
  add column if not exists source_type text,
  add column if not exists source_id text,
  add column if not exists source_metadata jsonb not null default '{}'::jsonb;

create unique index if not exists other_bills_user_source_unique
  on bills.other_bills (user_id, source_type, source_id)
  where source_type is not null and source_id is not null;



-- Track current voucher holder separately from the account that paid points.
-- This lets users transfer an issued voucher without refunding its points.
alter table tourism_entities.wallet_redemptions
  add column if not exists holder_user_id uuid references auth.users(id) on delete set null;

create index if not exists wallet_redemptions_holder_created_idx
  on tourism_entities.wallet_redemptions(holder_user_id,created_at desc)
  where holder_user_id is not null;

create unique index if not exists wallet_redemptions_company_holder_unique
  on tourism_entities.wallet_redemptions(offer_id,holder_user_id)
  where issued_source='company' and holder_user_id is not null;

notify pgrst,'reload schema';

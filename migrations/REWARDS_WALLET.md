# Rewards card configuration

Apply `20260926_create_rewards_wallet.sql` before `20260926_rewards_card_membership.sql`.

The wallet contains one card per authenticated traveler. The API validates the
Supabase bearer token and scopes card membership, ledger entries, vouchers and
claims to that user. There is no browser endpoint for assigning membership tiers.

## Branding and membership

Configure `tourism_entities.wallet_memberships` through a trusted admin/database
workflow. `user_id` is the Supabase auth user UUID. `operator_entity_id` references
`tourism_entities.entity_profiles.id`; that profile supplies `company_name` and
`logo_url`. Use an HTTPS or local URL for the logo. A missing or broken logo shows
operator initials; an unassigned operator shows ISLE branding.

`tier` accepts `standard`, `vip` or `exclusive`. Without an assigned membership,
the card displays Standard. No VIP/Exclusive benefits or thresholds are invented.
Optional `next_tier` and `next_tier_points` must both be supplied; progress uses
lifetime earned points. Reaching a target does not automatically change the tier.

Points currently belong to the shared ISLE wallet, not separate operator balances.
The front's `ISLE`-prefixed member number is a stable server-derived display
reference, not a payment number or authentication credential. It is not used to
authorize redemption; sign-in and server-side balance checks remain mandatory.
Reward progress uses the available balance and published offer costs. Offers are
configured in `tourism_entities.reward_offers`; no demo offers are seeded.

## Verification

`npx vitest run src/rewardsWalletModel.test.js src/component-tests/RewardsWallet.test.jsx src/leisureVoiceIntent.test.js`

With the Vite server on port 5173, `node tests/ui/rewards-wallet-card.mjs` checks
desktop/mobile layout, flip controls and accessibility. Its intercepted synthetic
data is isolated from the real wallet and database. Screenshots go to
`.artifacts/wallet`.

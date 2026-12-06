# Reward approval setup

Apply `20260927_reward_approvals.sql` after the rewards wallet migrations.
Link every redeemable reward offer to its real operator using `reward_offers.provider_entity_id` (an `entity_profiles.id`). Offers without a linked provider cannot be approved. No provider is inferred from a display name.

Operators sign in at `/entities-login`; their Supabase user must be linked by `entity_profiles.auth_user_id`. The existing `/approval-portal` challenge-code workflow is preserved separately. New reward approvals always verify the Supabase JWT and operator ownership server-side.

Members first obtain an issued voucher or request an eligible competition prize in their wallet. “Enable card approval / generate backup code” grants a single-use, ten-minute approval session. The operator can photograph the member number or enter the random backup code. Scanning identifies the wallet; it does not create a reward, award points, or bypass eligibility. Approving a listed claim marks a voucher used or a prize fulfilled and records the approving account. Confirmation is for a reward being handed over, not a payment-card transaction. Repeat requests and wrong-business claims are rejected.

Photo QR decoding and card-number OCR run locally using self-hosted workers/models in `public/ocr`. Images are temporary browser blobs, revoked on cleanup, never persisted/uploaded. The server receives only the decoded QR payload/card identifier or backup code. Only a hash of the backup code is stored in the database. First OCR use downloads the local model; retaking a clear close-up or entering the generated backup code remains available.

This change targets localhost. The existing global Content Security Policy was deliberately left unchanged. Before hosted deployment, review whether that frontend's existing policy permits same-origin OCR workers, WASM execution and temporary image previews; no broad policy relaxation was applied here.

Wanderlust route notices persist challenge destination coordinates, not the user's GPS. Pressing the route button requests fresh location permission and opens a Google map; Google receives the origin/destination when loaded. Distances in notices are straight-line estimates, not driving distance.

# Deployment work

## Applied: ticket guards, seller withdrawals and RPC hardening (2026-12-29)

The three migrations from commit `fc79db1` and the follow-up RPC hardening were applied to both the production `flash` database and `flash_staging` on the VPS (`72.62.158.102`):

- `supabase/migrations/20261228120000_ticket_payment_guards.sql` - enforces tier price/status consistency in `reserve_ticket` and stops `release_ticket` from reopening closed sales.
- `supabase/migrations/20261228130000_seller_withdrawals.sql` - adds `payouts.business_id` with backfill, and the `claim_seller_payouts`, `restore_seller_payouts`, `complete_seller_payouts` and `seller_withdrawal_summary` RPCs.
- `supabase/migrations/20261229130000_ticket_and_withdrawal_rpc_hardening.sql` - keeps the unlimited-tier semantics from `20261226170000` in `reserve_ticket`/`release_ticket` and removes the default PUBLIC/anon/authenticated execute grants from all six ticket and withdrawal RPCs, granting only `service_role`.

Backups were verified with `pg_restore --list` before applying:

- Production: `/opt/flash/backups/flash-20261229T085319Z.dump`
- Staging: `/opt/flash/backups/flash_staging-20261229T084817Z.dump`

Verification completed:

- Both databases have `payouts.business_id`, and all six RPCs report `anon=false`, `service=true`.
- PostgREST schema reloaded with `notify pgrst, 'reload schema'`; unauthenticated RPC calls return `401`.
- Transactional rollback checks on staging and production confirmed finite-tier decrement/restore, closed-sale preservation, unchanged unlimited inventory, and price-mismatch rejection.

Do not run `ops/flash/deploy.sh` for follow-up migrations: it replays every top-level `*.sql` in `/opt/flash` and then loads `seed.sql`. The documented `scp -r ops/flash supabase ...:/opt/` also places new migrations under `/opt/supabase/migrations`, where the script does not look. For targeted follow-ups, copy the migration to `/opt/flash`, back up the database, and apply only that file with `psql -v ON_ERROR_STOP=1 --single-transaction`.

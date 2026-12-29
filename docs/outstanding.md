# Outstanding deployment work

## Apply two new migrations on the production VPS

Commit `fc79db1` ("fix: free tickets, seller withdrawals, offline old data and payment guards") added two additive migrations that are **not yet applied** to the production Postgres stack on `72.62.158.102`:

- `supabase/migrations/20261228120000_ticket_payment_guards.sql` — enforces tier price/status consistency in `reserve_ticket` and stops `release_ticket` from reopening closed sales.
- `supabase/migrations/20261228130000_seller_withdrawals.sql` — adds `payouts.business_id` with backfill, and the `claim_seller_payouts`, `restore_seller_payouts`, `complete_seller_payouts` and `seller_withdrawal_summary` RPCs.

**Impact until applied:** the deployed Vercel app serves the new UI, but the seller "Withdraw" action calls `rpc("seller_withdrawal_summary")` and `rpc("claim_seller_payouts")`, so the Payments console will show "We could not load your payout balance" and withdrawals will fail. The database-side ticket guards are also inactive.

**How to apply** (on a machine with the VPS deploy key `~/.ssh/deploy_key`):

```bash
scp -i ~/.ssh/deploy_key -r ops/flash supabase root@72.62.158.102:/opt/
ssh -i ~/.ssh/deploy_key root@72.62.158.102 "bash /opt/flash/deploy.sh"
```

`ops/flash/deploy.sh` applies every `*.sql` in filename order, reloads the PostgREST schema (`notify pgrst, 'reload schema'`), and then loads `seed.sql`. The `~/.ssh/scalmint_deploy` key available on the Termux host was denied by `root@72.62.158.102`, so this step could not be completed from here.

Verify afterwards: `GET /dashboard/<businessId>/settlement` loads the balance and the "Withdraw" button; `npm run db:check` remains green.

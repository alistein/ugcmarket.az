-- Admin panel, H6 "brands agree to pay" (wiki decisions/admin-panel, D7): a manual yes/no mark on a brand,
-- set by an admin in the admin panel (PATCH /api/brands/:id/pay, audited in admin_actions).
-- Written by the service role only. Brands keep their column-level grants from
-- 20261112100000_creator_profile.sql (insert/update of name, logo_url, category, website), so these new
-- columns are not writable by anon or authenticated, exactly like review_status.

alter table public.brands
  add column if not exists agreed_to_pay boolean not null default false,
  add column if not exists agreed_to_pay_at timestamptz;

-- Explicit, in case a broader grant is ever added: owners must never mark themselves as paying.
revoke insert (agreed_to_pay, agreed_to_pay_at), update (agreed_to_pay, agreed_to_pay_at)
  on public.brands from anon, authenticated;

comment on column public.brands.agreed_to_pay is
  'Admin-only mark (H6): the brand agreed to pay for the service. Service role writes it.';
comment on column public.brands.agreed_to_pay_at is
  'When agreed_to_pay was last switched on; null when off.';

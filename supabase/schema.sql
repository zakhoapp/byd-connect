begin;
create table if not exists public.byd_latest (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 sample_at timestamptz not null, received_at timestamptz not null default now(), data jsonb not null
);
create table if not exists public.byd_history (
 owner_id uuid not null references auth.users(id) on delete cascade,
 minute_at timestamptz not null, sample_at timestamptz not null, data jsonb not null,
 primary key(owner_id,minute_at)
);
alter table public.byd_latest enable row level security;
alter table public.byd_history enable row level security;
revoke all on public.byd_latest, public.byd_history from public, anon, authenticated;
grant select on public.byd_latest, public.byd_history to authenticated;
grant select,insert,update,delete on public.byd_latest, public.byd_history to service_role;
create policy byd_latest_owner_read on public.byd_latest for select to authenticated using ((select auth.uid()) = owner_id);
create policy byd_history_owner_read on public.byd_history for select to authenticated using ((select auth.uid()) = owner_id);
create or replace function public.byd_ingest(p_owner uuid,p_sample timestamptz,p_data jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
 insert into public.byd_latest(owner_id,sample_at,received_at,data) values(p_owner,p_sample,now(),p_data)
 on conflict(owner_id) do update set sample_at=excluded.sample_at, received_at=excluded.received_at, data=excluded.data
 where excluded.sample_at >= public.byd_latest.sample_at;
 insert into public.byd_history(owner_id,minute_at,sample_at,data) values(p_owner,date_trunc('minute',p_sample),p_sample,p_data)
 on conflict(owner_id,minute_at) do update set sample_at=excluded.sample_at,data=excluded.data
 where excluded.sample_at > public.byd_history.sample_at;
end; $$;
revoke all on function public.byd_ingest(uuid,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.byd_ingest(uuid,timestamptz,jsonb) to service_role;
commit;

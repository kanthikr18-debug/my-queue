-- วางทั้งไฟล์ใน Supabase > SQL Editor แล้วกด Run (รันซ้ำได้ ข้อมูลไม่หาย)

create table if not exists public.owners (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table if not exists public.shop (
  id int primary key default 1 check (id = 1),
  name text not null default 'ร้านกระต่ายบนก้อนเมฆ' check (char_length(name) between 1 and 40),
  welcome text not null default 'ยินดีต้อนรับค่ะ แวะมาเช็กคิวงานได้เลยนะคะ' check (char_length(welcome) <= 200),
  color text not null default '#bfe0f5' check (color ~ '^#[0-9a-fA-F]{6}$'),
  cover_url text not null default '',
  avatar_url text not null default '',
  facebook text not null default '' check (facebook = '' or facebook ~ '^https://'),
  line text not null default '' check (line = '' or line ~ '^https://'),
  instagram text not null default '' check (instagram = '' or instagram ~ '^https://'),
  accepting boolean not null default true,
  next_date date,
  seq int not null default 0
);
insert into public.shop (id) values (1) on conflict (id) do nothing;

create table if not exists public.jobs (
  id text primary key default gen_random_uuid()::text,
  no int,
  name text not null check (char_length(name) <= 80),
  type text not null check (char_length(type) <= 60),
  channel text not null default '',
  contact text not null default '',
  details text not null default '',
  note text not null default '',
  alias text not null default '' check (char_length(alias) <= 40),
  visible boolean not null default true,
  start_date date,
  due date,
  status text not null default 'waiting' check (status in ('waiting','doing','done')),
  progress int not null default 0 check (progress between 0 and 100),
  urgent boolean not null default false,
  position double precision
);

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.owners where user_id = auth.uid()) $$;

-- ออกเลขคิวและลำดับให้อัตโนมัติ คิวด่วนใหม่จะขึ้นบนสุด
create or replace function public.job_defaults() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.no is null then
    update public.shop set seq = seq + 1 where id = 1 returning seq into new.no;
  else
    update public.shop set seq = greatest(seq, new.no) where id = 1;
  end if;
  if new.position is null then
    if new.urgent then
      select coalesce(min(position), 0) - 1 into new.position from public.jobs;
    else
      select coalesce(max(position), 0) + 1 into new.position from public.jobs;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists job_defaults on public.jobs;
create trigger job_defaults before insert on public.jobs
for each row execute function public.job_defaults();

-- สิทธิ์: ลูกค้าอ่านตารางโดยตรงไม่ได้ เจ้าของร้านเท่านั้นที่อ่านและแก้ได้
alter table public.owners enable row level security;
alter table public.shop enable row level security;
alter table public.jobs enable row level security;
revoke all on public.owners, public.shop, public.jobs from anon, authenticated;
grant select, update on public.shop to authenticated;
grant select, insert, update, delete on public.jobs to authenticated;

drop policy if exists owner_shop on public.shop;
create policy owner_shop on public.shop for all to authenticated
using (public.is_owner()) with check (public.is_owner());
drop policy if exists owner_jobs on public.jobs;
create policy owner_jobs on public.jobs for all to authenticated
using (public.is_owner()) with check (public.is_owner());

-- ข้อมูลหน้าร้าน: ส่งออกเฉพาะคอลัมน์ที่เปิดเผยได้
create or replace function public.get_storefront() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'shop', (select to_jsonb(s) - 'seq' - 'id' from public.shop s where id = 1),
    'waiting', (select count(*) from public.jobs where status = 'waiting'),
    'progress', (select coalesce(round(avg(progress)), 0) from public.jobs where visible),
    'jobs', (select coalesce(jsonb_agg(jsonb_build_object(
        'label', coalesce(nullif(btrim(alias), ''), 'คิว #' || lpad(no::text, greatest(3, length(no::text)), '0')),
        'type', type, 'due', due, 'status', status, 'progress', progress)
        order by (status = 'done'), position, no), '[]'::jsonb)
      from public.jobs where visible)
  )
$$;

-- เลื่อนลำดับคิวขึ้น (-1) หรือลง (1)
create or replace function public.move_job(p_id text, p_dir int) returns void
language plpgsql set search_path = '' as $$
declare me record; other record;
begin
  if not public.is_owner() then raise exception 'not allowed'; end if;
  update public.jobs j set position = r.n from (
    select id, row_number() over (order by (status = 'done'), position, no) n from public.jobs
  ) r where j.id = r.id;
  select * into me from public.jobs where id = p_id;
  select * into other from public.jobs
    where position = me.position + sign(p_dir) and (status = 'done') = (me.status = 'done');
  if other.id is null then return; end if;
  update public.jobs set position = other.position where id = me.id;
  update public.jobs set position = me.position where id = other.id;
end $$;

-- กู้คืนข้อมูลแบบทั้งชุด ถ้าผิดพลาดข้อมูลเดิมยังอยู่
create or replace function public.restore_data(p_jobs jsonb, p_shop jsonb) returns void
language plpgsql set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'not allowed'; end if;
  delete from public.jobs where true;
  update public.shop set
    seq = 0,
    name = coalesce(p_shop->>'name', name),
    welcome = coalesce(p_shop->>'welcome', welcome),
    color = coalesce(p_shop->>'color', color),
    cover_url = coalesce(p_shop->>'cover_url', cover_url),
    avatar_url = coalesce(p_shop->>'avatar_url', avatar_url),
    facebook = coalesce(p_shop->>'facebook', facebook),
    line = coalesce(p_shop->>'line', line),
    instagram = coalesce(p_shop->>'instagram', instagram),
    accepting = coalesce((p_shop->>'accepting')::boolean, accepting),
    next_date = case when p_shop ? 'next_date' then (p_shop->>'next_date')::date else next_date end
  where id = 1;
  insert into public.jobs
    select * from jsonb_populate_recordset(null::public.jobs, p_jobs);
end $$;

revoke all on function public.get_storefront(), public.is_owner(), public.move_job(text,int), public.restore_data(jsonb,jsonb) from public, anon;
grant execute on function public.get_storefront() to anon, authenticated;
grant execute on function public.is_owner(), public.move_job(text,int), public.restore_data(jsonb,jsonb) to authenticated;

-- ที่เก็บภาพปกและรูปโปรไฟล์ (ดูได้ทุกคน อัปโหลดได้เฉพาะเจ้าของร้าน)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shop', 'shop', true, 2097152, array['image/jpeg'])
on conflict (id) do nothing;
drop policy if exists shop_images_read on storage.objects;
create policy shop_images_read on storage.objects for select to authenticated
using (bucket_id = 'shop' and public.is_owner());
drop policy if exists shop_images_add on storage.objects;
create policy shop_images_add on storage.objects for insert to authenticated
with check (bucket_id = 'shop' and public.is_owner());
drop policy if exists shop_images_delete on storage.objects;
create policy shop_images_delete on storage.objects for delete to authenticated
using (bucket_id = 'shop' and public.is_owner());

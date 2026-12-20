-- CampusBite Migration 025: Phase 17 Communication & Notification Centre
-- Safe, additive, non-destructive migration.

-- 1. Extend public.notifications safely
alter table public.notifications
  add column if not exists category text not null default 'order',
  add column if not exists title text,
  add column if not exists target_role text,
  add column if not exists dedup_key text;

create unique index if not exists idx_notifications_dedup_key
  on public.notifications(dedup_key)
  where dedup_key is not null;

create index if not exists idx_notifications_user_cat_read
  on public.notifications(user_id, is_read, category, created_at desc);

-- 2. Notification Preferences table
create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  order_updates boolean not null default true,
  pickup_delivery boolean not null default true,
  subscriptions boolean not null default true,
  offers_loyalty boolean not null default true,
  announcements boolean not null default true,
  channel_in_app boolean not null default true,
  channel_email boolean not null default false,
  channel_sms boolean not null default false,
  channel_whatsapp boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='notification_preferences' and policyname='notif_prefs_own') then
    create policy "notif_prefs_own" on public.notification_preferences
      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;

-- 3. Admin Announcements table
create table if not exists public.admin_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  target_role text not null default 'all'
    check (target_role in ('all', 'student', 'restaurant', 'delivery', 'admin')),
  created_by uuid references public.profiles(id) on delete set null,
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.admin_announcements enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='admin_announcements' and policyname='announcements_read_all') then
    create policy "announcements_read_all" on public.admin_announcements for select using (true);
  end if;
end $$;

-- 4. Multi-role Notification RPCs
create or replace function public.get_user_notifications(
  p_user_id uuid,
  p_category text default null,
  p_limit integer default 40
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_cat text := nullif(lower(trim(coalesce(p_category, ''))), '');
  v_limit integer := greatest(5, least(coalesce(p_limit, 40), 100));
begin
  select role into v_role from public.profiles where id = p_user_id;

  return jsonb_build_object(
    'notifications', coalesce((
      select jsonb_agg(to_jsonb(n))
      from (
        select id, user_id, order_id, title, message, category, target_role, is_read, created_at
        from public.notifications
        where user_id = p_user_id
          and (v_cat is null or v_cat = 'all' or category = v_cat)
        order by created_at desc
        limit v_limit
      ) n
    ), '[]'::jsonb),
    'unread_count', (
      select count(*)::integer
      from public.notifications
      where user_id = p_user_id and is_read = false
    ),
    'announcements', coalesce((
      select jsonb_agg(to_jsonb(a))
      from (
        select id, title, message, target_role, starts_at, expires_at, created_at
        from public.admin_announcements
        where is_active = true
          and starts_at <= now()
          and (expires_at is null or expires_at > now())
          and (target_role = 'all' or target_role = coalesce(v_role, 'student'))
        order by created_at desc
        limit 10
      ) a
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.get_notification_preferences(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.notification_preferences%rowtype;
begin
  select * into v_row from public.notification_preferences where user_id = p_user_id;
  if not found then
    return jsonb_build_object(
      'user_id', p_user_id,
      'order_updates', true,
      'pickup_delivery', true,
      'subscriptions', true,
      'offers_loyalty', true,
      'announcements', true,
      'channel_in_app', true,
      'channel_email', false,
      'channel_sms', false,
      'channel_whatsapp', false
    );
  end if;
  return to_jsonb(v_row);
end;
$$;

create or replace function public.upsert_notification_preferences(
  p_user_id uuid,
  p_order_updates boolean default true,
  p_pickup_delivery boolean default true,
  p_subscriptions boolean default true,
  p_offers_loyalty boolean default true,
  p_announcements boolean default true,
  p_channel_in_app boolean default true,
  p_channel_email boolean default false,
  p_channel_sms boolean default false,
  p_channel_whatsapp boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notification_preferences (
    user_id, order_updates, pickup_delivery, subscriptions, offers_loyalty, announcements,
    channel_in_app, channel_email, channel_sms, channel_whatsapp, updated_at
  )
  values (
    p_user_id,
    coalesce(p_order_updates, true),
    coalesce(p_pickup_delivery, true),
    coalesce(p_subscriptions, true),
    coalesce(p_offers_loyalty, true),
    coalesce(p_announcements, true),
    coalesce(p_channel_in_app, true),
    coalesce(p_channel_email, false),
    coalesce(p_channel_sms, false),
    coalesce(p_channel_whatsapp, false),
    now()
  )
  on conflict (user_id) do update set
    order_updates = excluded.order_updates,
    pickup_delivery = excluded.pickup_delivery,
    subscriptions = excluded.subscriptions,
    offers_loyalty = excluded.offers_loyalty,
    announcements = excluded.announcements,
    channel_in_app = excluded.channel_in_app,
    channel_email = excluded.channel_email,
    channel_sms = excluded.channel_sms,
    channel_whatsapp = excluded.channel_whatsapp,
    updated_at = now();

  return public.get_notification_preferences(p_user_id);
end;
$$;

create or replace function public.publish_admin_announcement(
  p_admin_id uuid,
  p_title text,
  p_message text,
  p_target_role text default 'all',
  p_expires_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ann public.admin_announcements%rowtype;
  v_role text := lower(trim(coalesce(p_target_role, 'all')));
  v_notified integer := 0;
begin
  if v_role not in ('all', 'student', 'restaurant', 'delivery', 'admin') then
    raise exception 'Invalid target role: %', v_role;
  end if;

  insert into public.admin_announcements (title, message, target_role, created_by, expires_at, is_active)
  values (trim(p_title), trim(p_message), v_role, p_admin_id, p_expires_at, true)
  returning * into v_ann;

  insert into public.notifications (user_id, title, message, category, target_role, dedup_key)
  select
    p.id,
    v_ann.title,
    v_ann.message,
    'announcement',
    p.role,
    'ann:' || v_ann.id::text || ':' || p.id::text
  from public.profiles p
  where (v_role = 'all' or p.role = v_role)
  on conflict (dedup_key) where dedup_key is not null do nothing;

  get diagnostics v_notified = row_count;

  return jsonb_build_object(
    'announcement', to_jsonb(v_ann),
    'recipients_notified', v_notified
  );
end;
$$;

-- 5. Deduplicated Order Lifecycle & Cancellation Notifications Trigger
create or replace function public.trg_orders_phase17_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_id uuid;
  v_rest_name text;
begin
  select r.owner_id, r.name into v_owner_id, v_rest_name
  from public.restaurants r
  where r.id = new.restaurant_id;

  if tg_op = 'INSERT' then
    if v_owner_id is not null then
      insert into public.notifications (user_id, order_id, title, message, category, target_role, dedup_key)
      values (
        v_owner_id, new.id,
        'New Order ' || new.pickup_code,
        'New order ' || new.pickup_code || ' (₹' || round(new.total_amount, 2)::text || ') received for ' || coalesce(v_rest_name, 'your kitchen') || '.',
        'order', 'restaurant',
        'ord_new:' || new.id::text
      )
      on conflict (dedup_key) where dedup_key is not null do nothing;
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' and new.order_status is distinct from old.order_status then
    if new.order_status = 'ready_for_pickup' then
      insert into public.notifications (user_id, order_id, title, message, category, target_role, dedup_key)
      values (
        new.student_id, new.id,
        'Order Ready (' || new.pickup_code || ')',
        'Your order ' || new.pickup_code || ' from ' || coalesce(v_rest_name, 'CampusBite') || ' is ready!',
        'pickup', 'student',
        'ord_ready:' || new.id::text
      )
      on conflict (dedup_key) where dedup_key is not null do nothing;
    elsif new.order_status = 'cancelled' then
      insert into public.notifications (user_id, order_id, title, message, category, target_role, dedup_key)
      values (
        new.student_id, new.id,
        'Order Cancelled (' || new.pickup_code || ')',
        'Order ' || new.pickup_code || ' was cancelled. Any eligible points/coupons have been reconciled.',
        'cancellation', 'student',
        'ord_cancel_stu:' || new.id::text
      )
      on conflict (dedup_key) where dedup_key is not null do nothing;

      if v_owner_id is not null then
        insert into public.notifications (user_id, order_id, title, message, category, target_role, dedup_key)
        values (
          v_owner_id, new.id,
          'Order Cancelled (' || new.pickup_code || ')',
          'Student order ' || new.pickup_code || ' was cancelled.',
          'cancellation', 'restaurant',
          'ord_cancel_own:' || new.id::text
        )
        on conflict (dedup_key) where dedup_key is not null do nothing;
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_orders_phase17_notify on public.orders;
create trigger trg_orders_phase17_notify
  after insert or update of order_status on public.orders
  for each row
  execute function public.trg_orders_phase17_notify();

grant select on public.admin_announcements to anon, authenticated;
grant select, insert, update on public.notification_preferences to authenticated;
grant execute on function public.get_user_notifications(uuid, text, integer) to anon, authenticated;
grant execute on function public.get_notification_preferences(uuid) to anon, authenticated;
grant execute on function public.upsert_notification_preferences(uuid, boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean) to anon, authenticated;
grant execute on function public.publish_admin_announcement(uuid, text, text, text, timestamptz) to anon, authenticated;

create or replace function public.set_admin_announcement_active(
  p_announcement_id uuid,
  p_is_active boolean
)
returns public.admin_announcements
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.admin_announcements%rowtype;
begin
  update public.admin_announcements
  set is_active = coalesce(p_is_active, false)
  where id = p_announcement_id
  returning * into v_row;

  if not found then
    raise exception 'Announcement not found.';
  end if;
  return v_row;
end;
$$;

grant execute on function public.set_admin_announcement_active(uuid, boolean) to anon, authenticated;

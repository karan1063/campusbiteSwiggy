-- ============================================================================
-- CampusBite: Student & Restaurant Self-Registration (Demo Prototype)
-- Admin registration is strictly disallowed at database level.
-- ============================================================================

create extension if not exists pgcrypto;

create or replace function public.register_demo_account(
  p_full_name text,
  p_email text,
  p_password text,
  p_role text,
  p_restaurant_name text default null,
  p_cuisine text default null,
  p_address text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user_id uuid := gen_random_uuid();
  v_email text := lower(trim(coalesce(p_email, '')));
  v_name text := trim(coalesce(p_full_name, ''));
  v_rest_id uuid;
begin
  if p_role not in ('student', 'restaurant') then
    raise exception 'Registration is only allowed for Student or Restaurant accounts.'
      using errcode = '42501';
  end if;

  if length(v_name) < 2 then
    raise exception 'Full name must be at least 2 characters.' using errcode = '22023';
  end if;

  if v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Please enter a valid email address.' using errcode = '22023';
  end if;

  if length(coalesce(p_password, '')) < 6 then
    raise exception 'Password must be at least 6 characters.' using errcode = '22023';
  end if;

  if p_role = 'restaurant' and length(trim(coalesce(p_restaurant_name, ''))) < 2 then
    raise exception 'Restaurant name is required.' using errcode = '22023';
  end if;

  if exists (select 1 from public.profiles where lower(email) = v_email)
     or exists (select 1 from auth.users where lower(email) = v_email) then
    raise exception 'An account with this email already exists.' using errcode = '23505';
  end if;

  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
  )
  values (
    v_user_id,
    '00000000-0000-4000-8000-000000000000',
    'authenticated',
    'authenticated',
    v_email,
    crypt(p_password, gen_salt('bf')),
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', v_name, 'role', p_role)
  );

  insert into public.profiles (id, full_name, email, role)
  values (v_user_id, v_name, v_email, p_role);

  if p_role = 'restaurant' then
    v_rest_id := gen_random_uuid();
    insert into public.restaurants (
      id, owner_id, name, description, address, cuisine, is_active, approval_status
    )
    values (
      v_rest_id,
      v_user_id,
      trim(p_restaurant_name),
      'Registered demo partner kitchen on CampusBite.',
      coalesce(nullif(trim(p_address), ''), 'Demo Campus Food Court'),
      coalesce(nullif(trim(p_cuisine), ''), 'Multi-Cuisine'),
      false,
      'pending'
    );
  end if;

  return jsonb_build_object(
    'user_id', v_user_id,
    'full_name', v_name,
    'email', v_email,
    'role', p_role,
    'restaurant_id', v_rest_id
  );
end;
$$;

create or replace function public.authenticate_registered_account(
  p_email text,
  p_password text,
  p_role text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_user record;
begin
  if p_role not in ('student', 'restaurant') then
    return null;
  end if;

  select p.id, p.full_name, p.email, p.role, u.encrypted_password
  into v_user
  from public.profiles p
  join auth.users u on u.id = p.id
  where lower(p.email) = v_email
    and p.role = p_role;

  if not found then
    return null;
  end if;

  if v_user.encrypted_password is null
     or v_user.encrypted_password <> crypt(p_password, v_user.encrypted_password) then
    return null;
  end if;

  return jsonb_build_object(
    'user_id', v_user.id,
    'full_name', v_user.full_name,
    'email', v_user.email,
    'role', v_user.role
  );
end;
$$;

grant execute on function public.register_demo_account(text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.authenticate_registered_account(text, text, text) to anon, authenticated;

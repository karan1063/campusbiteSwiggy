-- CampusBite Migration 023: Phase 15 Personalized Food Recommendation Engine
-- Safe, additive, non-destructive migration.

-- 1. Student Food Preferences table
create table if not exists public.student_food_preferences (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  dietary_preference text not null default 'any'
    check (dietary_preference in ('any', 'vegetarian', 'non_vegetarian', 'jain')),
  spice_preference text not null default 'any'
    check (spice_preference in ('any', 'spicy', 'mild')),
  preferred_cuisines text[] not null default '{}',
  preferred_categories text[] not null default '{}',
  max_budget_inr numeric(10, 2)
    check (max_budget_inr is null or (max_budget_inr > 0 and max_budget_inr <= 10000)),
  excluded_ingredients text[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.student_food_preferences enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'student_food_preferences' and policyname = 'student_prefs_select_own'
  ) then
    create policy "student_prefs_select_own"
      on public.student_food_preferences for select
      using (auth.uid() = student_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'student_food_preferences' and policyname = 'student_prefs_insert_own'
  ) then
    create policy "student_prefs_insert_own"
      on public.student_food_preferences for insert
      with check (auth.uid() = student_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'student_food_preferences' and policyname = 'student_prefs_update_own'
  ) then
    create policy "student_prefs_update_own"
      on public.student_food_preferences for update
      using (auth.uid() = student_id)
      with check (auth.uid() = student_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'student_food_preferences' and policyname = 'student_prefs_delete_own'
  ) then
    create policy "student_prefs_delete_own"
      on public.student_food_preferences for delete
      using (auth.uid() = student_id);
  end if;
end $$;

-- 2. Recommendation Feedback table (single row per student + menu item)
create table if not exists public.recommendation_feedback (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  menu_item_id uuid not null references public.menu_items(id) on delete cascade,
  feedback_type text not null
    check (feedback_type in ('like', 'dislike', 'not_interested', 'hide')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, menu_item_id)
);

create index if not exists idx_rec_feedback_student_item
  on public.recommendation_feedback(student_id, menu_item_id);

create index if not exists idx_rec_feedback_item_type
  on public.recommendation_feedback(menu_item_id, feedback_type);

create index if not exists idx_orders_student_created
  on public.orders(student_id, created_at desc);

create index if not exists idx_menu_items_available_price
  on public.menu_items(is_available, price)
  where is_available = true;

alter table public.recommendation_feedback enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'recommendation_feedback' and policyname = 'rec_feedback_select_own'
  ) then
    create policy "rec_feedback_select_own"
      on public.recommendation_feedback for select
      using (auth.uid() = student_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'recommendation_feedback' and policyname = 'rec_feedback_insert_own'
  ) then
    create policy "rec_feedback_insert_own"
      on public.recommendation_feedback for insert
      with check (auth.uid() = student_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'recommendation_feedback' and policyname = 'rec_feedback_update_own'
  ) then
    create policy "rec_feedback_update_own"
      on public.recommendation_feedback for update
      using (auth.uid() = student_id)
      with check (auth.uid() = student_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'recommendation_feedback' and policyname = 'rec_feedback_delete_own'
  ) then
    create policy "rec_feedback_delete_own"
      on public.recommendation_feedback for delete
      using (auth.uid() = student_id);
  end if;
end $$;

-- 3. Deterministic Dietary & Spice Classifiers (derived strictly from menu text)
create or replace function public.classify_menu_item_diet(
  p_name text,
  p_description text,
  p_category text
)
returns text
language sql
immutable
as $$
  select case
    when lower(coalesce(p_name, '') || ' ' || coalesce(p_description, '') || ' ' || coalesce(p_category, ''))
      ~* '\m(chicken|mutton|fish|prawn|prawns|shrimp|egg|eggs|omelette|bhurji|keema|lamb|meat|pepperoni|bacon|salami|seekh|non-veg|non veg|crab|tuna|salmon)\M'
    then 'non_vegetarian'
    else 'vegetarian'
  end;
$$;

create or replace function public.is_menu_item_jain_friendly(
  p_name text,
  p_description text,
  p_category text
)
returns boolean
language sql
immutable
as $$
  select
    public.classify_menu_item_diet(p_name, p_description, p_category) = 'vegetarian'
    and not (
      lower(coalesce(p_name, '') || ' ' || coalesce(p_description, '') || ' ' || coalesce(p_category, ''))
      ~* '\m(onion|garlic|potato|aloo|pyaz|lehsun|ginger|adrak|carrot|radish|mooli|beetroot)\M'
    );
$$;

create or replace function public.classify_menu_item_spice(
  p_name text,
  p_description text,
  p_category text
)
returns text
language sql
immutable
as $$
  select case
    when lower(coalesce(p_name, '') || ' ' || coalesce(p_description, '') || ' ' || coalesce(p_category, ''))
      ~* '\m(spicy|chilli|chili|schezwan|peri peri|vindaloo|kolhapuri|mirch|mirchi|pepper|hot|tandoori|tikka|kadai|masala|jalapeno|arrabbiata)\M'
    then 'spicy'
    when lower(coalesce(p_name, '') || ' ' || coalesce(p_description, '') || ' ' || coalesce(p_category, ''))
      ~* '\m(mild|sweet|korma|malai|butter|curd|dahi|lassi|idli|kheer|vanilla|chocolate|gulab|jamun|halwa|smoothie|shake|juice|tea|coffee)\M'
    then 'mild'
    else 'balanced'
  end;
$$;

-- 4. Student Food Preferences RPCs
create or replace function public.get_student_food_preferences(p_student_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.student_food_preferences%rowtype;
begin
  if p_student_id is null then
    raise exception 'Student ID is required';
  end if;

  select * into v_row
  from public.student_food_preferences
  where student_id = p_student_id;

  if not found then
    return jsonb_build_object(
      'student_id', p_student_id,
      'dietary_preference', 'any',
      'spice_preference', 'any',
      'preferred_cuisines', '[]'::jsonb,
      'preferred_categories', '[]'::jsonb,
      'max_budget_inr', null,
      'excluded_ingredients', '[]'::jsonb,
      'is_configured', false,
      'updated_at', null
    );
  end if;

  return jsonb_build_object(
    'student_id', v_row.student_id,
    'dietary_preference', v_row.dietary_preference,
    'spice_preference', v_row.spice_preference,
    'preferred_cuisines', to_jsonb(coalesce(v_row.preferred_cuisines, '{}')),
    'preferred_categories', to_jsonb(coalesce(v_row.preferred_categories, '{}')),
    'max_budget_inr', v_row.max_budget_inr,
    'excluded_ingredients', to_jsonb(coalesce(v_row.excluded_ingredients, '{}')),
    'is_configured', true,
    'updated_at', v_row.updated_at
  );
end;
$$;

create or replace function public.upsert_student_food_preferences(
  p_student_id uuid,
  p_dietary_preference text default 'any',
  p_spice_preference text default 'any',
  p_preferred_cuisines text[] default '{}',
  p_preferred_categories text[] default '{}',
  p_max_budget_inr numeric default null,
  p_excluded_ingredients text[] default '{}'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_diet text := lower(trim(coalesce(p_dietary_preference, 'any')));
  v_spice text := lower(trim(coalesce(p_spice_preference, 'any')));
  v_budget numeric := case when p_max_budget_inr is not null and p_max_budget_inr > 0 then round(p_max_budget_inr, 2) else null end;
  v_cuisines text[];
  v_categories text[];
  v_exclusions text[];
begin
  if p_student_id is null then
    raise exception 'Student ID is required';
  end if;

  if v_diet not in ('any', 'vegetarian', 'non_vegetarian', 'jain') then
    raise exception 'Invalid dietary_preference: %', v_diet;
  end if;

  if v_spice not in ('any', 'spicy', 'mild') then
    raise exception 'Invalid spice_preference: %', v_spice;
  end if;

  if v_budget is not null and (v_budget <= 0 or v_budget > 10000) then
    raise exception 'Budget must be between 1 and 10000 INR';
  end if;

  select coalesce(array_agg(distinct trim(x)) filter (where length(trim(x)) > 0), '{}')
  into v_cuisines
  from unnest(coalesce(p_preferred_cuisines, '{}')) as x;

  select coalesce(array_agg(distinct trim(x)) filter (where length(trim(x)) > 0), '{}')
  into v_categories
  from unnest(coalesce(p_preferred_categories, '{}')) as x;

  select coalesce(array_agg(distinct lower(trim(x))) filter (where length(trim(x)) > 0), '{}')
  into v_exclusions
  from unnest(coalesce(p_excluded_ingredients, '{}')) as x;

  insert into public.student_food_preferences (
    student_id,
    dietary_preference,
    spice_preference,
    preferred_cuisines,
    preferred_categories,
    max_budget_inr,
    excluded_ingredients,
    updated_at
  )
  values (
    p_student_id,
    v_diet,
    v_spice,
    v_cuisines,
    v_categories,
    v_budget,
    v_exclusions,
    now()
  )
  on conflict (student_id) do update set
    dietary_preference = excluded.dietary_preference,
    spice_preference = excluded.spice_preference,
    preferred_cuisines = excluded.preferred_cuisines,
    preferred_categories = excluded.preferred_categories,
    max_budget_inr = excluded.max_budget_inr,
    excluded_ingredients = excluded.excluded_ingredients,
    updated_at = now();

  return public.get_student_food_preferences(p_student_id);
end;
$$;

create or replace function public.reset_student_food_preferences(p_student_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_student_id is null then
    raise exception 'Student ID is required';
  end if;

  delete from public.student_food_preferences
  where student_id = p_student_id;

  return public.get_student_food_preferences(p_student_id);
end;
$$;

-- 5. Recommendation Feedback RPC (prevents duplicates via unique(student_id, menu_item_id))
create or replace function public.record_recommendation_feedback(
  p_student_id uuid,
  p_menu_item_id uuid,
  p_feedback_type text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_type text := lower(trim(coalesce(p_feedback_type, '')));
  v_item_exists boolean;
begin
  if p_student_id is null or p_menu_item_id is null then
    raise exception 'Student ID and Menu Item ID are required';
  end if;

  select exists(select 1 from public.menu_items where id = p_menu_item_id)
  into v_item_exists;

  if not v_item_exists then
    raise exception 'Menu item not found';
  end if;

  if v_type = 'clear' then
    delete from public.recommendation_feedback
    where student_id = p_student_id
      and menu_item_id = p_menu_item_id;

    return jsonb_build_object(
      'menu_item_id', p_menu_item_id,
      'feedback_type', null,
      'status', 'cleared'
    );
  end if;

  if v_type not in ('like', 'dislike', 'not_interested', 'hide') then
    raise exception 'Invalid feedback_type: %', v_type;
  end if;

  insert into public.recommendation_feedback (
    student_id,
    menu_item_id,
    feedback_type,
    created_at,
    updated_at
  )
  values (
    p_student_id,
    p_menu_item_id,
    v_type,
    now(),
    now()
  )
  on conflict (student_id, menu_item_id) do update set
    feedback_type = excluded.feedback_type,
    updated_at = now();

  return jsonb_build_object(
    'menu_item_id', p_menu_item_id,
    'feedback_type', v_type,
    'status', 'saved'
  );
end;
$$;

-- 6. Main Deterministic Personalized Recommendation Engine RPC
create or replace function public.get_student_recommendations(
  p_student_id uuid,
  p_budget_override numeric default null,
  p_dietary_override text default null,
  p_spice_override text default null,
  p_limit integer default 12
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prefs public.student_food_preferences%rowtype;
  v_prefs_configured boolean := false;
  v_diet text := 'any';
  v_spice text := 'any';
  v_budget numeric := null;
  v_cuisines text[] := '{}';
  v_categories text[] := '{}';
  v_exclusions text[] := '{}';
  v_history_order_count integer := 0;
  v_limit integer := greatest(4, least(coalesce(p_limit, 12), 24));
  v_is_personalized boolean := false;
  v_recommended_for_you jsonb := '[]'::jsonb;
  v_based_on_previous jsonb := '[]'::jsonb;
  v_within_budget jsonb := '[]'::jsonb;
  v_similar_meals jsonb := '[]'::jsonb;
  v_trending jsonb := '[]'::jsonb;
  v_new_restaurants jsonb := '[]'::jsonb;
  v_subscription_plans jsonb := '[]'::jsonb;
  v_hidden_count integer := 0;
begin
  if p_student_id is null then
    raise exception 'Student ID is required';
  end if;

  select * into v_prefs
  from public.student_food_preferences
  where student_id = p_student_id;

  if found then
    v_prefs_configured := true;
    v_diet := v_prefs.dietary_preference;
    v_spice := v_prefs.spice_preference;
    v_budget := v_prefs.max_budget_inr;
    v_cuisines := coalesce(v_prefs.preferred_cuisines, '{}');
    v_categories := coalesce(v_prefs.preferred_categories, '{}');
    v_exclusions := coalesce(v_prefs.excluded_ingredients, '{}');
  end if;

  if p_dietary_override is not null and lower(trim(p_dietary_override)) in ('any', 'vegetarian', 'non_vegetarian', 'jain') then
    v_diet := lower(trim(p_dietary_override));
  end if;

  if p_spice_override is not null and lower(trim(p_spice_override)) in ('any', 'spicy', 'mild') then
    v_spice := lower(trim(p_spice_override));
  end if;

  if p_budget_override is not null and p_budget_override > 0 then
    v_budget := round(p_budget_override, 2);
  end if;

  -- Bounded student order count (non-cancelled)
  select count(*) into v_history_order_count
  from (
    select o.id
    from public.orders o
    where o.student_id = p_student_id
      and o.order_status <> 'cancelled'
    order by o.created_at desc
    limit 50
  ) recent_orders;

  v_is_personalized := (v_history_order_count > 0 or v_prefs_configured);

  select count(*) into v_hidden_count
  from public.recommendation_feedback rf
  where rf.student_id = p_student_id
    and rf.feedback_type in ('hide', 'not_interested');

  -- Compute deterministic candidate scores in one CTE pipeline
  with student_recent_orders as (
    select o.id, o.restaurant_id
    from public.orders o
    where o.student_id = p_student_id
      and o.order_status <> 'cancelled'
    order by o.created_at desc
    limit 50
  ),
  student_item_history as (
    select
      oi.menu_item_id,
      sum(oi.quantity)::integer as times_ordered
    from student_recent_orders sro
    join public.order_items oi on oi.order_id = sro.id
    group by oi.menu_item_id
  ),
  student_rest_history as (
    select
      sro.restaurant_id,
      count(*)::integer as rest_orders
    from student_recent_orders sro
    group by sro.restaurant_id
  ),
  student_cat_cuisine_history as (
    select
      lower(m.category) as category_lc,
      lower(coalesce(r.cuisine, '')) as cuisine_lc,
      count(*)::integer as cat_orders
    from student_recent_orders sro
    join public.order_items oi on oi.order_id = sro.id
    join public.menu_items m on m.id = oi.menu_item_id
    join public.restaurants r on r.id = m.restaurant_id
    group by lower(m.category), lower(coalesce(r.cuisine, ''))
  ),
  campus_popularity as (
    select
      oi.menu_item_id,
      sum(oi.quantity)::integer as total_ordered
    from public.orders o
    join public.order_items oi on oi.order_id = o.id
    where o.order_status <> 'cancelled'
      and o.created_at >= now() - interval '30 days'
    group by oi.menu_item_id
  ),
  max_pop as (
    select greatest(coalesce(max(total_ordered), 1), 1)::numeric as max_orders
    from campus_popularity
  ),
  student_feedback as (
    select
      rf.menu_item_id,
      rf.feedback_type
    from public.recommendation_feedback rf
    where rf.student_id = p_student_id
  ),
  liked_categories as (
    select distinct lower(m.category) as category_lc
    from student_feedback sf
    join public.menu_items m on m.id = sf.menu_item_id
    where sf.feedback_type = 'like'
  ),
  eligible_items as (
    select
      m.id,
      m.restaurant_id,
      r.name as restaurant_name,
      coalesce(r.cuisine, 'Indian') as restaurant_cuisine,
      m.name,
      m.description,
      m.price,
      m.category,
      m.image_url,
      public.classify_menu_item_diet(m.name, m.description, m.category) as diet_label,
      public.is_menu_item_jain_friendly(m.name, m.description, m.category) as is_jain_friendly,
      public.classify_menu_item_spice(m.name, m.description, m.category) as spice_label,
      coalesce(sih.times_ordered, 0) as student_order_count,
      coalesce(srh.rest_orders, 0) as student_rest_orders,
      coalesce((
        select max(scch.cat_orders)
        from student_cat_cuisine_history scch
        where scch.category_lc = lower(m.category)
          or (scch.cuisine_lc <> '' and scch.cuisine_lc = lower(coalesce(r.cuisine, '')))
      ), 0) as similar_history_count,
      coalesce(cp.total_ordered, 0) as campus_order_count,
      sf.feedback_type as student_feedback_type,
      exists(select 1 from liked_categories lc where lc.category_lc = lower(m.category)) as matches_liked_category,
      -- Preference match signals
      (
        v_diet = 'any'
        or (v_diet = 'vegetarian' and public.classify_menu_item_diet(m.name, m.description, m.category) = 'vegetarian')
        or (v_diet = 'non_vegetarian' and public.classify_menu_item_diet(m.name, m.description, m.category) = 'non_vegetarian')
        or (v_diet = 'jain' and public.is_menu_item_jain_friendly(m.name, m.description, m.category))
      ) as diet_matches,
      (
        v_spice = 'any'
        or public.classify_menu_item_spice(m.name, m.description, m.category) = v_spice
      ) as spice_matches,
      (
        cardinality(v_cuisines) > 0
        and exists (
          select 1 from unnest(v_cuisines) c
          where lower(c) = lower(coalesce(r.cuisine, ''))
        )
      ) as cuisine_matches,
      (
        cardinality(v_categories) > 0
        and exists (
          select 1 from unnest(v_categories) cat
          where lower(cat) = lower(m.category)
        )
      ) as category_matches,
      (v_budget is not null and m.price <= v_budget) as within_budget
    from public.menu_items m
    join public.restaurants r on r.id = m.restaurant_id
    left join student_item_history sih on sih.menu_item_id = m.id
    left join student_rest_history srh on srh.restaurant_id = r.id
    left join campus_popularity cp on cp.menu_item_id = m.id
    left join student_feedback sf on sf.menu_item_id = m.id
    where r.is_active = true
      and coalesce(r.approval_status, 'approved') = 'approved'
      and m.is_available = true
      and coalesce(m.is_archived, false) = false
      and coalesce(sf.feedback_type, '') not in ('hide', 'not_interested')
      and (p_budget_override is null or m.price <= round(p_budget_override, 2))
      -- Strict dietary exclusion for vegetarian / jain
      and (
        v_diet not in ('vegetarian', 'jain')
        or (v_diet = 'vegetarian' and public.classify_menu_item_diet(m.name, m.description, m.category) = 'vegetarian')
        or (v_diet = 'jain' and public.is_menu_item_jain_friendly(m.name, m.description, m.category))
      )
      -- User-provided ingredient exclusions (never inferred)
      and not exists (
        select 1 from unnest(v_exclusions) ex
        where length(trim(ex)) > 0
          and lower(m.name || ' ' || coalesce(m.description, '') || ' ' || m.category) like '%' || lower(trim(ex)) || '%'
      )
  ),
  scored_items as (
    select
      ei.*,
      -- W_PREF = 25 max
      round(
        (case when v_diet <> 'any' and ei.diet_matches then 10 else 0 end)
        + (case when v_spice <> 'any' and ei.spice_matches then 5 else 0 end)
        + (case when ei.cuisine_matches then 5 else 0 end)
        + (case when ei.category_matches then 5 else 0 end),
        2
      ) as pref_score,
      -- W_HISTORY = 30 max
      least(
        30,
        (case when ei.student_order_count > 0 then 18 else 0 end)
        + (case when ei.student_rest_orders > 0 then 12 else 0 end)
        + (case when ei.similar_history_count > 0 then 10 else 0 end)
      )::numeric as history_score,
      -- W_BUDGET = 20 max
      (case when ei.within_budget then 20 else 0 end)::numeric as budget_score,
      -- W_POPULARITY = 15 max
      round(
        (ei.campus_order_count::numeric / (select max_orders from max_pop)) * 15,
        2
      ) as popularity_score,
      -- W_FEEDBACK = +10 / -25
      (case
        when ei.student_feedback_type = 'like' then 10
        when ei.student_feedback_type = 'dislike' then -25
        when ei.matches_liked_category then 4
        else 0
      end)::numeric as feedback_score
    from eligible_items ei
  ),
  final_scored as (
    select
      si.*,
      round(si.pref_score + si.history_score + si.budget_score + si.popularity_score + si.feedback_score, 2) as total_score,
      case
        when si.student_order_count > 0 then 'Based on your previous orders'
        when si.student_rest_orders > 0 or si.similar_history_count > 0 then 'Similar to meals you previously ordered'
        when v_diet <> 'any' and si.diet_matches then
          case v_diet
            when 'vegetarian' then 'Matches your selected vegetarian preference'
            when 'jain' then 'Matches your selected Jain preference'
            when 'non_vegetarian' then 'Matches your selected non-vegetarian preference'
            else 'Matches your dietary preference'
          end
        when si.cuisine_matches or si.category_matches then 'Matches your preferred cuisine & meal category'
        when si.within_budget and v_budget is not null then 'Within your selected ₹' || round(v_budget, 0)::text || ' budget'
        when si.campus_order_count > 0 then 'Popular among students'
        else 'Available from an active campus kitchen'
      end as reason
    from scored_items si
  )
  select
    -- A. Recommended For You
    coalesce((
      select jsonb_agg(to_jsonb(x))
      from (
        select
          fs.id, fs.restaurant_id, fs.restaurant_name, fs.restaurant_cuisine,
          fs.name, fs.description, fs.price, fs.category, fs.image_url,
          fs.diet_label, fs.spice_label, fs.total_score,
          fs.pref_score, fs.history_score, fs.budget_score, fs.popularity_score, fs.feedback_score,
          fs.reason, fs.student_feedback_type, fs.campus_order_count,
          v_is_personalized as is_personalized
        from final_scored fs
        order by fs.total_score desc, fs.campus_order_count desc, fs.price asc, fs.name asc
        limit v_limit
      ) x
    ), '[]'::jsonb),

    -- B. Based on Your Previous Orders
    coalesce((
      select jsonb_agg(to_jsonb(x))
      from (
        select
          fs.id, fs.restaurant_id, fs.restaurant_name, fs.restaurant_cuisine,
          fs.name, fs.description, fs.price, fs.category, fs.image_url,
          fs.diet_label, fs.spice_label, fs.total_score,
          fs.reason, fs.student_feedback_type, fs.student_order_count,
          true as is_personalized
        from final_scored fs
        where fs.student_order_count > 0 or fs.student_rest_orders > 0
        order by fs.student_order_count desc, fs.total_score desc, fs.name asc
        limit 8
      ) x
    ), '[]'::jsonb),

    -- C. Within Your Budget (strictly <= effective budget, defaults to 150 INR preview if unset)
    coalesce((
      select jsonb_agg(to_jsonb(x))
      from (
        select
          fs.id, fs.restaurant_id, fs.restaurant_name, fs.restaurant_cuisine,
          fs.name, fs.description, fs.price, fs.category, fs.image_url,
          fs.diet_label, fs.spice_label, fs.total_score,
          case
            when v_budget is not null then 'Within your selected ₹' || round(v_budget, 0)::text || ' budget'
            else 'Affordable meal under ₹150'
          end as reason,
          fs.student_feedback_type,
          (v_budget is not null) as is_personalized
        from final_scored fs
        where fs.price <= coalesce(v_budget, 150)
        order by fs.total_score desc, fs.price asc, fs.name asc
        limit 8
      ) x
    ), '[]'::jsonb),

    -- D. Similar Meals You May Like
    coalesce((
      select jsonb_agg(to_jsonb(x))
      from (
        select
          fs.id, fs.restaurant_id, fs.restaurant_name, fs.restaurant_cuisine,
          fs.name, fs.description, fs.price, fs.category, fs.image_url,
          fs.diet_label, fs.spice_label, fs.total_score,
          case
            when fs.similar_history_count > 0 then 'Similar to meals you previously ordered'
            when fs.matches_liked_category then 'Similar to meals you liked'
            when fs.cuisine_matches or fs.category_matches then 'Matches your preferred cuisine & meal category'
            else 'Popular among students'
          end as reason,
          fs.student_feedback_type,
          (fs.similar_history_count > 0 or fs.matches_liked_category or fs.cuisine_matches or fs.category_matches) as is_personalized
        from final_scored fs
        where (
          (v_history_order_count > 0 and fs.student_order_count = 0 and (fs.similar_history_count > 0 or fs.matches_liked_category))
          or (v_history_order_count = 0 and (fs.matches_liked_category or fs.cuisine_matches or fs.category_matches or fs.campus_order_count > 0))
        )
        order by fs.total_score desc, fs.campus_order_count desc, fs.name asc
        limit 8
      ) x
    ), '[]'::jsonb),

    -- E. Trending on Campus (generic campus-wide popularity)
    coalesce((
      select jsonb_agg(to_jsonb(x))
      from (
        select
          fs.id, fs.restaurant_id, fs.restaurant_name, fs.restaurant_cuisine,
          fs.name, fs.description, fs.price, fs.category, fs.image_url,
          fs.diet_label, fs.spice_label, fs.total_score,
          case
            when fs.campus_order_count > 0 then 'Popular among students (' || fs.campus_order_count || ' recent orders)'
            else 'Available from an active campus kitchen'
          end as reason,
          fs.student_feedback_type,
          fs.campus_order_count,
          false as is_personalized
        from final_scored fs
        order by fs.campus_order_count desc, fs.total_score desc, fs.price asc
        limit 8
      ) x
    ), '[]'::jsonb)
  into
    v_recommended_for_you,
    v_based_on_previous,
    v_within_budget,
    v_similar_meals,
    v_trending;

  -- F. New Restaurants to Explore (active & approved, prioritizing unvisited restaurants)
  select coalesce(jsonb_agg(to_jsonb(nr)), '[]'::jsonb)
  into v_new_restaurants
  from (
    select
      r.id,
      r.name,
      r.description,
      coalesce(r.cuisine, 'Indian') as cuisine,
      r.address,
      r.image_url,
      r.created_at,
      exists(
        select 1 from public.orders o
        where o.student_id = p_student_id
          and o.restaurant_id = r.id
          and o.order_status <> 'cancelled'
      ) as previously_ordered,
      (
        select count(*)::integer from public.menu_items m
        where m.restaurant_id = r.id
          and m.is_available = true
          and coalesce(m.is_archived, false) = false
      ) as available_item_count
    from public.restaurants r
    where r.is_active = true
      and coalesce(r.approval_status, 'approved') = 'approved'
      and exists (
        select 1 from public.menu_items m
        where m.restaurant_id = r.id
          and m.is_available = true
          and coalesce(m.is_archived, false) = false
      )
    order by
      exists(
        select 1 from public.orders o
        where o.student_id = p_student_id
          and o.restaurant_id = r.id
          and o.order_status <> 'cancelled'
      ) asc,
      r.created_at desc,
      r.name asc
    limit 6
  ) nr;

  -- G. Recommended Subscription Plans (active plans from active & approved restaurants)
  select coalesce(jsonb_agg(to_jsonb(sp)), '[]'::jsonb)
  into v_subscription_plans
  from (
    select
      p.id,
      p.restaurant_id,
      r.name as restaurant_name,
      coalesce(r.cuisine, 'Indian') as restaurant_cuisine,
      r.image_url as restaurant_image,
      p.name,
      p.description,
      p.meal_type,
      p.duration_days,
      p.meals_per_week,
      p.meals_included,
      p.price,
      p.supported_options,
      round(p.price / greatest(p.meals_included, 1), 2) as per_meal_price,
      case
        when v_budget is not null and round(p.price / greatest(p.meals_included, 1), 2) <= v_budget
          then 'Per-meal cost fits your ₹' || round(v_budget, 0)::text || ' budget'
        when cardinality(v_cuisines) > 0 and exists (
          select 1 from unnest(v_cuisines) c where lower(c) = lower(coalesce(r.cuisine, ''))
        )
          then 'Matches your preferred cuisine'
        else 'Active campus dabba subscription plan'
      end as reason
    from public.subscription_plans p
    join public.restaurants r on r.id = p.restaurant_id
    where p.is_active = true
      and r.is_active = true
      and coalesce(r.approval_status, 'approved') = 'approved'
    order by
      (case when v_budget is not null and round(p.price / greatest(p.meals_included, 1), 2) <= v_budget then 0 else 1 end) asc,
      round(p.price / greatest(p.meals_included, 1), 2) asc,
      p.name asc
    limit 4
  ) sp;

  return jsonb_build_object(
    'meta', jsonb_build_object(
      'is_personalized', v_is_personalized,
      'history_order_count', v_history_order_count,
      'prefs_configured', v_prefs_configured,
      'effective_dietary', v_diet,
      'effective_spice', v_spice,
      'effective_budget', v_budget,
      'hidden_count', v_hidden_count,
      'has_ratings_data', false,
      'scoring_formula', jsonb_build_object(
        'preference_match_max', 25,
        'order_history_max', 30,
        'budget_match_max', 20,
        'campus_popularity_max', 15,
        'feedback_adjustment', 'like:+10, dislike:-25, hide/not_interested:excluded',
        'method', 'deterministic_weighted_scoring'
      )
    ),
    'preferences', public.get_student_food_preferences(p_student_id),
    'sections', jsonb_build_object(
      'recommendedForYou', v_recommended_for_you,
      'basedOnPreviousOrders', v_based_on_previous,
      'withinYourBudget', v_within_budget,
      'similarMealsYouMayLike', v_similar_meals,
      'trendingOnCampus', v_trending,
      'newRestaurantsToExplore', v_new_restaurants,
      'recommendedSubscriptionPlans', v_subscription_plans
    )
  );
end;
$$;

-- Grants for authenticated & demo anon server calls (student_id is always enforced by Next.js server session)
grant select, insert, update, delete on public.student_food_preferences to authenticated;
grant select, insert, update, delete on public.recommendation_feedback to authenticated;
grant execute on function public.classify_menu_item_diet(text, text, text) to anon, authenticated;
grant execute on function public.is_menu_item_jain_friendly(text, text, text) to anon, authenticated;
grant execute on function public.classify_menu_item_spice(text, text, text) to anon, authenticated;
grant execute on function public.get_student_food_preferences(uuid) to anon, authenticated;
grant execute on function public.upsert_student_food_preferences(uuid, text, text, text[], text[], numeric, text[]) to anon, authenticated;
grant execute on function public.reset_student_food_preferences(uuid) to anon, authenticated;
grant execute on function public.record_recommendation_feedback(uuid, uuid, text) to anon, authenticated;
grant execute on function public.get_student_recommendations(uuid, numeric, text, text, integer) to anon, authenticated;

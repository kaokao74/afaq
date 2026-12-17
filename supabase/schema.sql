-- ============================================================
-- أُفُق — سكيما قاعدة البيانات (Supabase / Postgres)
-- شغّل الملف ده كله مرة واحدة من SQL Editor في Supabase
-- الملف آمن للتشغيل أكتر من مرة (idempotent)
-- ============================================================

create extension if not exists pg_trgm;

-- ------------------------------------------------------------
-- 1) تطبيع النص العربي
-- بنوحّد الألف والياء والتاء المربوطة ونشيل التشكيل،
-- عشان البحث يلاقي «الكسور» لو كتبت «الكُسور» أو «إجابة/اجابة»
-- ------------------------------------------------------------
create or replace function public.afaq_norm(t text)
returns text
language sql
immutable
as $$
  select regexp_replace(
    regexp_replace(
      regexp_replace(
        translate(
          -- ١) التشكيل والتطويل وأشكال الألف والياء والتاء المربوطة
          translate(lower(coalesce(t, '')), 'أإآٱىةـًٌٍَُِّْ', 'اااايه'),
          -- ٢) الأرقام العربية-الهندية والفارسية إلى أرقام عادية
          '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹',
          '01234567890123456789'
        ),
        -- ٣) شيل الفواصل الألفية جوه الأرقام (630,257 ← 630257)
        '([0-9]),([0-9])', '\1\2', 'g'
      ),
      '([0-9]),([0-9])', '\1\2', 'g'
    ),
    -- ٤) أي رمز تاني يبقى مسافة، والمسافات تتوحّد
    '[^[:alnum:]]+', ' ', 'g'
  )
$$;

-- بنشيل «ال» التعريف من أول الكلمة، عشان «كسور» تلاقي «الكسور»
-- من غير ما نستخدم stemmer (مفيش stemmer عربي مدمج في Postgres)
create or replace function public.afaq_strip(t text)
returns text
language sql
immutable
as $$
  select regexp_replace(public.afaq_norm(t), '\mال', '', 'g')
$$;

-- بعض ملفات PDF بتطلع بعض الكلمات بحروف مقلوبة ومش بنقدر نتأكد منها كلها.
-- الدالة دي بتعمل نسخة كل كلمة فيها معكوسة، فبنفهرس الاتنين مع بعض:
-- البحث عن «مجموع» بيلاقي الصفحة حتى لو الكلمة اتخزنت «عومجم»
create or replace function public.afaq_mirror(t text)
returns text
language sql
immutable
as $$
  select coalesce(string_agg(reverse(w), ' '), '')
  from unnest(string_to_array(coalesce(t, ''), ' ')) as w
$$;

-- ------------------------------------------------------------
-- 2) البروفايلات والأدوار
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'teacher' check (role in ('teacher', 'admin')),
  school text,
  created_at timestamptz not null default now()
);

-- بيعمل بروفايل تلقائيًا أول ما حد يسجّل
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    'teacher'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- هل المستخدم الحالي أدمن؟
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- منع أي معلم من ترقية نفسه لأدمن.
-- الترقية مسموحة من SQL Editor (مفيش مستخدم مسجّل) أو من service_role،
-- وممنوعة على مستخدم مسجّل مش أدمن.
create or replace function public.protect_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text;
begin
  if new.role is not distinct from old.role then
    return new;
  end if;

  -- دور الطلب الحالي من الـJWT (لو موجود)
  begin
    v_jwt_role := nullif(current_setting('request.jwt.claims', true), '')::json->>'role';
  exception when others then
    v_jwt_role := null;
  end;

  -- مفيش مستخدم (SQL Editor) أو الطلب بـservice_role = مسموح
  if auth.uid() is null or v_jwt_role = 'service_role' then
    return new;
  end if;

  -- مستخدم مسجّل: الأدمن بس يغيّر الدور
  if not public.is_admin() then
    new.role := old.role;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role
before update on public.profiles
for each row execute function public.protect_role();

-- ------------------------------------------------------------
-- 3) المناهج
-- ------------------------------------------------------------
create table if not exists public.curricula (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  grade text not null,
  title text not null,
  file_path text,
  file_name text,
  file_type text,
  status text not null default 'indexing'
    check (status in ('indexing', 'indexed', 'failed', 'no_text')),
  page_count int not null default 0,
  note text,
  error_message text,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- كل صفحة من المنهج صف لوحده، ورقم الصفحة محفوظ معاها
create table if not exists public.curriculum_pages (
  id bigserial primary key,
  curriculum_id uuid not null references public.curricula(id) on delete cascade,
  page_number int not null,
  content text not null,
  content_norm text generated always as (public.afaq_strip(content)) stored,
  search tsvector generated always as (
    to_tsvector('simple', public.afaq_strip(content) || ' ' || public.afaq_mirror(public.afaq_strip(content)))
  ) stored
);

create index if not exists curriculum_pages_search_idx
  on public.curriculum_pages using gin (search);
create index if not exists curriculum_pages_curriculum_idx
  on public.curriculum_pages (curriculum_id, page_number);

-- فريد عشان الـOCR يقدر يستبدل نص صفحة موجودة بدل ما يكررها
create unique index if not exists curriculum_pages_unique_idx
  on public.curriculum_pages (curriculum_id, page_number);

-- ------------------------------------------------------------
-- 4) المخرجات والمحادثات
-- ------------------------------------------------------------
create table if not exists public.generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('lesson', 'exam', 'game', 'worksheet', 'simplify', 'doc')),
  title text not null,
  subject text,
  grade text,
  curriculum_id uuid references public.curricula(id) on delete set null,
  inputs jsonb not null default '{}'::jsonb,
  output jsonb not null default '{}'::jsonb,
  html text,
  sources jsonb not null default '[]'::jsonb,
  model text,
  created_at timestamptz not null default now()
);

-- لو المزوّد فشل واترجّع مخرج تجريبي، سبب الفشل بيتخزن هنا ويظهر للمستخدم
alter table public.generations add column if not exists warning text;

-- v110: بنك الأسئلة وتدرّج النص بقوا بيتحفظوا في «أعمالي» زي باقي الأدوات.
-- لو السطر ده ماتشغّلش، التوليد شغال عادي بس النتيجتين دول مش هيظهروا في «أعمالي».
alter table public.generations drop constraint if exists generations_kind_check;
alter table public.generations add constraint generations_kind_check
  check (kind in ('lesson', 'exam', 'game', 'worksheet', 'simplify', 'doc', 'bank', 'levels'));

create index if not exists generations_user_idx on public.generations (user_id, created_at desc);

create table if not exists public.chat_messages (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  curriculum_id uuid references public.curricula(id) on delete set null,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  sources jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_user_idx on public.chat_messages (user_id, created_at);

-- المحادثات: كل شات ليه هوية، والرسايل بتتعلق بيه
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  curriculum_id uuid references public.curricula(id) on delete set null,
  title text not null default 'محادثة جديدة',
  page_from int,
  page_to int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists conversations_user_idx
  on public.conversations (user_id, updated_at desc);

alter table public.chat_messages
  add column if not exists conversation_id uuid references public.conversations(id) on delete cascade;

create index if not exists chat_messages_conversation_idx
  on public.chat_messages (conversation_id, created_at);

-- ------------------------------------------------------------
-- 5) دالة البحث في المنهج
-- بحث FTS، ولو مالقاش نتيجة بيدوّر بحث جزئي على أهم كلمة
-- ------------------------------------------------------------
drop function if exists public.search_curriculum(uuid, text, int);

create or replace function public.search_curriculum(
  p_curriculum_id uuid,
  p_query text,
  p_limit int default 6,
  p_page_from int default null,
  p_page_to int default null
)
returns table (page_number int, content text, rank real)
language plpgsql
stable
as $$
declare
  v_norm text;
  v_tsq tsquery;
  v_limit int;
  v_key text;
  v_or text;
  v_phrase text;
begin
  v_limit := greatest(1, least(coalesce(p_limit, 6), 20));
  v_norm := public.afaq_strip(p_query);

  -- كلمات وقف (مكتوبة بالشكل المطبّع: ة ← ه، ى ← ي)
  select string_agg(tok, ' | '), string_agg(tok, ' <-> ')
    into v_or, v_phrase
  from (
    select distinct tok
    from regexp_split_to_table(v_norm, ' ') as tok
    where length(tok) >= 3
      and tok not in ('ازاي','ايه','ليه','امتي','فين','مين','كام','هو','هي','ده','دي','دول',
                      'علي','عن','من','في','الي','او','ان','اللي','بس','كده','يعني','مع','عشان',
                      'لما','بعد','قبل','كل','حاجه','حاجات','ازاى','اكون','اعمل','مش','ايه؟','فيه')
  ) s;

  if v_or is not null then
    begin
      v_tsq := to_tsquery('simple', v_phrase || ' | ' || v_or);
    exception when others then
      v_tsq := to_tsquery('simple', v_or);
    end;

    return query
      select cp.page_number, cp.content,
             (ts_rank_cd(cp.search, v_tsq)
              + case when cp.content_norm like '%' || v_norm || '%' then 0.5 else 0 end
              -- صفحات التمارين (اللي فيها نقاط «.....») تيجي بعد النص الدراسي
              - least((select count(*) from regexp_matches(cp.content, '\.{3,}', 'g')), 3) * 0.15)::real
      from public.curriculum_pages cp
      where cp.curriculum_id = p_curriculum_id
        and (p_page_from is null or cp.page_number >= p_page_from)
        and (p_page_to is null or cp.page_number <= p_page_to)
        and cp.search @@ v_tsq
      order by 3 desc, 1 asc
      limit v_limit;
    if found then
      return;
    end if;
  end if;

  -- بحث جزئي: أطول كلمة في السؤال (بيغطي الفروق في السوابق واللواحق)
  select tok into v_key
  from regexp_split_to_table(v_norm, ' ') as tok
  where length(tok) >= 3
  order by length(tok) desc
  limit 1;

  if v_key is null then
    return;
  end if;

  return query
    select cp.page_number, cp.content, 0::real
    from public.curriculum_pages cp
    where cp.curriculum_id = p_curriculum_id
      and (p_page_from is null or cp.page_number >= p_page_from)
      and (p_page_to is null or cp.page_number <= p_page_to)
      and cp.content_norm like '%' || v_key || '%'
    order by cp.page_number asc
    limit v_limit;
end;
$$;

-- ------------------------------------------------------------
-- 6) RLS — كل جدول مقفول، والصلاحيات صريحة
-- ------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.curricula enable row level security;
alter table public.curriculum_pages enable row level security;
alter table public.generations enable row level security;
alter table public.chat_messages enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles
  for insert with check (id = auth.uid());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists curricula_select on public.curricula;
create policy curricula_select on public.curricula
  for select to authenticated using (true);

-- أي مستخدم مسجّل يقدر يضيف منهج، ويعدّل/يمسح اللي هو رفعه بس.
-- الأدمن على الكل.
drop policy if exists curricula_write on public.curricula;
drop policy if exists curricula_insert on public.curricula;
create policy curricula_insert on public.curricula
  for insert to authenticated
  with check (uploaded_by = auth.uid() or public.is_admin());

drop policy if exists curricula_update on public.curricula;
create policy curricula_update on public.curricula
  for update to authenticated
  using (uploaded_by = auth.uid() or public.is_admin())
  with check (uploaded_by = auth.uid() or public.is_admin());

drop policy if exists curricula_delete on public.curricula;
create policy curricula_delete on public.curricula
  for delete to authenticated
  using (uploaded_by = auth.uid() or public.is_admin());

drop policy if exists pages_select on public.curriculum_pages;
create policy pages_select on public.curriculum_pages
  for select to authenticated using (true);

-- الصفحات بتتكتب من السيرفر بجلسة المستخدم، فالسياسة لازم تسمح لصاحب المنهج
drop policy if exists pages_write on public.curriculum_pages;
drop policy if exists pages_insert on public.curriculum_pages;
create policy pages_insert on public.curriculum_pages
  for insert to authenticated
  with check (exists (
    select 1 from public.curricula c
    where c.id = curriculum_id and (c.uploaded_by = auth.uid() or public.is_admin())
  ));

drop policy if exists pages_update on public.curriculum_pages;
create policy pages_update on public.curriculum_pages
  for update to authenticated
  using (exists (
    select 1 from public.curricula c
    where c.id = curriculum_id and (c.uploaded_by = auth.uid() or public.is_admin())
  ))
  with check (exists (
    select 1 from public.curricula c
    where c.id = curriculum_id and (c.uploaded_by = auth.uid() or public.is_admin())
  ));

drop policy if exists pages_delete on public.curriculum_pages;
create policy pages_delete on public.curriculum_pages
  for delete to authenticated
  using (exists (
    select 1 from public.curricula c
    where c.id = curriculum_id and (c.uploaded_by = auth.uid() or public.is_admin())
  ));

drop policy if exists generations_own on public.generations;
create policy generations_own on public.generations
  for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

-- ترحيل: أي رسايل قديمة اتسجلت قبل ما المحادثات تتوجد، بنجمعها في محادثة لكل مستخدم
-- عشان تاريخ الشات ما يضيعش
do $$
declare
  r record;
  v_conv uuid;
begin
  for r in
    select user_id, min(created_at) as first_at
    from public.chat_messages
    where conversation_id is null
    group by user_id
  loop
    insert into public.conversations (user_id, title, created_at)
    values (r.user_id, 'محادثة سابقة', r.first_at)
    returning id into v_conv;

    update public.chat_messages
    set conversation_id = v_conv
    where user_id = r.user_id and conversation_id is null;
  end loop;
end $$;

alter table public.conversations enable row level security;

drop policy if exists conversations_own on public.conversations;
create policy conversations_own on public.conversations
  for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

drop policy if exists chat_own on public.chat_messages;
create policy chat_own on public.chat_messages
  for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

-- ------------------------------------------------------------
-- 6.5) فيديوهات الدروس
-- المدرس بيحط لينك YouTube أو لينك MP4 مباشر، مش بنستضيف فيديو عندنا
-- ------------------------------------------------------------
create table if not exists public.lesson_videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  lesson text,
  subject text,
  grade text,
  curriculum_id uuid references public.curricula(id) on delete set null,
  provider text not null default 'youtube' check (provider in ('youtube', 'file', 'generated')),
  video_key text not null,
  created_at timestamptz not null default now()
);

create index if not exists lesson_videos_user_idx on public.lesson_videos (user_id, created_at desc);

alter table public.lesson_videos enable row level security;

drop policy if exists lesson_videos_read on public.lesson_videos;
create policy lesson_videos_read on public.lesson_videos
  for select to authenticated using (true);

drop policy if exists lesson_videos_insert on public.lesson_videos;
create policy lesson_videos_insert on public.lesson_videos
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists lesson_videos_update on public.lesson_videos;
create policy lesson_videos_update on public.lesson_videos
  for update to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

drop policy if exists lesson_videos_delete on public.lesson_videos;
create policy lesson_videos_delete on public.lesson_videos
  for delete to authenticated using (user_id = auth.uid() or public.is_admin());

-- ------------------------------------------------------------
-- 6.6) حد الاستخدام اليومي (عشان الحصة المجانية بتخلص بسرعة)
-- العدّاد في الداتابيز، والحدود من الـenv
-- ------------------------------------------------------------
create table if not exists public.rate_limits (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null default (now() at time zone 'utc')::date,
  kind text not null,
  count int not null default 0,
  primary key (user_id, day, kind)
);

alter table public.rate_limits enable row level security;

drop policy if exists rate_limits_read on public.rate_limits;
create policy rate_limits_read on public.rate_limits
  for select to authenticated using (user_id = auth.uid());

-- عدّاد عام للتطبيق كله (الحصة المجانية بتتقسم على كل المستخدمين)
create table if not exists public.rate_limits_global (
  day date not null default (now() at time zone 'utc')::date,
  kind text not null,
  count int not null default 0,
  primary key (day, kind)
);

alter table public.rate_limits_global enable row level security;

-- الدالة بترفع العدّادين مع بعض في نفس المعاملة، وبترجّع:
--   'ok'     = مسموح
--   'user'   = خلص حد المستخدم النهاردة
--   'global' = خلصت حصة التطبيق كلها النهاردة
--   'noauth' = مفيش مستخدم
-- القفل بـfor update على صف العدّاد العام بيمنع أي تجاوز حتى لو الطلبات جت في نفس اللحظة.
drop function if exists public.bump_rate_limit(text, int);
drop function if exists public.bump_rate_limit(text, int, int);

create or replace function public.bump_rate_limit(p_kind text, p_user_limit int, p_global_limit int)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
  v_user int;
  v_global int;
begin
  if auth.uid() is null then
    return 'noauth';
  end if;

  -- نضمن وجود الصفين قبل ما نقفلهم
  insert into public.rate_limits (user_id, day, kind, count)
  values (auth.uid(), v_day, p_kind, 0)
  on conflict (user_id, day, kind) do nothing;

  insert into public.rate_limits_global (day, kind, count)
  values (v_day, p_kind, 0)
  on conflict (day, kind) do nothing;

  -- ترتيب القفل ثابت (العام الأول) عشان مفيش deadlock
  select count into v_global
  from public.rate_limits_global
  where day = v_day and kind = p_kind
  for update;

  select count into v_user
  from public.rate_limits
  where user_id = auth.uid() and day = v_day and kind = p_kind
  for update;

  if p_global_limit > 0 and v_global >= p_global_limit then
    return 'global';
  end if;

  if p_user_limit > 0 and v_user >= p_user_limit then
    return 'user';
  end if;

  update public.rate_limits_global set count = count + 1 where day = v_day and kind = p_kind;
  update public.rate_limits set count = count + 1 where user_id = auth.uid() and day = v_day and kind = p_kind;

  return 'ok';
end;
$$;

-- ------------------------------------------------------------
-- 7) تخزين ملفات المناهج (Supabase Storage)
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('curricula', 'curricula', false)
on conflict (id) do nothing;

drop policy if exists curricula_files_read on storage.objects;
create policy curricula_files_read on storage.objects
  for select to authenticated using (bucket_id = 'curricula');

-- كل مستخدم بيرفع جوه فولدر باسم الـid بتاعه (الكود بيعمل كده)، والأدمن في أي مكان
drop policy if exists curricula_files_insert on storage.objects;
create policy curricula_files_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'curricula'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists curricula_files_update on storage.objects;
create policy curricula_files_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'curricula'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists curricula_files_delete on storage.objects;
create policy curricula_files_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'curricula'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

-- ------------------------------------------------------------
-- 8) تحديث updated_at
-- ------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists curricula_touch on public.curricula;
create trigger curricula_touch
before update on public.curricula
for each row execute function public.touch_updated_at();

-- ------------------------------------------------------------
-- 9) الصلاحيات (grants)
-- Supabase بيحط grants تلقائيًا، بس لو المشروع مقفول أو الإعداد
-- اتغير، الـAPI بيرجع permission denied. السطور دي بتضمن الصلاحية،
-- وRLS لسه هي اللي بتحكم مين يشوف إيه.
-- ------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to anon, authenticated;

-- بعد إنشاء الجداول لازم PostgREST يعيد تحميل الـschema cache
-- استرداد محاولة فاشلة: لو التوليد فشل، الحصة اليومية بترجع للمعلم.
-- نفس عدّادين bump_rate_limit، بس بالطرح، ومش بتنزل تحت الصفر.
drop function if exists public.refund_rate_limit(text);

create or replace function public.refund_rate_limit(p_kind text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
begin
  if auth.uid() is null then
    return;
  end if;

  update public.rate_limits
  set count = greatest(count - 1, 0)
  where user_id = auth.uid() and day = v_day and kind = p_kind;

  update public.rate_limits_global
  set count = greatest(count - 1, 0)
  where day = v_day and kind = p_kind;
end;
$$;

-- -----------------------------------------------------------
-- v76: توحيد بصمة المواصفات على specFor (lib/prebuild.js)
-- البصمة القديمة للدرس كانت 'default' وللّعبة f5d6edfe0efd،
-- والجديدة e03672a29696 للدرس وc4d85cff8bb6 للعبة.
-- التحديث ده بيمس الصفوف اللي كانت بالافتراضي القديم بس؛
-- أي صف بمواصفات مخصّصة بيفضل زي ما هو.
-- -----------------------------------------------------------
update public.prebuild_items
set spec_hash = 'e03672a29696'
where kind = 'lesson' and spec_hash = 'default';

update public.prebuild_items
set spec_hash = 'c4d85cff8bb6'
where kind = 'game' and spec_hash = 'f5d6edfe0efd';

notify pgrst, 'reload schema';

-- لو كنت شغّلت نسخة قديمة من الملف ده قبل كده، السطر ده بيعيد
-- حساب أعمدة البحث بالدوال الجديدة (آمن لو الجداول فاضية)
update public.curriculum_pages set content = content where content is not null;

-- ============================================================
-- بعد ما تعمل حسابك، خليه أدمن (بدّل الإيميل):
--   update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'you@example.com');
-- ============================================================

-- ============================================================
-- 10) مشاركة الطلاب: لينك عام + تسليم إجابات
--    (المرحلة 2) — آمن لإعادة التشغيل
-- ============================================================

create table if not exists public.shares (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  generation_id uuid not null references public.generations(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  allow_submit boolean not null default true,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
-- لو الجدول موجود من نسخة قديمة ناقصة أعمدة، بنضيفها بدل ما نفشل
alter table public.shares add column if not exists allow_submit boolean not null default true;
alter table public.shares add column if not exists expires_at timestamptz;
alter table public.shares add column if not exists revoked_at timestamptz;
alter table public.shares add column if not exists created_at timestamptz not null default now();

create index if not exists shares_owner_idx on public.shares (owner_id, created_at desc);
create index if not exists shares_generation_idx on public.shares (generation_id);

create table if not exists public.share_submissions (
  id uuid primary key default gen_random_uuid(),
  share_id uuid not null references public.shares(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  student_name text not null,
  answers jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.share_submissions add column if not exists student_name text;
alter table public.share_submissions add column if not exists answers jsonb not null default '[]'::jsonb;
alter table public.share_submissions add column if not exists created_at timestamptz not null default now();

create index if not exists share_submissions_share_idx on public.share_submissions (share_id, created_at desc);
create index if not exists share_submissions_owner_idx on public.share_submissions (owner_id, created_at desc);

alter table public.shares enable row level security;
alter table public.share_submissions enable row level security;

drop policy if exists shares_select_own on public.shares;
create policy shares_select_own on public.shares
  for select to authenticated
  using (owner_id = auth.uid() or public.is_admin());

drop policy if exists shares_insert_own on public.shares;
create policy shares_insert_own on public.shares
  for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists shares_update_own on public.shares;
create policy shares_update_own on public.shares
  for update to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists shares_delete_own on public.shares;
create policy shares_delete_own on public.shares
  for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin());

-- التسليمات: المعلم بس اللي بيقراها. مفيش policy للإدخال،
-- الإدخال بيمشي من الدالة share_submit بس (security definer)
drop policy if exists share_submissions_select_own on public.share_submissions;
create policy share_submissions_select_own on public.share_submissions
  for select to authenticated
  using (owner_id = auth.uid() or public.is_admin());

-- بترجّع محتوى اللينك لو سليم (مش ملغي ومش منتهي)
create or replace function public.share_get(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s record;
  g record;
begin
  select * into s from public.shares where token = p_token;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if s.revoked_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'revoked');
  end if;
  if s.expires_at is not null and s.expires_at < now() then
    return jsonb_build_object('ok', false, 'reason', 'expired');
  end if;

  select kind, title, subject, grade, output, sources, created_at
    into g
    from public.generations where id = s.generation_id;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  return jsonb_build_object(
    'ok', true,
    'kind', g.kind,
    'title', g.title,
    'subject', g.subject,
    'grade', g.grade,
    'output', g.output,
    'sources', g.sources,
    'allow_submit', s.allow_submit,
    'expires_at', s.expires_at
  );
end;
$$;

-- بتسجّل إجابة طالب (من غير حساب)
create or replace function public.share_submit(p_token text, p_name text, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s record;
  n text;
  new_id uuid;
  cnt int;
begin
  select * into s from public.shares where token = p_token;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if s.revoked_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'revoked');
  end if;
  if s.expires_at is not null and s.expires_at < now() then
    return jsonb_build_object('ok', false, 'reason', 'expired');
  end if;
  if not s.allow_submit then
    return jsonb_build_object('ok', false, 'reason', 'closed');
  end if;

  n := btrim(coalesce(p_name, ''));
  if char_length(n) < 2 or char_length(n) > 80 then
    return jsonb_build_object('ok', false, 'reason', 'name');
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' then
    return jsonb_build_object('ok', false, 'reason', 'answers');
  end if;
  if jsonb_array_length(p_answers) > 100 then
    return jsonb_build_object('ok', false, 'reason', 'answers');
  end if;
  if octet_length(p_answers::text) > 20000 then
    return jsonb_build_object('ok', false, 'reason', 'answers');
  end if;

  select count(*) into cnt from public.share_submissions where share_id = s.id;
  if cnt >= 300 then
    return jsonb_build_object('ok', false, 'reason', 'full');
  end if;

  insert into public.share_submissions (share_id, owner_id, student_name, answers)
  values (s.id, s.owner_id, n, p_answers)
  returning id into new_id;

  return jsonb_build_object('ok', true, 'submission_id', new_id);
end;
$$;

grant select, insert, update, delete on public.shares to authenticated;
grant select on public.share_submissions to authenticated;
grant execute on function public.share_get(text) to anon, authenticated;
grant execute on function public.share_submit(text, text, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';

notify pgrst, 'reload schema';

-- ============================================================
-- 11) فيديو الدرس: الفيديو بيتولّد جوّه التطبيق (المرحلة 5)
--     آمن لإعادة التشغيل
-- ============================================================
alter table public.lesson_videos add column if not exists duration_seconds int;
alter table public.lesson_videos add column if not exists note text;

alter table public.lesson_videos drop constraint if exists lesson_videos_provider_check;
alter table public.lesson_videos
  add constraint lesson_videos_provider_check
  check (provider in ('youtube', 'file', 'generated'));

grant select, insert, update, delete on public.lesson_videos to authenticated;

notify pgrst, 'reload schema';

-- ============================================================
-- 12) نص شرح الدرس — بيتولد مرة واحدة وبيخدم الفيديو والـPowerPoint
--     آمن لإعادة التشغيل
-- ============================================================
create table if not exists public.lesson_scripts (
  id uuid primary key default gen_random_uuid(),
  generation_id uuid not null unique references public.generations(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete cascade,
  slides jsonb not null default '[]'::jsonb,
  model text,
  created_at timestamptz not null default now()
);
alter table public.lesson_scripts add column if not exists slides jsonb not null default '[]'::jsonb;
alter table public.lesson_scripts add column if not exists model text;
alter table public.lesson_scripts add column if not exists created_at timestamptz not null default now();

create index if not exists lesson_scripts_owner_idx on public.lesson_scripts (owner_id, created_at desc);

alter table public.lesson_scripts enable row level security;

drop policy if exists lesson_scripts_read on public.lesson_scripts;
create policy lesson_scripts_read on public.lesson_scripts
  for select to authenticated
  using (owner_id = auth.uid() or public.is_admin());

drop policy if exists lesson_scripts_write on public.lesson_scripts;
create policy lesson_scripts_write on public.lesson_scripts
  for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists lesson_scripts_update on public.lesson_scripts;
create policy lesson_scripts_update on public.lesson_scripts
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

grant select, insert, update, delete on public.lesson_scripts to authenticated;

notify pgrst, 'reload schema';

-- ============================================================
-- 13) كاش إجابات المساعد — نفس السؤال مايكلّفش نداء موديل تاني
--     المفتاح: مادة + صف + منهج + نسخة المحتوى + نطاق الصفحات + السؤال
--     آمن لإعادة التشغيل
-- ============================================================
create table if not exists public.chat_answer_cache (
  id uuid primary key default gen_random_uuid(),
  scope_key text not null unique,
  question text not null,
  subject text,
  grade text,
  curriculum_id uuid references public.curricula(id) on delete cascade,
  version text,
  answer text not null,
  sources jsonb not null default '[]'::jsonb,
  model text,
  hits int not null default 0,
  created_at timestamptz not null default now(),
  last_hit_at timestamptz
);
alter table public.chat_answer_cache add column if not exists hits int not null default 0;
alter table public.chat_answer_cache add column if not exists last_hit_at timestamptz;
alter table public.chat_answer_cache add column if not exists version text;

create index if not exists chat_cache_scope_idx on public.chat_answer_cache (subject, grade);
create index if not exists chat_cache_curriculum_idx on public.chat_answer_cache (curriculum_id);

alter table public.chat_answer_cache enable row level security;

-- مفيش سياسات قراءة مباشرة: القراءة والكتابة بيمشوا من الدوال تحت بس،
-- عشان محدش يقدر يقرا أسئلة حد تاني
drop policy if exists chat_cache_admin_read on public.chat_answer_cache;
create policy chat_cache_admin_read on public.chat_answer_cache
  for select to authenticated
  using (public.is_admin());

create or replace function public.chat_cache_get(p_scope_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
begin
  select answer, sources into r
    from public.chat_answer_cache
   where scope_key = p_scope_key;

  if not found then
    return jsonb_build_object('found', false);
  end if;

  update public.chat_answer_cache
     set hits = hits + 1,
         last_hit_at = now()
   where scope_key = p_scope_key;

  return jsonb_build_object('found', true, 'answer', r.answer, 'sources', r.sources);
end;
$$;

create or replace function public.chat_cache_put(
  p_scope_key text,
  p_question text,
  p_subject text,
  p_grade text,
  p_curriculum_id uuid,
  p_version text,
  p_answer text,
  p_sources jsonb,
  p_model text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.chat_answer_cache (scope_key, question, subject, grade, curriculum_id, version, answer, sources, model)
  values (p_scope_key, left(coalesce(p_question, ''), 500), p_subject, p_grade, p_curriculum_id, p_version, p_answer, coalesce(p_sources, '[]'::jsonb), p_model)
  on conflict (scope_key) do update
    set answer = excluded.answer,
        sources = excluded.sources,
        model = excluded.model,
        version = excluded.version,
        created_at = now();
end;
$$;

create or replace function public.chat_cache_clear(p_subject text default null, p_grade text default null, p_curriculum_id uuid default null)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  delete from public.chat_answer_cache
   where (p_subject is null or subject = p_subject)
     and (p_grade is null or grade = p_grade)
     and (p_curriculum_id is null or curriculum_id = p_curriculum_id);
  get diagnostics n = row_count;
  return n;
end;
$$;

grant select on public.chat_answer_cache to authenticated;
grant execute on function public.chat_cache_get(text) to authenticated;
grant execute on function public.chat_cache_put(text, text, text, text, uuid, text, text, jsonb, text) to authenticated;
grant execute on function public.chat_cache_clear(text, text, uuid) to authenticated;


-- ============================================================
-- 14) غرف الألعاب: كود دخول للطلاب + لوحة نتائج حيّة + نتيجة لكل طالب
--     الطلاب مش بيسجلوا دخول: الدخول والإجابة بيمشوا من الدوال تحت بس
--     آمن لإعادة التشغيل
-- ============================================================
create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  code text not null unique,
  generation_id uuid references public.generations(id) on delete set null,
  title text,
  subject text,
  grade text,
  spec jsonb not null,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create table if not exists public.game_players (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  name text not null,
  score int not null default 0,
  total int not null default 0,
  joined_at timestamptz not null default now(),
  finished_at timestamptz,
  last_seen_at timestamptz not null default now()
);

create table if not exists public.game_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  player_id uuid not null references public.game_players(id) on delete cascade,
  item_index int not null,
  correct boolean not null,
  given text,
  created_at timestamptz not null default now(),
  unique (player_id, item_index)
);

create index if not exists game_sessions_owner_idx on public.game_sessions (owner_id, created_at desc);
create index if not exists game_players_session_idx on public.game_players (session_id);
create index if not exists game_answers_session_idx on public.game_answers (session_id);

alter table public.game_sessions enable row level security;
alter table public.game_players enable row level security;
alter table public.game_answers enable row level security;

drop policy if exists game_sessions_owner on public.game_sessions;
create policy game_sessions_owner on public.game_sessions
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists game_players_owner_read on public.game_players;
create policy game_players_owner_read on public.game_players
  for select to authenticated
  using (exists (
    select 1 from public.game_sessions s
     where s.id = game_players.session_id and s.owner_id = auth.uid()
  ));

drop policy if exists game_answers_owner_read on public.game_answers;
create policy game_answers_owner_read on public.game_answers
  for select to authenticated
  using (exists (
    select 1 from public.game_sessions s
     where s.id = game_answers.session_id and s.owner_id = auth.uid()
  ));

-- كود من ٦ حروف، بدون الحروف اللي بتتلخبط (0/O/1/I)
create or replace function public.game_new_code()
returns text
language plpgsql
as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text := '';
  i int;
begin
  for i in 1..6 loop
    code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return code;
end;
$$;

-- المعلم بيفتح غرفة من لعبة جاهزة
create or replace function public.game_open(
  p_spec jsonb,
  p_title text default null,
  p_subject text default null,
  p_grade text default null,
  p_generation_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_id uuid;
  tries int := 0;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'auth');
  end if;
  if p_spec is null then
    return jsonb_build_object('ok', false, 'reason', 'empty');
  end if;

  loop
    tries := tries + 1;
    v_code := public.game_new_code();
    exit when not exists (select 1 from public.game_sessions where code = v_code);
    if tries > 20 then
      return jsonb_build_object('ok', false, 'reason', 'code');
    end if;
  end loop;

  insert into public.game_sessions (owner_id, code, generation_id, title, subject, grade, spec)
  values (auth.uid(), v_code, p_generation_id, p_title, p_subject, p_grade, p_spec)
  returning id into v_id;

  return jsonb_build_object('ok', true, 'session_id', v_id, 'code', v_code);
end;
$$;

-- الطالب بيدخل بالكود واسمه
create or replace function public.game_join(p_code text, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s record;
  v_player uuid;
  v_count int;
  v_name text;
begin
  v_name := btrim(coalesce(p_name, ''));
  if length(v_name) < 2 then
    return jsonb_build_object('ok', false, 'reason', 'name');
  end if;

  select * into s from public.game_sessions where code = upper(btrim(p_code));
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if s.status <> 'open' then
    return jsonb_build_object('ok', false, 'reason', 'closed');
  end if;

  select count(*) into v_count from public.game_players where session_id = s.id;
  if v_count >= 80 then
    return jsonb_build_object('ok', false, 'reason', 'full');
  end if;

  insert into public.game_players (session_id, name)
  values (s.id, left(v_name, 40))
  returning id into v_player;

  return jsonb_build_object(
    'ok', true,
    'player_id', v_player,
    'session_id', s.id,
    'title', s.title,
    'spec', s.spec,
    'status', s.status
  );
end;
$$;

-- كل إجابة بتتحسب مرة واحدة لكل طالب
create or replace function public.game_answer(
  p_player_id uuid,
  p_index int,
  p_correct boolean,
  p_given text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  p record;
begin
  select * into p from public.game_players where id = p_player_id;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'player');
  end if;

  insert into public.game_answers (session_id, player_id, item_index, correct, given)
  values (p.session_id, p_player_id, p_index, coalesce(p_correct, false), left(coalesce(p_given, ''), 200))
  on conflict (player_id, item_index) do nothing;

  update public.game_players
     set score = (select count(*) from public.game_answers where player_id = p_player_id and correct),
         total = (select count(*) from public.game_answers where player_id = p_player_id),
         last_seen_at = now()
   where id = p_player_id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.game_finish(p_player_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  p record;
begin
  update public.game_players set finished_at = now(), last_seen_at = now()
   where id = p_player_id
   returning * into p;
  if not found then
    return jsonb_build_object('ok', false);
  end if;
  return jsonb_build_object('ok', true, 'score', p.score, 'total', p.total);
end;
$$;

-- لوحة المعلم: اللاعبين ونتايجهم وإجاباتهم
create or replace function public.game_state(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s record;
  players jsonb;
begin
  select * into s from public.game_sessions where id = p_session_id;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if s.owner_id <> auth.uid() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p.id,
           'name', p.name,
           'score', p.score,
           'total', p.total,
           'finished', p.finished_at is not null,
           'joined_at', p.joined_at,
           'answers', coalesce((
              select jsonb_agg(jsonb_build_object('index', a.item_index, 'correct', a.correct, 'given', a.given) order by a.item_index)
                from public.game_answers a where a.player_id = p.id
           ), '[]'::jsonb)
         ) order by p.score desc, p.joined_at asc), '[]'::jsonb)
    into players
    from public.game_players p
   where p.session_id = s.id;

  return jsonb_build_object(
    'ok', true,
    'code', s.code,
    'title', s.title,
    'status', s.status,
    'players', players
  );
end;
$$;

create or replace function public.game_close(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s record;
begin
  select * into s from public.game_sessions where id = p_session_id;
  if not found or s.owner_id <> auth.uid() then
    return jsonb_build_object('ok', false);
  end if;
  update public.game_sessions set status = 'closed', closed_at = now() where id = p_session_id;
  return jsonb_build_object('ok', true);
end;
$$;

grant select on public.game_sessions to authenticated;
grant select on public.game_players to authenticated;
grant select on public.game_answers to authenticated;
grant execute on function public.game_open(jsonb, text, text, text, uuid) to authenticated;
grant execute on function public.game_join(text, text) to anon, authenticated;
grant execute on function public.game_answer(uuid, int, boolean, text) to anon, authenticated;
grant execute on function public.game_finish(uuid) to anon, authenticated;
grant execute on function public.game_state(uuid) to authenticated;
grant execute on function public.game_close(uuid) to authenticated;


-- ============================================================
-- 15) ملاحظات وأدوات تحضير المعلم — بتتخزن مع الدرس نفسه
--     آمن لإعادة التشغيل
-- ============================================================
alter table public.generations add column if not exists prep jsonb;

notify pgrst, 'reload schema';

-- ============================================================
-- 16) صفحة الطالب: اسم المعلم مع اللينك
--     آمن لإعادة التشغيل
-- ============================================================
create or replace function public.share_get(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s record;
  g record;
  tname text;
begin
  select * into s from public.shares where token = p_token;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if s.revoked_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'revoked');
  end if;
  if s.expires_at is not null and s.expires_at < now() then
    return jsonb_build_object('ok', false, 'reason', 'expired');
  end if;

  select kind, title, subject, grade, output, sources, created_at
    into g
    from public.generations where id = s.generation_id;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  select full_name into tname from public.profiles where id = s.owner_id;

  return jsonb_build_object(
    'ok', true,
    'kind', g.kind,
    'title', g.title,
    'subject', g.subject,
    'grade', g.grade,
    'output', g.output,
    'sources', g.sources,
    'allow_submit', s.allow_submit,
    'expires_at', s.expires_at,
    'teacher_name', tname
  );
end;
$$;

grant execute on function public.share_get(text) to anon, authenticated;

notify pgrst, 'reload schema';

-- ============================================================
-- 17) الشاشة الكبيرة للفصل: game_state بيرجّع مواصفات اللعبة
--     (عشان نعرف السؤال الحالي) — آمن لإعادة التشغيل
-- ============================================================
create or replace function public.game_state(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s record;
  players jsonb;
begin
  select * into s from public.game_sessions where id = p_session_id;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if s.owner_id <> auth.uid() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p.id,
           'name', p.name,
           'score', p.score,
           'total', p.total,
           'finished', p.finished_at is not null,
           'joined_at', p.joined_at,
           'answers', coalesce((
              select jsonb_agg(jsonb_build_object('index', a.item_index, 'correct', a.correct, 'given', a.given) order by a.item_index)
                from public.game_answers a where a.player_id = p.id
           ), '[]'::jsonb)
         ) order by p.score desc, p.joined_at asc), '[]'::jsonb)
    into players
    from public.game_players p
   where p.session_id = s.id;

  return jsonb_build_object(
    'ok', true,
    'code', s.code,
    'title', s.title,
    'status', s.status,
    'subject', s.subject,
    'grade', s.grade,
    'spec', s.spec,
    'players', players
  );
end;
$$;

grant execute on function public.game_state(uuid) to authenticated;

notify pgrst, 'reload schema';

-- ============================================================
-- 18) التجهيز المسبق: المنهج بيتجهز مرة واحدة، والمخرج الجاهز
--     بيتخدم على طول من غير نداء موديل.
--     - prebuild_lessons: فهرس دروس المنهج (بيتبني مرة واحدة)
--     - prebuild_items:   المخزون، صف لكل (منهج، درس، نوع، بصمة محتوى، بصمة طلب)
--     - الحالات: pending (اتبدأ ومش خلص) / ready / failed
--     آمن لإعادة التشغيل.
-- ============================================================

-- مفتاح التجهيز للمنهج: لو مقفول، الطلبات بتتولد زي الأول ومابتتخزنش
alter table public.curricula add column if not exists prebuild_enabled boolean not null default false;

-- فهرس دروس المنهج
create table if not exists public.prebuild_lessons (
  id uuid primary key default gen_random_uuid(),
  curriculum_id uuid not null references public.curricula(id) on delete cascade,
  lesson_key text not null,
  title text not null,
  page_from int,
  page_to int,
  ord int not null default 0,
  created_at timestamptz not null default now(),
  unique (curriculum_id, lesson_key)
);

create index if not exists prebuild_lessons_curriculum_idx
  on public.prebuild_lessons (curriculum_id, ord);

-- المخزون
create table if not exists public.prebuild_items (
  id uuid primary key default gen_random_uuid(),
  curriculum_id uuid not null references public.curricula(id) on delete cascade,
  lesson_key text not null,
  lesson_title text,
  kind text not null,
  content_hash text not null,
  spec_hash text not null default 'default',
  status text not null default 'pending' check (status in ('pending', 'ready', 'failed')),
  payload jsonb not null default '{}'::jsonb,
  sources jsonb not null default '[]'::jsonb,
  title text,
  model text,
  ms int,
  error_message text,
  created_by uuid references public.profiles(id) on delete set null,
  started_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (curriculum_id, lesson_key, kind, content_hash, spec_hash)
);

create index if not exists prebuild_items_lookup_idx
  on public.prebuild_items (curriculum_id, lesson_key, kind, content_hash, spec_hash);
create index if not exists prebuild_items_kind_idx
  on public.prebuild_items (curriculum_id, kind, status);

alter table public.prebuild_lessons enable row level security;
alter table public.prebuild_items enable row level security;

drop policy if exists prebuild_lessons_select on public.prebuild_lessons;
create policy prebuild_lessons_select on public.prebuild_lessons
  for select to authenticated using (true);

drop policy if exists prebuild_items_select on public.prebuild_items;
create policy prebuild_items_select on public.prebuild_items
  for select to authenticated using (true);

revoke insert, update, delete on public.prebuild_lessons from authenticated;
revoke insert, update, delete on public.prebuild_items from authenticated;
grant select on public.prebuild_lessons, public.prebuild_items to authenticated;

-- ملكية المنهج (أو أدمن)
create or replace function public.prebuild_owns(p_curriculum uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.curricula c
    where c.id = p_curriculum
      and (c.uploaded_by = auth.uid() or public.is_admin())
  );
$$;

grant execute on function public.prebuild_owns(uuid) to authenticated;

-- قراءة مخرج جاهز: لازم البصمة والمفتاح يطابقوا، والحالة ready
create or replace function public.prebuild_get(
  p_curriculum uuid,
  p_lesson_key text,
  p_kind text,
  p_hash text,
  p_spec text default 'default'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  r record;
begin
  -- القراءة مش ملكية: أي معلم مسجّل بيقرا المخرجات الجاهزة (status = 'ready')
  -- من مكتبة المحتوى. الكتابة (prebuild_put / prebuild_import / prebuild_lessons)
  -- لسه مقفولة على المالك أو الأدمن.
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;

  -- p_spec فاضي (null) معناها «أي مواصفات موجودة»: الحزمة بالإعدادات
  -- الافتراضية بتاخد اللي في المكتبة زي ما هو. غير كده مطابقة صارمة.
  select * into r
  from public.prebuild_items i
  where i.curriculum_id = p_curriculum
    and i.lesson_key = p_lesson_key
    and i.kind = p_kind
    and i.content_hash = p_hash
    and (p_spec is null or i.spec_hash = coalesce(nullif(p_spec, ''), 'default'))
    and i.status = 'ready'
  order by i.created_at desc
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'miss');
  end if;

  return jsonb_build_object(
    'ok', true,
    'id', r.id,
    'payload', r.payload,
    'sources', r.sources,
    'title', r.title,
    'model', r.model,
    'spec', r.spec_hash,
    'created_at', r.created_at
  );
end;
$$;

grant execute on function public.prebuild_get(uuid, text, text, text, text) to authenticated;

-- تعليم عنصر إنه بدأ: بيتكتب قبل نداء الموديل، فأي نداء بيتقطع بيسيب أثر
create or replace function public.prebuild_begin(
  p_curriculum uuid,
  p_lesson_key text,
  p_lesson_title text,
  p_kind text,
  p_hash text,
  p_spec text default 'default'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not public.prebuild_owns(p_curriculum) then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;

  insert into public.prebuild_items as i (
    curriculum_id, lesson_key, lesson_title, kind, content_hash, spec_hash,
    status, started_at, created_by
  ) values (
    p_curriculum, p_lesson_key, p_lesson_title, p_kind, p_hash,
    coalesce(nullif(p_spec, ''), 'default'), 'pending', now(), auth.uid()
  )
  on conflict (curriculum_id, lesson_key, kind, content_hash, spec_hash) do update
    set status = 'pending',
        started_at = now(),
        error_message = null,
        lesson_title = coalesce(excluded.lesson_title, i.lesson_title),
        updated_at = now()
  returning id into v_id;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

grant execute on function public.prebuild_begin(uuid, text, text, text, text, text) to authenticated;

-- تخزين المخرج الجاهز (وبيحوّل الحالة من pending لـ ready)
create or replace function public.prebuild_put(
  p_curriculum uuid,
  p_lesson_key text,
  p_lesson_title text,
  p_kind text,
  p_hash text,
  p_payload jsonb,
  p_sources jsonb default '[]'::jsonb,
  p_title text default null,
  p_model text default null,
  p_ms int default null,
  p_spec text default 'default'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not public.prebuild_owns(p_curriculum) then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  if p_payload is null or p_payload = '{}'::jsonb then
    return jsonb_build_object('ok', false, 'reason', 'empty');
  end if;

  insert into public.prebuild_items as i (
    curriculum_id, lesson_key, lesson_title, kind, content_hash, spec_hash,
    status, payload, sources, title, model, ms, created_by
  ) values (
    p_curriculum, p_lesson_key, p_lesson_title, p_kind, p_hash,
    coalesce(nullif(p_spec, ''), 'default'),
    'ready', p_payload, coalesce(p_sources, '[]'::jsonb), p_title, p_model, p_ms, auth.uid()
  )
  on conflict (curriculum_id, lesson_key, kind, content_hash, spec_hash) do update
    set payload = excluded.payload,
        sources = excluded.sources,
        title = coalesce(excluded.title, i.title),
        model = coalesce(excluded.model, i.model),
        ms = coalesce(excluded.ms, i.ms),
        status = 'ready',
        error_message = null,
        lesson_title = coalesce(excluded.lesson_title, i.lesson_title),
        updated_at = now()
  returning id into v_id;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

grant execute on function public.prebuild_put(uuid, text, text, text, text, jsonb, jsonb, text, text, int, text) to authenticated;

-- تسجيل فشل
create or replace function public.prebuild_fail(
  p_curriculum uuid,
  p_lesson_key text,
  p_kind text,
  p_hash text,
  p_message text,
  p_spec text default 'default'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.prebuild_owns(p_curriculum) then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;

  insert into public.prebuild_items as i (
    curriculum_id, lesson_key, kind, content_hash, spec_hash, status, error_message, created_by
  ) values (
    p_curriculum, p_lesson_key, p_kind, p_hash,
    coalesce(nullif(p_spec, ''), 'default'), 'failed', left(coalesce(p_message, ''), 500), auth.uid()
  )
  on conflict (curriculum_id, lesson_key, kind, content_hash, spec_hash) do update
    set status = 'failed',
        error_message = left(coalesce(p_message, ''), 500),
        updated_at = now();

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.prebuild_fail(uuid, text, text, text, text, text) to authenticated;

-- فهرس الدروس
create or replace function public.prebuild_set_lessons(
  p_curriculum uuid,
  p_lessons jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  n int := 0;
  it record;
  v_ord int := 0;
begin
  if not public.prebuild_owns(p_curriculum) then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  if p_lessons is null or jsonb_typeof(p_lessons) <> 'array' then
    return jsonb_build_object('ok', false, 'reason', 'bad_input');
  end if;

  delete from public.prebuild_lessons where curriculum_id = p_curriculum;

  for it in
    select * from jsonb_to_recordset(p_lessons)
      as x(title text, lesson_key text, page_from int, page_to int)
  loop
    continue when it.title is null or btrim(it.title) = '';
    v_ord := v_ord + 1;
    insert into public.prebuild_lessons (curriculum_id, lesson_key, title, page_from, page_to, ord)
    values (
      p_curriculum,
      coalesce(nullif(btrim(it.lesson_key), ''), public.afaq_strip(it.title)),
      btrim(it.title),
      it.page_from, it.page_to, v_ord
    )
    on conflict (curriculum_id, lesson_key) do nothing;
    n := n + 1;
  end loop;

  return jsonb_build_object('ok', true, 'count', n);
end;
$$;

grant execute on function public.prebuild_set_lessons(uuid, jsonb) to authenticated;

-- تشغيل/إيقاف التجهيز للمنهج
create or replace function public.prebuild_enable(p_curriculum uuid, p_on boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.prebuild_owns(p_curriculum) then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  update public.curricula set prebuild_enabled = coalesce(p_on, true) where id = p_curriculum;
  return jsonb_build_object('ok', true, 'enabled', coalesce(p_on, true));
end;
$$;

grant execute on function public.prebuild_enable(uuid, boolean) to authenticated;

-- الخطة والتغطية: كل درس وكل نوع، وإيه اللي اتقطع في النص (pending قديم)
create or replace function public.prebuild_plan(p_curriculum uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_lessons jsonb;
  v_items jsonb;
  v_enabled boolean;
  v_owner boolean;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;

  -- المالك/الأدمن بيشوف كل الحالات، وأي معلم تاني بيشوف الجاهز بس
  v_owner := public.prebuild_owns(p_curriculum);

  select coalesce(c.prebuild_enabled, false) into v_enabled
  from public.curricula c where c.id = p_curriculum;

  select coalesce(jsonb_agg(jsonb_build_object(
           'lesson_key', l.lesson_key,
           'title', l.title,
           'page_from', l.page_from,
           'page_to', l.page_to,
           'ord', l.ord
         ) order by l.ord), '[]'::jsonb)
    into v_lessons
  from public.prebuild_lessons l
  where l.curriculum_id = p_curriculum;

  select coalesce(jsonb_agg(jsonb_build_object(
           'lesson_key', i.lesson_key,
           'kind', i.kind,
           'status', i.status,
           'spec_hash', i.spec_hash,
           'content_hash', i.content_hash,
           'started_at', i.started_at,
           'created_at', i.created_at,
           'error', i.error_message,
           'stale', (i.status = 'pending' and i.started_at is not null
                     and i.started_at < now() - interval '5 minutes')
         ) order by i.created_at desc), '[]'::jsonb)
    into v_items
  from public.prebuild_items i
  where i.curriculum_id = p_curriculum
    and (v_owner or i.status = 'ready');

  return jsonb_build_object(
    'ok', true,
    'enabled', coalesce(v_enabled, false),
    'lessons', v_lessons,
    'items', v_items
  );
end;
$$;

grant execute on function public.prebuild_plan(uuid) to authenticated;


-- ------------------------------------------------------------
-- استيراد حزمة جاهزة: كل اللي في الحزمة بيتكتب في معاملة واحدة.
-- لو أي حاجة فشلت، مفيش أي كتابة — مفيش استيراد نص-نص.
-- p_lessons: [{title, lesson_key, page_from, page_to}]
-- p_items:   [{lesson_key, lesson_title, kind, spec_hash, content_hash, payload, title}]
-- ------------------------------------------------------------
create or replace function public.prebuild_import(
  p_curriculum uuid,
  p_lessons jsonb,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_overwritten int := 0;
  v_written int := 0;
  v_lessons int := 0;
  it record;
  v_ord int := 0;
begin
  if not public.prebuild_owns(p_curriculum) then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  if p_lessons is null or jsonb_typeof(p_lessons) <> 'array' then
    return jsonb_build_object('ok', false, 'reason', 'bad_lessons');
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    return jsonb_build_object('ok', false, 'reason', 'bad_items');
  end if;

  -- فهرس الدروس: بنستبدله بالكامل بفهرس الحزمة
  delete from public.prebuild_lessons where curriculum_id = p_curriculum;
  for it in
    select * from jsonb_to_recordset(p_lessons)
      as x(title text, lesson_key text, page_from int, page_to int)
  loop
    continue when it.title is null or btrim(it.title) = '';
    v_ord := v_ord + 1;
    insert into public.prebuild_lessons (curriculum_id, lesson_key, title, page_from, page_to, ord)
    values (p_curriculum, it.lesson_key, btrim(it.title), it.page_from, it.page_to, v_ord)
    on conflict (curriculum_id, lesson_key) do update
      set title = excluded.title,
          page_from = excluded.page_from,
          page_to = excluded.page_to,
          ord = excluded.ord;
    v_lessons := v_lessons + 1;
  end loop;

  -- المخرجات: اللي موجود وبيتكتب فوقه بيتحسب عشان نقوله هايستبدل إيه
  for it in
    select * from jsonb_to_recordset(p_items)
      as x(lesson_key text, lesson_title text, kind text, spec_hash text, content_hash text, payload jsonb, title text)
  loop
    if exists (
      select 1 from public.prebuild_items i
      where i.curriculum_id = p_curriculum
        and i.lesson_key = it.lesson_key
        and i.kind = it.kind
        and i.content_hash = it.content_hash
        and i.spec_hash = coalesce(it.spec_hash, 'default')
        and i.status = 'ready'
    ) then
      v_overwritten := v_overwritten + 1;
    end if;

    insert into public.prebuild_items as i (
      curriculum_id, lesson_key, lesson_title, kind, content_hash, spec_hash,
      status, payload, sources, title, model, created_by
    ) values (
      p_curriculum, it.lesson_key, it.lesson_title, it.kind, it.content_hash,
      coalesce(it.spec_hash, 'default'), 'ready', it.payload, '[]'::jsonb,
      coalesce(it.title, it.lesson_title), 'imported', auth.uid()
    )
    on conflict (curriculum_id, lesson_key, kind, content_hash, spec_hash) do update
      set payload = excluded.payload,
          title = coalesce(excluded.title, i.title),
          lesson_title = coalesce(excluded.lesson_title, i.lesson_title),
          status = 'ready',
          error_message = null,
          model = 'imported',
          updated_at = now();

    v_written := v_written + 1;
  end loop;

  update public.curricula set prebuild_enabled = true where id = p_curriculum;

  return jsonb_build_object(
    'ok', true,
    'lessons', v_lessons,
    'items', v_written,
    'overwritten', v_overwritten
  );
end;
$$;

grant execute on function public.prebuild_import(uuid, jsonb, jsonb) to authenticated;

-- مسح مخرج واحد
create or replace function public.prebuild_delete_item(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_curriculum uuid;
begin
  select curriculum_id into v_curriculum from public.prebuild_items where id = p_id;
  if v_curriculum is null then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if not public.prebuild_owns(v_curriculum) then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  delete from public.prebuild_items where id = p_id;
  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.prebuild_delete_item(uuid) to authenticated;

-- مسح كل مخرجات درس واحد (عشان يصلح درس بايظ من غير ما يمس الباقي)
create or replace function public.prebuild_delete_lesson(p_curriculum uuid, p_lesson_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted int := 0;
begin
  if not public.prebuild_owns(p_curriculum) then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  delete from public.prebuild_items
   where curriculum_id = p_curriculum and lesson_key = p_lesson_key;
  get diagnostics v_deleted = row_count;
  return jsonb_build_object('ok', true, 'deleted', v_deleted);
end;
$$;

grant execute on function public.prebuild_delete_lesson(uuid, text) to authenticated;


-- ------------------------------------------------------------
-- البحث عن مخرج جاهز بمفتاح الدرس في كل المناهج، مش منهج واحد بس.
-- ليه؟ لأن طلب زي «حكاية» ممكن يتبعت من غير مادة/صف مضبوطين،
-- أو بمادة تانية، والمخرج الجاهز موجود فعلًا تحت منهج الدرس.
-- بيرجّع الأحدث بس، والحالة لازم تكون ready.
-- ------------------------------------------------------------
create or replace function public.prebuild_find(
  p_lesson_key text,
  p_kind text,
  p_subject text default null,
  p_grade text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  r record;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'noauth');
  end if;
  if p_lesson_key is null or btrim(p_lesson_key) = '' or p_kind is null then
    return jsonb_build_object('ok', false, 'reason', 'bad_input');
  end if;

  select i.*, c.subject as c_subject, c.grade as c_grade
    into r
  from public.prebuild_items i
  join public.curricula c on c.id = i.curriculum_id
  where i.lesson_key = p_lesson_key
    and i.kind = p_kind
    and i.status = 'ready'
    and (p_subject is null or btrim(p_subject) = '' or c.subject = p_subject)
    and (p_grade is null or btrim(p_grade) = '' or c.grade = p_grade)
  order by (p_subject is not null and c.subject = p_subject) desc,
           (p_grade is not null and c.grade = p_grade) desc,
           i.updated_at desc
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'miss');
  end if;

  return jsonb_build_object(
    'ok', true,
    'curriculum_id', r.curriculum_id,
    'payload', r.payload,
    'title', r.title,
    'model', r.model,
    'created_at', r.created_at
  );
end;
$$;

grant execute on function public.prebuild_find(text, text, text, text) to authenticated;

notify pgrst, 'reload schema';

-- ===========================================================
-- v40: منع تكرار نفس الكتاب
-- عمود بصمة الملف (sha256). مش unique عن قصد: كل مدرس ليه صفه
-- بحاله (عشان الملكية والحذف)، والبصمة بتخلينا نعرف إن نفس الملف
-- مرفوع ومفهرس قبل كده، فنستخدم صفحاته بدل ما نرفع ونفهرس تاني.
-- آمن يتنفذ أكتر من مرة.
-- ===========================================================
alter table public.curricula add column if not exists file_hash text;

create index if not exists curricula_file_hash_idx
  on public.curricula (file_hash)
  where file_hash is not null;

notify pgrst, 'reload schema';

-- ===========================================================
-- v49: حالة الاعتماد لكل مخرج
-- عمود واحد بس على جدول موجود. من غير جدول جديد ومن غير أي صف بيتغير.
-- آمن يتنفذ أكتر من مرة.
-- ===========================================================
alter table public.generations add column if not exists approved_at timestamptz;

notify pgrst, 'reload schema';

-- ------------------------------------------------------------
-- v87b) مكتبة الميديا: bucket + جدول (فيديو وعروض جاهزة للدروس)
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('media', 'media', false)
on conflict (id) do nothing;

drop policy if exists media_files_read on storage.objects;
create policy media_files_read on storage.objects
  for select to authenticated using (bucket_id = 'media');

drop policy if exists media_files_insert on storage.objects;
create policy media_files_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists media_files_update on storage.objects;
create policy media_files_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'media'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists media_files_delete on storage.objects;
create policy media_files_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'media'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

create table if not exists public.media_items (
  id uuid primary key default gen_random_uuid(),
  curriculum_id uuid references public.curricula(id) on delete cascade,
  lesson_key text not null,
  lesson_title text,
  subject text,
  grade text,
  kind text not null check (kind in ('video', 'slides')),
  title text not null,
  storage_path text not null unique,
  mime_type text,
  byte_size bigint,
  source text not null default 'upload' check (source in ('upload', 'generated')),
  status text not null default 'ready' check (status in ('ready', 'hidden')),
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists media_items_lesson_idx
  on public.media_items (curriculum_id, lesson_key, kind, status);
create index if not exists media_items_owner_idx
  on public.media_items (uploaded_by, created_at desc);

drop trigger if exists media_items_touch on public.media_items;
create trigger media_items_touch before update on public.media_items
  for each row execute function public.touch_updated_at();

alter table public.media_items enable row level security;

drop policy if exists media_items_select on public.media_items;
create policy media_items_select on public.media_items
  for select to authenticated
  using (status = 'ready' or uploaded_by = auth.uid() or public.is_admin());

drop policy if exists media_items_insert on public.media_items;
create policy media_items_insert on public.media_items
  for insert to authenticated
  with check (uploaded_by = auth.uid() or public.is_admin());

drop policy if exists media_items_update on public.media_items;
create policy media_items_update on public.media_items
  for update to authenticated
  using (uploaded_by = auth.uid() or public.is_admin())
  with check (uploaded_by = auth.uid() or public.is_admin());

drop policy if exists media_items_delete on public.media_items;
create policy media_items_delete on public.media_items
  for delete to authenticated
  using (uploaded_by = auth.uid() or public.is_admin());

revoke insert, update, delete on public.media_items from anon;
grant select, insert, update, delete on public.media_items to authenticated;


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
  kind text not null check (kind in ('lesson', 'exam', 'game', 'worksheet', 'simplify')),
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
  provider text not null default 'youtube' check (provider in ('youtube', 'file')),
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
notify pgrst, 'reload schema';

-- لو كنت شغّلت نسخة قديمة من الملف ده قبل كده، السطر ده بيعيد
-- حساب أعمدة البحث بالدوال الجديدة (آمن لو الجداول فاضية)
update public.curriculum_pages set content = content where content is not null;

-- ============================================================
-- بعد ما تعمل حسابك، خليه أدمن (بدّل الإيميل):
--   update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'you@example.com');
-- ============================================================

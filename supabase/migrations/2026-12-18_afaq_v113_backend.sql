-- ============================================================
-- أُفُق v113 — الباك إند: مكتبة المعلمين + التقييم التلقائي + وظايف الفيديو
-- ملف واحد، آمن لإعادة التشغيل (idempotent).
-- الترتيب: ١) المكتبة  ٢) التقييم  ٣) وظايف الفيديو
-- ============================================================

-- ============================================================
-- ١) مكتبة المعلمين المشتركة
--    أي معلم ينشر مخرج من أعماله، وغيره ينسخه لـ«أعمالي» بضغطة.
--    المنشور بيتقرا من غير تسجيل (anon)، والتعديل لصاحبه بس.
-- ============================================================

-- أنواع الأعمال اللي تنفع تتنشر. نفس أنواع generations + الحكاية.
alter table public.generations drop constraint if exists generations_kind_check;
alter table public.generations add constraint generations_kind_check
  check (kind in ('lesson', 'exam', 'game', 'worksheet', 'simplify', 'doc', 'bank', 'levels', 'story'));

create table if not exists public.library_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  title text not null,
  description text,
  subject text,
  grade text,
  game_type text,
  payload jsonb not null default '{}'::jsonb,
  html text,
  sources jsonb not null default '[]'::jsonb,
  item_hash text not null,
  source_generation_id uuid references public.generations(id) on delete set null,
  show_author boolean not null default false,
  status text not null default 'published' check (status in ('published', 'hidden')),
  downloads int not null default 0,
  views int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, item_hash)
);

alter table public.library_items add column if not exists game_type text;
alter table public.library_items add column if not exists show_author boolean not null default false;
alter table public.library_items add column if not exists downloads int not null default 0;
alter table public.library_items add column if not exists views int not null default 0;
alter table public.library_items add column if not exists source_generation_id uuid references public.generations(id) on delete set null;

alter table public.library_items drop constraint if exists library_items_kind_check;
alter table public.library_items add constraint library_items_kind_check
  check (kind in ('lesson', 'exam', 'game', 'worksheet', 'simplify', 'doc', 'bank', 'levels', 'story'));

-- نص مطبّع للبحث العربي (نفس afaq_strip بتاع المناهج) + tsvector
alter table public.library_items add column if not exists title_norm text
  generated always as (public.afaq_strip(title)) stored;
alter table public.library_items add column if not exists search tsvector
  generated always as (
    to_tsvector('simple',
      public.afaq_strip(coalesce(title, '') || ' ' || coalesce(description, '') || ' '
        || coalesce(subject, '') || ' ' || coalesce(grade, '')))
  ) stored;

create index if not exists library_items_search_idx on public.library_items using gin (search);
-- فهرس trigram للبحث الجزئي في العنوان (بيتخطى لو الإضافة مش متاحة)
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_trgm') then
    create index if not exists library_items_title_trgm
      on public.library_items using gin (title_norm gin_trgm_ops);
  end if;
end $$;
create index if not exists library_items_feed_idx on public.library_items (status, created_at desc);
create index if not exists library_items_filter_idx on public.library_items (subject, grade, kind, status);
create index if not exists library_items_owner_idx on public.library_items (owner_id, created_at desc);

-- عدّاد نسخ لكل مستخدم (مين نسخ إيه، والنتيجة اللي اتولدت)
create table if not exists public.library_copies (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.library_items(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  generation_id uuid references public.generations(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists library_copies_item_idx on public.library_copies (item_id, created_at desc);
create index if not exists library_copies_user_idx on public.library_copies (user_id, created_at desc);

alter table public.library_items enable row level security;
alter table public.library_copies enable row level security;

-- القراءة: المنشور للكل (حتى من غير تسجيل)، والباقي لصاحبه أو الأدمن
drop policy if exists library_items_read on public.library_items;
create policy library_items_read on public.library_items
  for select to anon, authenticated
  using (
    status = 'published'
    or (auth.uid() is not null and owner_id = auth.uid())
    or public.is_admin()
  );

drop policy if exists library_items_insert on public.library_items;
create policy library_items_insert on public.library_items
  for insert to authenticated
  with check (
    owner_id = auth.uid()
    and (
      source_generation_id is null
      or exists (select 1 from public.generations g
                  where g.id = source_generation_id and g.user_id = auth.uid())
    )
  );

drop policy if exists library_items_update on public.library_items;
create policy library_items_update on public.library_items
  for update to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists library_items_delete on public.library_items;
create policy library_items_delete on public.library_items
  for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin());

drop policy if exists library_copies_read on public.library_copies;
create policy library_copies_read on public.library_copies
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

revoke insert, update, delete on public.library_items from anon;
grant select on public.library_items to anon, authenticated;
grant select, insert, update, delete on public.library_items to authenticated;
-- النسخ بيمشي من الدالة library_copy بس
revoke insert, update, delete on public.library_copies from anon, authenticated;
grant select on public.library_copies to authenticated;

drop trigger if exists library_items_touch on public.library_items;
create trigger library_items_touch
before update on public.library_items
for each row execute function public.touch_updated_at();

-- بحث وفلترة (بتشتغل من غير تسجيل كمان)
create or replace function public.library_search(
  p_query text default null,
  p_subject text default null,
  p_grade text default null,
  p_kind text default null,
  p_game_type text default null,
  p_sort text default 'new',
  p_limit int default 24,
  p_offset int default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_limit int := greatest(1, least(coalesce(p_limit, 24), 60));
  v_offset int := greatest(0, coalesce(p_offset, 0));
  v_norm text := nullif(btrim(public.afaq_strip(coalesce(p_query, ''))), '');
  v_tsq tsquery;
  v_total int;
  v_items jsonb;
begin
  if v_norm is not null then
    begin
      v_tsq := websearch_to_tsquery('simple', v_norm);
    exception when others then
      v_tsq := null;
    end;
  end if;

  select count(*) into v_total
  from public.library_items i
  where i.status = 'published'
    and (p_subject is null or i.subject = p_subject)
    and (p_grade is null or i.grade = p_grade)
    and (p_kind is null or i.kind = p_kind)
    and (p_game_type is null or i.game_type = p_game_type)
    and (
      v_norm is null
      or (v_tsq is not null and i.search @@ v_tsq)
      or i.title_norm like '%' || v_norm || '%'
    );

  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.ord), '[]'::jsonb)
    into v_items
  from (
    select i.id, i.kind, i.title, i.description, i.subject, i.grade, i.game_type,
           i.downloads, i.views, i.created_at,
           case when i.show_author then coalesce(nullif(btrim(p.full_name), ''), 'معلم أُفُق') else 'معلم أُفُق' end as author,
           (i.owner_id = auth.uid()) as mine,
           row_number() over (
             order by
               case when p_sort = 'popular' then i.downloads end desc nulls last,
               i.created_at desc
           ) as ord
    from public.library_items i
    left join public.profiles p on p.id = i.owner_id
    where i.status = 'published'
      and (p_subject is null or i.subject = p_subject)
      and (p_grade is null or i.grade = p_grade)
      and (p_kind is null or i.kind = p_kind)
      and (p_game_type is null or i.game_type = p_game_type)
      and (
        v_norm is null
        or (v_tsq is not null and i.search @@ v_tsq)
        or i.title_norm like '%' || v_norm || '%'
      )
    order by ord
    limit v_limit offset v_offset
  ) x;

  return jsonb_build_object('ok', true, 'total', v_total, 'count', jsonb_array_length(v_items), 'items', v_items);
end;
$$;

-- عرض عنصر منشور من غير تسجيل (+ عدّاد مشاهدات)
create or replace function public.library_item_public(p_id uuid, p_count_view boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  it record;
  v_author text;
begin
  select * into it from public.library_items where id = p_id;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  -- المخفي: صاحبه أو الأدمن بس
  if it.status <> 'published' and it.owner_id is distinct from auth.uid() and not public.is_admin() then
    return jsonb_build_object('ok', false, 'reason', 'hidden');
  end if;

  if it.show_author then
    select coalesce(nullif(btrim(full_name), ''), 'معلم أُفُق') into v_author
      from public.profiles where id = it.owner_id;
  end if;

  if p_count_view and it.status = 'published' then
    update public.library_items set views = views + 1 where id = it.id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'item', jsonb_build_object(
      'id', it.id, 'kind', it.kind, 'title', it.title, 'description', it.description,
      'subject', it.subject, 'grade', it.grade, 'game_type', it.game_type,
      'payload', it.payload, 'html', it.html, 'sources', it.sources,
      'downloads', it.downloads, 'views', it.views, 'created_at', it.created_at,
      'author', coalesce(v_author, 'معلم أُفُق'),
      'mine', (it.owner_id = auth.uid())
    )
  );
end;
$$;

-- النسخ: بينشئ عمل جديد في «أعمالي» للي بينسخ، وبيزوّد العدّاد مرة واحدة
create or replace function public.library_copy(p_item_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  it record;
  v_gid uuid;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'auth');
  end if;

  select * into it from public.library_items where id = p_item_id;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if it.status <> 'published' then
    return jsonb_build_object('ok', false, 'reason', 'hidden');
  end if;

  insert into public.generations (user_id, kind, title, subject, grade, curriculum_id, inputs, output, html, sources, model)
  values (
    auth.uid(), it.kind, left(it.title, 200), it.subject, it.grade, null,
    jsonb_build_object('from_library', it.id, 'from_owner', it.owner_id, 'copied_at', now()),
    it.payload, it.html, it.sources, 'library-copy'
  )
  returning id into v_gid;

  insert into public.library_copies (item_id, user_id, generation_id)
  values (it.id, auth.uid(), v_gid);

  update public.library_items set downloads = downloads + 1 where id = it.id;

  return jsonb_build_object('ok', true, 'generation_id', v_gid, 'kind', it.kind, 'title', it.title);
end;
$$;

grant execute on function public.library_search(text, text, text, text, text, text, int, int) to anon, authenticated;
grant execute on function public.library_item_public(uuid, boolean) to anon, authenticated;
grant execute on function public.library_copy(uuid) to authenticated;

notify pgrst, 'reload schema';

-- ============================================================
-- ٢) التقييم التلقائي: تشغيل تصحيح، أوراق، درجة لكل سؤال
--    الاسم بيتشال قبل الموديل (في الـroute)، والجدول بيخزّن
--    «ورقة ١ / ورقة ٢» مش أسماء الطلبة.
-- ============================================================

create table if not exists public.grade_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text,
  subject text,
  grade text,
  generation_id uuid references public.generations(id) on delete set null,
  total_questions int not null default 0,
  max_score numeric(6, 2) not null default 0,
  papers_count int not null default 0,
  average numeric(5, 1),
  answer_key text,
  key_hash text,
  engine text not null default 'hybrid' check (engine in ('hybrid', 'local', 'model')),
  created_at timestamptz not null default now()
);

create table if not exists public.grade_papers (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.grade_runs(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  label text not null,
  masked_name text,
  status text not null default 'graded' check (status in ('graded', 'partial', 'error')),
  score numeric(6, 2) not null default 0,
  max_score numeric(6, 2) not null default 0,
  percent numeric(5, 1),
  answers jsonb not null default '[]'::jsonb,
  comment text,
  error_message text,
  engine text not null default 'local' check (engine in ('local', 'model', 'mixed')),
  created_at timestamptz not null default now()
);

create index if not exists grade_runs_owner_idx on public.grade_runs (owner_id, created_at desc);
create index if not exists grade_papers_run_idx on public.grade_papers (run_id, created_at);

alter table public.grade_runs enable row level security;
alter table public.grade_papers enable row level security;

drop policy if exists grade_runs_own on public.grade_runs;
create policy grade_runs_own on public.grade_runs
  for all to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid());

drop policy if exists grade_papers_own on public.grade_papers;
create policy grade_papers_own on public.grade_papers
  for all to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid());

grant select, insert, update, delete on public.grade_runs to authenticated;
grant select, insert, update, delete on public.grade_papers to authenticated;
revoke all on public.grade_runs from anon;
revoke all on public.grade_papers from anon;

-- ============================================================
-- ٣) وظايف الفيديو: البناء بيكمل على السيرفر حتى لو الصفحة اتقفلت
--    الحالة كلها في الجداول: خطوة = سلايد واحد (تعليق صوتي).
--    القفل (lease) بيمنع اتنين يشتغلوا على نفس الخطوة.
-- ============================================================

create table if not exists public.video_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  generation_id uuid references public.generations(id) on delete set null,
  title text,
  subject text,
  grade text,
  voice text not null default 'salma',
  status text not null default 'queued'
    check (status in ('queued', 'running', 'audio_ready', 'rendering', 'ready', 'failed', 'canceled')),
  progress int not null default 0,
  step_total int not null default 0,
  step_done int not null default 0,
  manifest jsonb not null default '[]'::jsonb,
  audio_path text,
  video_path text,
  duration_seconds int,
  byte_size bigint,
  error_message text,
  note text,
  lease_owner text,
  lease_until timestamptz,
  attempts int not null default 0,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.video_job_steps (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.video_jobs(id) on delete cascade,
  idx int not null,
  kind text not null default 'tts' check (kind in ('tts')),
  status text not null default 'pending' check (status in ('pending', 'running', 'done', 'failed', 'skipped')),
  text text,
  storage_path text,
  duration_ms int,
  attempts int not null default 0,
  error_message text,
  updated_at timestamptz not null default now(),
  unique (job_id, idx)
);

create index if not exists video_jobs_owner_idx on public.video_jobs (owner_id, created_at desc);
create index if not exists video_jobs_queue_idx on public.video_jobs (status, lease_until);
create index if not exists video_job_steps_job_idx on public.video_job_steps (job_id, idx);

alter table public.video_jobs enable row level security;
alter table public.video_job_steps enable row level security;

drop policy if exists video_jobs_read on public.video_jobs;
create policy video_jobs_read on public.video_jobs
  for select to authenticated
  using (owner_id = auth.uid() or public.is_admin());

drop policy if exists video_jobs_insert on public.video_jobs;
create policy video_jobs_insert on public.video_jobs
  for insert to authenticated with check (owner_id = auth.uid());

drop policy if exists video_jobs_update on public.video_jobs;
create policy video_jobs_update on public.video_jobs
  for update to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists video_job_steps_read on public.video_job_steps;
create policy video_job_steps_read on public.video_job_steps
  for select to authenticated
  using (exists (select 1 from public.video_jobs j
                  where j.id = video_job_steps.job_id
                    and (j.owner_id = auth.uid() or public.is_admin())));

grant select, insert, update, delete on public.video_jobs to authenticated;
grant select, insert, update, delete on public.video_job_steps to authenticated;
revoke all on public.video_jobs from anon;
revoke all on public.video_job_steps from anon;

drop trigger if exists video_jobs_touch on public.video_jobs;
create trigger video_jobs_touch
before update on public.video_jobs
for each row execute function public.touch_updated_at();


-- هل الطلب جاي بـservice_role (الكروْن)؟ بيسمح للكروْن يكمّل وظايف من غير جلسة مستخدم
create or replace function public.afaq_is_service()
returns boolean
language plpgsql
stable
as $$
declare
  v text;
begin
  begin
    v := nullif(current_setting('request.jwt.claims', true), '')::json->>'role';
  exception when others then
    v := null;
  end;
  return coalesce(v, '') = 'service_role';
end;
$$;

-- القفل: بياخد الخطوة الجاهزة التالية، وبيرجّعها. لو فيه شغل شغّال
-- دلوقتي (lease ساري) بيرجّع busy — فمفيش خطوة بتتنفذ مرتين.
create or replace function public.video_job_claim(
  p_job_id uuid,
  p_token text,
  p_lease_seconds int default 60
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  j record;
  s record;
  v_lease int := greatest(15, least(coalesce(p_lease_seconds, 60), 300));
begin
  if auth.uid() is null and not public.afaq_is_service() then
    return jsonb_build_object('ok', false, 'reason', 'auth');
  end if;

  select * into j from public.video_jobs where id = p_job_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if not public.afaq_is_service() and j.owner_id <> auth.uid() and not public.is_admin() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  if j.status in ('ready', 'failed', 'canceled') then
    return jsonb_build_object('ok', true, 'done', true, 'status', j.status, 'progress', j.progress);
  end if;

  -- حد تاني شغّال دلوقتي؟
  if j.lease_until is not null and j.lease_until > now() and coalesce(j.lease_owner, '') <> coalesce(p_token, '') then
    return jsonb_build_object('ok', true, 'busy', true, 'status', j.status, 'progress', j.progress);
  end if;

  select * into s
    from public.video_job_steps
   where job_id = p_job_id
     and (status = 'pending' or (status = 'failed' and attempts < 3))
   order by idx asc
   limit 1
   for update skip locked;

  if not found then
    -- مفيش خطوات فاضلة: يبقى الدور على تركيب الفيديو
    update public.video_jobs
       set lease_owner = p_token,
           lease_until = now() + make_interval(secs => v_lease),
           attempts = attempts + 1
     where id = p_job_id;

    select * into j from public.video_jobs where id = p_job_id;
    return jsonb_build_object(
      'ok', true, 'render', true, 'status', j.status, 'progress', j.progress,
      'manifest', j.manifest, 'audio_path', j.audio_path, 'voice', j.voice,
      'title', j.title, 'subject', j.subject, 'grade', j.grade,
      'step_total', j.step_total, 'step_done', j.step_done
    );
  end if;

  update public.video_job_steps
     set status = 'running', attempts = attempts + 1, updated_at = now()
   where id = s.id;

  update public.video_jobs
     set lease_owner = p_token,
         lease_until = now() + make_interval(secs => v_lease),
         status = case when status = 'queued' then 'running' else status end,
         attempts = attempts + 1
   where id = p_job_id;

  return jsonb_build_object(
    'ok', true, 'busy', false, 'render', false,
    'step', jsonb_build_object('idx', s.idx, 'text', s.text, 'kind', s.kind),
    'progress', j.progress, 'status', j.status
  );
end;
$$;

-- خلصت خطوة: بنحفظ المسار والمدة وبنحرّر القفل
create or replace function public.video_job_step_done(
  p_job_id uuid,
  p_idx int,
  p_path text,
  p_duration_ms int default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  j record;
  v_done int;
  v_total int;
begin
  select * into j from public.video_jobs where id = p_job_id;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if not public.afaq_is_service() and j.owner_id <> auth.uid() and not public.is_admin() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;

  update public.video_job_steps
     set status = 'done', storage_path = p_path, duration_ms = p_duration_ms,
         error_message = null, updated_at = now()
   where job_id = p_job_id and idx = p_idx;

  select count(*) filter (where status = 'done'), count(*)
    into v_done, v_total
    from public.video_job_steps where job_id = p_job_id;

  update public.video_jobs
     set step_done = v_done,
         step_total = v_total,
         progress = least(85, 10 + (case when v_total > 0 then (v_done * 75) / v_total else 0 end)),
         lease_until = now(),
         status = 'running'
   where id = p_job_id;

  return jsonb_build_object('ok', true, 'step_done', v_done, 'step_total', v_total);
end;
$$;

create or replace function public.video_job_step_failed(
  p_job_id uuid,
  p_idx int,
  p_error text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  j record;
begin
  select * into j from public.video_jobs where id = p_job_id;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if not public.afaq_is_service() and j.owner_id <> auth.uid() and not public.is_admin() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;

  update public.video_job_steps
     set status = 'failed', error_message = left(coalesce(p_error, 'فشل'), 400), updated_at = now()
   where job_id = p_job_id and idx = p_idx;

  update public.video_jobs set lease_until = now() where id = p_job_id;

  return jsonb_build_object('ok', true);
end;
$$;

-- نهاية الوظيفة: ready / failed / audio_ready (لو مفيش ffmpeg على السيرفر)
create or replace function public.video_job_finish(
  p_job_id uuid,
  p_status text,
  p_video_path text default null,
  p_duration_seconds int default null,
  p_byte_size bigint default null,
  p_error text default null,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  j record;
begin
  select * into j from public.video_jobs where id = p_job_id;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if not public.afaq_is_service() and j.owner_id <> auth.uid() and not public.is_admin() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  if p_status not in ('ready', 'failed', 'audio_ready', 'canceled', 'rendering') then
    return jsonb_build_object('ok', false, 'reason', 'status');
  end if;

  update public.video_jobs
     set status = p_status,
         video_path = coalesce(p_video_path, video_path),
         duration_seconds = coalesce(p_duration_seconds, duration_seconds),
         byte_size = coalesce(p_byte_size, byte_size),
         error_message = p_error,
         note = coalesce(p_note, note),
         progress = case p_status when 'ready' then 100 when 'audio_ready' then 90 else progress end,
         lease_until = null,
         lease_owner = null,
         finished_at = case when p_status in ('ready', 'failed', 'canceled') then now() else finished_at end
   where id = p_job_id;

  return jsonb_build_object('ok', true, 'status', p_status);
end;
$$;

grant execute on function public.afaq_is_service() to anon, authenticated;
grant execute on function public.video_job_claim(uuid, text, int) to authenticated;
grant execute on function public.video_job_step_done(uuid, int, text, int) to authenticated;
grant execute on function public.video_job_step_failed(uuid, int, text) to authenticated;
grant execute on function public.video_job_finish(uuid, text, text, int, bigint, text, text) to authenticated;

-- ============================================================
-- ٤) عيّنات الأصوات: كل صوت بيتولد مرة واحدة وبيتخزن
-- ============================================================
create table if not exists public.voice_samples (
  voice text primary key,
  storage_path text not null,
  mime_type text,
  text text,
  created_at timestamptz not null default now()
);
alter table public.voice_samples enable row level security;
drop policy if exists voice_samples_read on public.voice_samples;
create policy voice_samples_read on public.voice_samples
  for select to authenticated using (true);
grant select on public.voice_samples to authenticated;
revoke all on public.voice_samples from anon;

notify pgrst, 'reload schema';

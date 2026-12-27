-- Divvy 데이터베이스 설정
-- Supabase > SQL Editor 에 전체를 붙여넣고 한 번 실행하세요.
-- 맨 아래 결과에 나오는 "초대코드"를 지인에게 알려주면 가입할 수 있습니다.
--
-- 보안 원칙: 테이블은 앱에서 직접 읽거나 쓸 수 없고, 아래 함수로만 접근합니다.
-- 배송 정보는 본인과 해당 총대에게만, 계좌는 해당 분철 참여자에게만 전달됩니다.

begin;

create table public.app_config (key text primary key, value text not null);
insert into public.app_config values
  ('invite_code', upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)));

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{4,20}$'),
  nickname text not null unique check (char_length(nickname) between 2 and 12),
  bias jsonb not null default '[]',
  created_at timestamptz not null default now()
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  seller uuid not null references public.profiles(id),
  title text not null check (char_length(title) between 2 and 60),
  group_name text not null check (char_length(group_name) between 1 and 30),
  content text not null default '' check (char_length(content) <= 500),
  items text[] not null default '{}',
  shipping text[] not null check (cardinality(shipping) > 0 and shipping <@ array['GS 반값택배','CU 반값택배']),
  photos text[] not null default '{}' check (cardinality(photos) <= 5),
  bank text not null check (char_length(bank) between 2 and 20),
  account_no text not null check (account_no ~ '^[0-9-]{8,25}$'),
  account_holder text not null check (char_length(account_holder) between 2 and 20),
  status text not null default 'open' check (status in ('open','done','cancelled')),
  views int not null default 0,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create table public.slots (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 20),
  price int not null check (price between 0 and 1000000),
  status text not null default 'open' check (status in ('open','reserved','closed')),
  sort int not null,
  unique (post_id, name)
);

create table public.joins (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  slot_id uuid not null references public.slots(id) on delete cascade,
  buyer uuid not null references public.profiles(id),
  -- active: 진행 중 / cancelled: 입금 전 취소 / voided: 입금 후 취소(환불 대화를 위해 채팅방 유지)
  status text not null default 'active' check (status in ('active','cancelled','voided')),
  has_left boolean not null default false,
  recipient text, phone text, store text, request text,
  consent_at timestamptz not null default now(),
  reported_at timestamptz,
  paid_at timestamptz,
  tracking text,
  shipped_at timestamptz,
  received_at timestamptz,
  created_at timestamptz not null default now()
);
-- 한 멤버 자리에는 진행 중인 참여가 하나만 존재할 수 있음
create unique index joins_one_active on public.joins(slot_id) where status = 'active';
create index on public.joins(post_id);
create index on public.joins(buyer);

create table public.messages (
  id bigint generated always as identity primary key,
  post_id uuid not null references public.posts(id) on delete cascade,
  sender uuid references public.profiles(id),
  kind text not null default 'text' check (kind in ('text','photo','system')),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index on public.messages(post_id, id);

create table public.bookmarks (
  user_id uuid references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  primary key (user_id, post_id)
);
create table public.reads (
  user_id uuid references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  last_id bigint not null default 0,
  primary key (user_id, post_id)
);

alter table public.app_config enable row level security;
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.slots enable row level security;
alter table public.joins enable row level security;
alter table public.messages enable row level security;
alter table public.bookmarks enable row level security;
alter table public.reads enable row level security;
revoke all on public.app_config, public.profiles, public.posts, public.slots, public.joins,
  public.messages, public.bookmarks, public.reads from anon, authenticated;

-- ───────── 내부 도우미 ─────────
create function public.is_member(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    exists (select 1 from public.posts where id = p and seller = auth.uid())
    or exists (select 1 from public.joins
               where post_id = p and buyer = auth.uid() and status in ('active','voided') and not has_left))
$$;

create function public.need_user() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception '로그인이 필요해요.';
  end if;
  return auth.uid();
end $$;

create function public.say(p uuid, txt text) returns void
language sql security definer set search_path = '' as $$
  insert into public.messages(post_id, kind, body) values (p, 'system', txt)
$$;

create function public.nick(u uuid) returns text
language sql stable security definer set search_path = '' as $$
  select nickname from public.profiles where id = u
$$;

create function public.post_json(p public.posts) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'title', p.title, 'group_name', p.group_name, 'content', p.content,
    'items', p.items, 'shipping', p.shipping, 'photos', p.photos, 'status', p.status,
    'views', p.views, 'created_at', p.created_at,
    'seller', p.seller, 'seller_nick', public.nick(p.seller),
    'seller_done', (select count(*) from public.posts x where x.seller = p.seller and x.status = 'done'),
    'bookmarks', (select count(*) from public.bookmarks b where b.post_id = p.id),
    'bookmarked', exists (select 1 from public.bookmarks b where b.post_id = p.id and b.user_id = auth.uid()),
    'member', public.is_member(p.id),
    'slots', (select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'price', s.price, 'status', s.status) order by s.sort)
              from public.slots s where s.post_id = p.id))
$$;

-- ───────── 가입 ─────────
create function public.check_signup(p_code text, p_handle text, p_nickname text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if upper(trim(p_code)) is distinct from (select value from public.app_config where key = 'invite_code') then
    raise exception '초대코드가 맞지 않아요.';
  end if;
  if exists (select 1 from public.profiles where handle = p_handle) then
    raise exception '이미 사용 중인 아이디예요.';
  end if;
  if exists (select 1 from public.profiles where nickname = p_nickname) then
    raise exception '이미 사용 중인 닉네임이에요.';
  end if;
end $$;

create function public.on_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.check_signup(new.raw_user_meta_data->>'invite', split_part(new.email, '@', 1),
                              new.raw_user_meta_data->>'nickname');
  insert into public.profiles(id, handle, nickname)
  values (new.id, split_part(new.email, '@', 1), new.raw_user_meta_data->>'nickname');
  return new;
end $$;
create trigger divvy_on_signup after insert on auth.users
  for each row execute function public.on_signup();

-- ───────── 프로필 ─────────
create function public.me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', id, 'handle', handle, 'nickname', nickname, 'bias', bias)
  from public.profiles where id = auth.uid()
$$;

create function public.set_bias(p_bias jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.need_user();
  if jsonb_typeof(p_bias) is distinct from 'array' or length(p_bias::text) > 5000 then raise exception '최애 정보를 저장하지 못했어요.'; end if;
  update public.profiles set bias = p_bias where id = auth.uid();
end $$;

-- ───────── 게시글 ─────────
create function public.posts_list() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.need_user();
  return coalesce((select jsonb_agg(public.post_json(p) order by p.created_at desc)
    from (select * from public.posts where status = 'open' or closed_at > now() - interval '30 days'
          order by created_at desc limit 200) x
    join public.posts p on p.id = x.id), '[]');
end $$;

create function public.post_get(p_post uuid, p_view boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.posts;
begin
  perform public.need_user();
  if p_view then update public.posts set views = views + 1 where id = p_post and seller <> auth.uid(); end if;
  select * into r from public.posts where id = p_post;
  if r.id is null then raise exception '게시글을 찾을 수 없어요.'; end if;
  return public.post_json(r);
end $$;

create function public.post_create(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user(); pid uuid; n int;
begin
  n := jsonb_array_length(coalesce(p->'slots', '[]'));
  if n < 1 or n > 30 then raise exception '모집할 멤버를 한 명 이상 남겨주세요.'; end if;
  if exists (select 1 from jsonb_array_elements_text(coalesce(p->'photos','[]')) t where t not like u::text || '/%') then
    raise exception '사진을 다시 올려주세요.';
  end if;
  insert into public.posts(seller, title, group_name, content, items, shipping, photos, bank, account_no, account_holder)
  values (u, trim(p->>'title'), trim(p->>'group_name'), coalesce(p->>'content',''),
    array(select left(jsonb_array_elements_text(coalesce(p->'items','[]')), 30) limit 20),
    array(select jsonb_array_elements_text(p->'shipping')),
    array(select jsonb_array_elements_text(coalesce(p->'photos','[]'))),
    trim(p->>'bank'), trim(p->>'account_no'), trim(p->>'account_holder'))
  returning id into pid;
  insert into public.slots(post_id, name, price, sort)
  select pid, trim(e->>'name'), (e->>'price')::int, i
  from jsonb_array_elements(p->'slots') with ordinality as t(e, i);
  perform public.say(pid, public.nick(u) || '님이 단톡방을 만들었어요');
  return pid;
exception
  when check_violation or not_null_violation then raise exception '입력한 내용을 다시 확인해 주세요.';
  when unique_violation then raise exception '같은 멤버가 두 번 들어 있어요.';
end $$;

create function public.toggle_bookmark(p_post uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin
  delete from public.bookmarks where user_id = u and post_id = p_post;
  if not found then insert into public.bookmarks values (u, p_post); end if;
end $$;

-- ───────── 참여 (선착순) ─────────
create function public.slot_join(p_slot uuid, p_recipient text, p_phone text, p_store text, p_request text, p_consent boolean)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user(); s public.slots; r public.posts;
begin
  if p_consent is not true then raise exception '개인정보 수집·이용에 동의해 주세요.'; end if;
  if char_length(trim(coalesce(p_recipient,''))) not between 2 and 20 then raise exception '받으시는 분 이름을 확인해 주세요.'; end if;
  if coalesce(p_phone,'') !~ '^01[0-9]-?[0-9]{3,4}-?[0-9]{4}$' then raise exception '휴대폰 번호를 확인해 주세요.'; end if;
  if char_length(trim(coalesce(p_store,''))) not between 2 and 40 then raise exception '편의점 지점명을 확인해 주세요.'; end if;

  -- 거래 완료/취소와 참여가 동시에 일어나지 않도록 게시글을 먼저 잠급니다.
  select p.* into r from public.posts p join public.slots x on x.post_id = p.id where x.id = p_slot for update of p;
  if r.id is null or r.status <> 'open' then raise exception '모집이 끝난 분철이에요.'; end if;
  if r.seller = u then raise exception '내가 올린 분철에는 참여할 수 없어요.'; end if;

  update public.slots set status = 'reserved' where id = p_slot and status = 'open' returning * into s;
  if s.id is null then raise exception '방금 다른 분이 먼저 참여했어요. 다른 멤버를 골라주세요.'; end if;

  insert into public.joins(post_id, slot_id, buyer, recipient, phone, store, request)
  values (s.post_id, s.id, u, trim(p_recipient), p_phone, trim(p_store), left(coalesce(p_request,''), 200));
  perform public.say(s.post_id, public.nick(u) || '님이 ' || s.name || ' 자리로 들어왔어요');
  return s.post_id;
end $$;

-- ───────── 채팅방 ─────────
create function public.rooms() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin
  -- 거래가 끝나고 30일이 지난 배송 정보는 지웁니다.
  update public.joins j set recipient = null, phone = null, store = null, request = null
  from public.posts p where p.id = j.post_id and p.closed_at < now() - interval '30 days' and j.phone is not null;
  return coalesce((select jsonb_agg(x.j order by x.at desc) from (
    select m.created_at as at, jsonb_build_object(
      'id', p.id, 'title', p.title, 'photo', p.photos[1], 'status', p.status, 'seller_nick', public.nick(p.seller),
      'is_seller', p.seller = u,
      'joined', (select count(*) from public.joins q where q.post_id = p.id and q.status = 'active'),
      'total', (select count(*) from public.slots s where s.post_id = p.id),
      'last', case when m.kind = 'photo' then '사진을 보냈어요' else m.body end, 'last_at', m.created_at,
      'unread', (select count(*) from public.messages n where n.post_id = p.id and n.sender is distinct from u
                 and n.id > coalesce((select last_id from public.reads where user_id = u and post_id = p.id), 0))) as j
    from public.posts p
    join lateral (select * from public.messages where post_id = p.id order by id desc limit 1) m on true
    where public.is_member(p.id)) x), '[]');
end $$;

create function public.room_get(p_post uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user(); r public.posts; top bigint;
begin
  if not public.is_member(p_post) then raise exception '이 채팅방에 들어갈 수 없어요.'; end if;
  select * into r from public.posts where id = p_post;
  select max(id) into top from public.messages where post_id = p_post;
  insert into public.reads values (u, p_post, coalesce(top, 0))
    on conflict (user_id, post_id) do update set last_id = excluded.last_id where public.reads.last_id < excluded.last_id;
  return public.post_json(r) || jsonb_build_object(
    'is_seller', r.seller = u,
    'account', jsonb_build_object('bank', r.bank, 'no', r.account_no, 'holder', r.account_holder),
    'joins', coalesce((select jsonb_agg(
        jsonb_build_object('id', j.id, 'buyer', j.buyer, 'nick', public.nick(j.buyer), 'slot', s.name, 'price', s.price,
          'status', j.status, 'reported_at', j.reported_at, 'paid_at', j.paid_at,
          'shipped_at', j.shipped_at, 'received_at', j.received_at)
        -- 배송 정보와 운송장은 본인과 총대에게만
        || case when u in (j.buyer, r.seller) then jsonb_build_object('recipient', j.recipient, 'phone', j.phone,
             'store', j.store, 'request', j.request, 'tracking', j.tracking) else '{}'::jsonb end
        order by j.created_at)
      from public.joins j join public.slots s on s.id = j.slot_id
      where j.post_id = p_post and j.status in ('active','voided') and not j.has_left), '[]'),
    'messages', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'sender', m.sender,
          'nick', public.nick(m.sender), 'kind', m.kind, 'body', m.body, 'at', m.created_at) order by m.id)
      from (select * from public.messages where post_id = p_post order by id desc limit 300) m), '[]'));
end $$;

create function public.message_send(p_post uuid, p_kind text, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin
  if not public.is_member(p_post) then raise exception '이 채팅방에 들어갈 수 없어요.'; end if;
  if p_kind not in ('text','photo') then raise exception '보낼 수 없는 메시지예요.'; end if;
  if p_kind = 'photo' and p_body not like p_post::text || '/%' then raise exception '사진을 다시 올려주세요.'; end if;
  if char_length(trim(coalesce(p_body,''))) not between 1 and 1000 then raise exception '메시지는 1,000자까지 보낼 수 있어요.'; end if;
  insert into public.messages(post_id, sender, kind, body) values (p_post, u, p_kind, trim(p_body));
end $$;

-- ───────── 거래 진행 ─────────
-- 참여 행을 잠그고 권한을 확인합니다. role: 'buyer' 또는 'seller'
create function public.lock_join(p_join uuid, p_role text) returns public.joins
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user(); j public.joins; r public.posts;
begin
  select p.* into r from public.posts p join public.joins x on x.post_id = p.id where x.id = p_join for update of p;
  select * into j from public.joins where id = p_join for update;
  if j.id is null or (case p_role when 'buyer' then j.buyer else r.seller end) <> u then raise exception '권한이 없어요.'; end if;
  if j.status <> 'active' or not (r.status = 'open' or (r.status = 'done' and p_role = 'buyer')) then raise exception '이미 끝난 거래예요.'; end if;
  return j;
end $$;

create function public.slot_name(s uuid) returns text
language sql stable security definer set search_path = '' as $$ select name from public.slots where id = s $$;

create function public.pay_report(p_join uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare j public.joins := public.lock_join(p_join, 'buyer');
begin
  if j.reported_at is not null or j.paid_at is not null then return; end if;
  update public.joins set reported_at = now() where id = j.id;
  perform public.say(j.post_id, public.nick(j.buyer) || '님이 ' || public.slot_name(j.slot_id) || ' 입금을 알렸어요');
end $$;

create function public.pay_confirm(p_join uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare j public.joins := public.lock_join(p_join, 'seller');
begin
  if j.paid_at is not null then return; end if;
  update public.joins set paid_at = now() where id = j.id;
  update public.slots set status = 'closed' where id = j.slot_id;
  perform public.say(j.post_id, public.nick(j.buyer) || '님의 ' || public.slot_name(j.slot_id) || ' 입금이 확인됐어요');
end $$;

create function public.set_tracking(p_join uuid, p_tracking text) returns void
language plpgsql security definer set search_path = '' as $$
declare j public.joins := public.lock_join(p_join, 'seller');
begin
  if j.paid_at is null then raise exception '입금을 먼저 확인해 주세요.'; end if;
  if coalesce(p_tracking,'') !~ '^[0-9-]{8,20}$' then raise exception '운송장 번호를 확인해 주세요.'; end if;
  update public.joins set tracking = p_tracking, shipped_at = coalesce(shipped_at, now()) where id = j.id;
  perform public.say(j.post_id, public.nick(j.buyer) || '님에게 운송장 번호가 등록됐어요');
end $$;

create function public.receive(p_join uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare j public.joins := public.lock_join(p_join, 'buyer');
begin
  if j.shipped_at is null then raise exception '아직 발송 전이에요.'; end if;
  if j.received_at is not null then return; end if;
  update public.joins set received_at = now() where id = j.id;
  perform public.say(j.post_id, public.nick(j.buyer) || '님이 배송을 받았어요');
end $$;

-- 참여 취소: 참여자는 입금 전까지만, 총대는 발송 전까지
create function public.join_cancel(p_join uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare j public.joins; mine boolean;
begin
  select buyer = auth.uid() into mine from public.joins where id = p_join;
  j := public.lock_join(p_join, case when mine then 'buyer' else 'seller' end);
  if mine and (j.reported_at is not null or j.paid_at is not null) then
    raise exception '입금을 알린 뒤에는 직접 취소할 수 없어요. 총대에게 취소와 환불을 요청해 주세요.';
  end if;
  if j.shipped_at is not null then raise exception '이미 발송한 참여는 취소할 수 없어요.'; end if;
  update public.joins set status = case when j.reported_at is null and j.paid_at is null then 'cancelled' else 'voided' end,
    recipient = null, phone = null, store = null, request = null where id = j.id;
  update public.slots set status = 'open' where id = j.slot_id;
  perform public.say(j.post_id, public.nick(j.buyer) || '님의 ' || public.slot_name(j.slot_id) || ' 참여가 취소됐어요');
end $$;

create function public.post_finish(p_post uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user(); r public.posts;
begin
  select * into r from public.posts where id = p_post for update;
  if r.id is null or r.seller <> u then raise exception '권한이 없어요.'; end if;
  if r.status <> 'open' then raise exception '이미 끝난 거래예요.'; end if;
  if p_status = 'done' then
    if not exists (select 1 from public.joins where post_id = p_post and status = 'active') then
      raise exception '참여자가 없어 완료할 수 없어요. 모집을 접으려면 거래 취소를 눌러주세요.';
    end if;
    if exists (select 1 from public.joins where post_id = p_post and status = 'active' and shipped_at is null) then
      raise exception '모든 참여자의 운송장을 등록한 뒤 완료할 수 있어요.';
    end if;
    update public.slots set status = 'closed' where post_id = p_post;
    perform public.say(p_post, '거래가 완료됐어요');
  elsif p_status = 'cancelled' then
    if exists (select 1 from public.joins where post_id = p_post and status = 'active' and shipped_at is not null) then
      raise exception '이미 발송한 참여가 있어 거래를 취소할 수 없어요.';
    end if;
    update public.joins set status = 'voided', recipient = null, phone = null, store = null, request = null
      where post_id = p_post and status = 'active';
    update public.slots set status = 'closed' where post_id = p_post;
    perform public.say(p_post, '총대가 거래를 취소했어요. 입금한 분은 이 방에서 환불을 확인해 주세요');
  else raise exception '알 수 없는 상태예요.';
  end if;
  update public.posts set status = p_status, closed_at = now() where id = p_post;
end $$;

create function public.room_leave(p_post uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user(); r public.posts;
begin
  select * into r from public.posts where id = p_post for update;
  if r.seller = u then raise exception '총대는 채팅방을 나갈 수 없어요.'; end if;
  if r.status = 'open' and exists (select 1 from public.joins where post_id = p_post and buyer = u and status = 'active') then
    raise exception '진행 중인 참여가 있어요. 참여를 먼저 취소해 주세요.';
  end if;
  if not public.is_member(p_post) then return; end if;
  update public.joins set has_left = true where post_id = p_post and buyer = u;
  perform public.say(p_post, public.nick(u) || '님이 나갔어요');
end $$;

-- ───────── 실행 권한 ─────────
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.check_signup(text,text,text) to anon, authenticated;
grant execute on function public.is_member(uuid), public.me(), public.set_bias(jsonb), public.posts_list(),
  public.post_get(uuid,boolean), public.post_create(jsonb), public.toggle_bookmark(uuid),
  public.slot_join(uuid,text,text,text,text,boolean), public.rooms(), public.room_get(uuid),
  public.message_send(uuid,text,text), public.pay_report(uuid), public.pay_confirm(uuid),
  public.set_tracking(uuid,text), public.receive(uuid), public.join_cancel(uuid),
  public.post_finish(uuid,text), public.room_leave(uuid) to authenticated;

-- ───────── 실시간 채팅 ─────────
grant select on public.messages to authenticated;
create policy "참여자만 메시지 읽기" on public.messages for select to authenticated using (public.is_member(post_id));
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- ───────── 사진 저장소 ─────────
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values
  ('photos', 'photos', true, 5242880, array['image/jpeg']),
  ('chat', 'chat', false, 5242880, array['image/jpeg']);
create policy "내 폴더에 게시글 사진 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "참여자만 채팅 사진 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "참여자만 채팅 사진 보기" on storage.objects for select to authenticated
  using (bucket_id = 'chat' and public.is_member(((storage.foldername(name))[1])::uuid));

commit;

select value as "초대코드" from public.app_config where key = 'invite_code';

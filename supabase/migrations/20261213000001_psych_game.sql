-- Psych! Group Party Game Schema for Supabase
-- Supports: Email + Google OAuth (auth.users), 10 players per room, 10 static {player} rounds, Realtime sync.

create schema if not exists private;

-- 1. Rooms
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name text not null default 'Group Room',
  host_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'lobby',
  current_round integer not null default 0,
  max_players integer not null default 10,
  total_rounds integer not null default 10,
  question_template text,
  target_player_id uuid,
  target_player_name text,
  answer_count integer not null default 0,
  vote_count integer not null default 0,
  round_started_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rooms_code_unique unique (code),
  constraint rooms_code_len check (char_length(code) between 4 and 8),
  constraint rooms_status_check check (status in ('lobby', 'answering', 'voting', 'reveal', 'finished')),
  constraint rooms_current_round_check check (current_round between 0 and 10),
  constraint rooms_max_players_check check (max_players = 10),
  constraint rooms_total_rounds_check check (total_rounds = 10)
);

create index if not exists rooms_host_id_idx on public.rooms (host_id);
create index if not exists rooms_code_idx on public.rooms (code);

-- 2. Room Players (capped at 10 per room)
create table if not exists public.room_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null,
  avatar_url text,
  score integer not null default 0,
  seat_order integer not null default 1,
  is_host boolean not null default false,
  joined_at timestamptz not null default now(),
  constraint room_players_room_user_unique unique (room_id, user_id),
  constraint room_players_display_name_len check (char_length(trim(display_name)) between 1 and 40),
  constraint room_players_seat_order_check check (seat_order between 1 and 10)
);

create index if not exists room_players_room_id_idx on public.room_players (room_id);
create index if not exists room_players_user_id_idx on public.room_players (user_id);

-- 3. Round Answers
create table if not exists public.room_answers (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  round_number integer not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  player_name text not null,
  answer_text text not null,
  created_at timestamptz not null default now(),
  constraint room_answers_unique_player_round unique (room_id, round_number, user_id),
  constraint room_answers_round_check check (round_number between 1 and 10),
  constraint room_answers_text_len check (char_length(trim(answer_text)) between 1 and 180)
);

create index if not exists room_answers_room_round_idx on public.room_answers (room_id, round_number);
create index if not exists room_answers_user_id_idx on public.room_answers (user_id);

-- 4. Round Votes
create table if not exists public.room_votes (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  round_number integer not null,
  voter_id uuid not null references auth.users (id) on delete cascade,
  answer_id uuid not null references public.room_answers (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint room_votes_unique_voter_round unique (room_id, round_number, voter_id),
  constraint room_votes_round_check check (round_number between 1 and 10)
);

create index if not exists room_votes_room_round_idx on public.room_votes (room_id, round_number);
create index if not exists room_votes_voter_id_idx on public.room_votes (voter_id);
create index if not exists room_votes_answer_id_idx on public.room_votes (answer_id);

-- 5. Private RLS helper (not exposed in public Data API)
create or replace function private.is_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.room_players rp
    where rp.room_id = p_room_id
      and rp.user_id = (select auth.uid())
  );
$$;

grant usage on schema private to authenticated;
revoke execute on function private.is_room_member(uuid) from public, anon;
grant execute on function private.is_room_member(uuid) to authenticated;

-- 6. Enable RLS + Policies
alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.room_answers enable row level security;
alter table public.room_votes enable row level security;

drop policy if exists rooms_select_members on public.rooms;
create policy rooms_select_members on public.rooms
  for select
  to authenticated
  using (
    host_id = (select auth.uid())
    or (select private.is_room_member(id))
  );

drop policy if exists room_players_select_members on public.room_players;
create policy room_players_select_members on public.room_players
  for select
  to authenticated
  using ((select private.is_room_member(room_id)));

-- Answers are only directly readable by their author, or by room members once revealed
drop policy if exists room_answers_select_policy on public.room_answers;
create policy room_answers_select_policy on public.room_answers
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (
      (select private.is_room_member(room_id))
      and exists (
        select 1
        from public.rooms r
        where r.id = room_id
          and r.status in ('reveal', 'finished')
      )
    )
  );

-- Votes are readable by the voter or by room members once revealed
drop policy if exists room_votes_select_policy on public.room_votes;
create policy room_votes_select_policy on public.room_votes
  for select
  to authenticated
  using (
    voter_id = (select auth.uid())
    or (
      (select private.is_room_member(room_id))
      and exists (
        select 1
        from public.rooms r
        where r.id = room_id
          and r.status in ('reveal', 'finished')
      )
    )
  );

grant select on public.rooms, public.room_players, public.room_answers, public.room_votes to authenticated;

-- 7. Realtime configuration (REPLICA IDENTITY FULL so DELETE filters work)
alter table public.rooms replica identity full;
alter table public.room_players replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'rooms'
  ) then
    alter publication supabase_realtime add table public.rooms;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'room_players'
  ) then
    alter publication supabase_realtime add table public.room_players;
  end if;
end $$;

-- 8. Game RPCs (atomic locking, 10-player cap, anonymous voting, scoring)

create or replace function public.create_room(
  p_name text default 'Group Room',
  p_display_name text default 'Player',
  p_avatar_url text default null
)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_code text;
  v_room public.rooms;
  v_clean_room_name text;
  v_clean_player_name text;
  v_attempts integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  v_clean_room_name := coalesce(nullif(left(trim(p_name), 48), ''), 'Group Room');
  v_clean_player_name := coalesce(nullif(left(trim(p_display_name), 40), ''), 'Host');

  loop
    v_attempts := v_attempts + 1;
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    exit when not exists (select 1 from public.rooms where code = v_code);
    if v_attempts > 10 then
      raise exception 'Could not allocate unique room code';
    end if;
  end loop;

  insert into public.rooms (code, name, host_id, status, current_round, max_players, total_rounds)
  values (v_code, v_clean_room_name, v_uid, 'lobby', 0, 10, 10)
  returning * into v_room;

  insert into public.room_players (room_id, user_id, display_name, avatar_url, score, seat_order, is_host)
  values (v_room.id, v_uid, v_clean_player_name, nullif(trim(coalesce(p_avatar_url, '')), ''), 0, 1, true);

  return v_room;
end;
$$;

create or replace function public.join_room_by_code(
  p_code text,
  p_display_name text default 'Player',
  p_avatar_url text default null
)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms;
  v_count integer;
  v_next_seat integer;
  v_clean_code text;
  v_clean_player_name text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  v_clean_code := upper(trim(coalesce(p_code, '')));
  if char_length(v_clean_code) < 4 then
    raise exception 'Enter a valid room code';
  end if;

  select * into v_room
  from public.rooms
  where code = v_clean_code
  for update;

  if not found then
    raise exception 'Room "%" was not found', v_clean_code;
  end if;

  v_clean_player_name := coalesce(nullif(left(trim(p_display_name), 40), ''), 'Player');

  -- Idempotent rejoin if player is already seated in this room
  if exists (
    select 1 from public.room_players
    where room_id = v_room.id and user_id = v_uid
  ) then
    update public.room_players
    set display_name = v_clean_player_name,
        avatar_url = coalesce(nullif(trim(coalesce(p_avatar_url, '')), ''), avatar_url)
    where room_id = v_room.id and user_id = v_uid;

    update public.rooms set updated_at = now() where id = v_room.id returning * into v_room;
    return v_room;
  end if;

  select count(*), coalesce(max(seat_order), 0) + 1
  into v_count, v_next_seat
  from public.room_players
  where room_id = v_room.id;

  if v_count >= v_room.max_players then
    raise exception 'Room is full (% / % players)', v_count, v_room.max_players;
  end if;

  insert into public.room_players (room_id, user_id, display_name, avatar_url, score, seat_order, is_host)
  values (
    v_room.id,
    v_uid,
    v_clean_player_name,
    nullif(trim(coalesce(p_avatar_url, '')), ''),
    0,
    least(v_next_seat, v_room.max_players),
    false
  );

  update public.rooms set updated_at = now() where id = v_room.id returning * into v_room;
  return v_room;
end;
$$;

create or replace function public.start_round(
  p_room_id uuid,
  p_round_number integer,
  p_question_template text,
  p_target_player_id uuid,
  p_target_player_name text
)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms;
  v_player_count integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'Room not found';
  end if;

  if v_room.host_id <> v_uid then
    raise exception 'Only the host can start the next round';
  end if;

  if p_round_number < 1 or p_round_number > v_room.total_rounds then
    raise exception 'Invalid round number';
  end if;

  select count(*) into v_player_count
  from public.room_players
  where room_id = p_room_id;

  if v_player_count < 2 then
    raise exception 'Need at least 2 players in the room to play';
  end if;

  delete from public.room_votes where room_id = p_room_id and round_number = p_round_number;
  delete from public.room_answers where room_id = p_room_id and round_number = p_round_number;

  update public.rooms
  set status = 'answering',
      current_round = p_round_number,
      question_template = p_question_template,
      target_player_id = p_target_player_id,
      target_player_name = p_target_player_name,
      answer_count = 0,
      vote_count = 0,
      round_started_at = now(),
      updated_at = now()
  where id = p_room_id
  returning * into v_room;

  return v_room;
end;
$$;

create or replace function public.submit_answer(
  p_room_id uuid,
  p_round_number integer,
  p_answer_text text
)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms;
  v_player public.room_players;
  v_clean_answer text;
  v_answer_count integer;
  v_player_count integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  v_clean_answer := trim(coalesce(p_answer_text, ''));
  if char_length(v_clean_answer) < 1 or char_length(v_clean_answer) > 180 then
    raise exception 'Answer must be between 1 and 180 characters';
  end if;

  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'Room not found';
  end if;

  if v_room.status <> 'answering' or v_room.current_round <> p_round_number then
    raise exception 'Round % is not accepting answers', p_round_number;
  end if;

  select * into v_player
  from public.room_players
  where room_id = p_room_id and user_id = v_uid;

  if not found then
    raise exception 'You are not seated in this room';
  end if;

  insert into public.room_answers (room_id, round_number, user_id, player_name, answer_text)
  values (p_room_id, p_round_number, v_uid, v_player.display_name, v_clean_answer)
  on conflict (room_id, round_number, user_id)
  do update set answer_text = excluded.answer_text, player_name = excluded.player_name;

  select count(*) into v_answer_count
  from public.room_answers
  where room_id = p_room_id and round_number = p_round_number;

  select count(*) into v_player_count
  from public.room_players
  where room_id = p_room_id;

  update public.rooms
  set answer_count = v_answer_count,
      status = case when v_answer_count >= v_player_count then 'voting' else 'answering' end,
      updated_at = now()
  where id = p_room_id
  returning * into v_room;

  return v_room;
end;
$$;

create or replace function private.finalize_round_scores(
  p_room_id uuid,
  p_round_number integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Award +100 points per vote received on each player's answer
  update public.room_players rp
  set score = rp.score + coalesce(v.pts, 0)
  from (
    select a.user_id, count(rv.id)::integer * 100 as pts
    from public.room_answers a
    left join public.room_votes rv
      on rv.answer_id = a.id
     and rv.room_id = a.room_id
     and rv.round_number = a.round_number
    where a.room_id = p_room_id
      and a.round_number = p_round_number
    group by a.user_id
  ) v
  where rp.room_id = p_room_id
    and rp.user_id = v.user_id;
end;
$$;

revoke execute on function private.finalize_round_scores(uuid, integer) from public, anon, authenticated;

create or replace function public.submit_vote(
  p_room_id uuid,
  p_round_number integer,
  p_answer_id uuid
)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms;
  v_answer public.room_answers;
  v_vote_count integer;
  v_eligible_voters integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'Room not found';
  end if;

  if v_room.status <> 'voting' or v_room.current_round <> p_round_number then
    raise exception 'Round % is not in voting phase', p_round_number;
  end if;

  if not exists (
    select 1 from public.room_players
    where room_id = p_room_id and user_id = v_uid
  ) then
    raise exception 'You are not seated in this room';
  end if;

  select * into v_answer
  from public.room_answers
  where id = p_answer_id
    and room_id = p_room_id
    and round_number = p_round_number;

  if not found then
    raise exception 'Answer not found for this round';
  end if;

  if v_answer.user_id = v_uid then
    raise exception 'You cannot vote for your own answer';
  end if;

  insert into public.room_votes (room_id, round_number, voter_id, answer_id)
  values (p_room_id, p_round_number, v_uid, p_answer_id)
  on conflict (room_id, round_number, voter_id)
  do update set answer_id = excluded.answer_id;

  select count(*) into v_vote_count
  from public.room_votes
  where room_id = p_room_id and round_number = p_round_number;

  -- Eligible voters are seated players who have at least one non-self answer to vote for
  select count(*) into v_eligible_voters
  from public.room_players rp
  where rp.room_id = p_room_id
    and exists (
      select 1 from public.room_answers a
      where a.room_id = p_room_id
        and a.round_number = p_round_number
        and a.user_id <> rp.user_id
    );

  if v_eligible_voters > 0 and v_vote_count >= v_eligible_voters then
    perform private.finalize_round_scores(p_room_id, p_round_number);
    update public.rooms
    set vote_count = v_vote_count,
        status = 'reveal',
        updated_at = now()
    where id = p_room_id
    returning * into v_room;
  else
    update public.rooms
    set vote_count = v_vote_count,
        updated_at = now()
    where id = p_room_id
    returning * into v_room;
  end if;

  return v_room;
end;
$$;

create or replace function public.advance_phase(
  p_room_id uuid,
  p_target_status text
)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'Room not found';
  end if;

  if v_room.host_id <> v_uid then
    raise exception 'Only the host can advance the game';
  end if;

  if p_target_status = 'voting' and v_room.status = 'answering' then
    if v_room.answer_count = 0 then
      raise exception 'Wait for at least one answer before starting voting';
    end if;
    update public.rooms
    set status = 'voting', updated_at = now()
    where id = p_room_id
    returning * into v_room;
  elsif p_target_status = 'reveal' and v_room.status = 'voting' then
    perform private.finalize_round_scores(p_room_id, v_room.current_round);
    update public.rooms
    set status = 'reveal', updated_at = now()
    where id = p_room_id
    returning * into v_room;
  elsif p_target_status = 'finished' and v_room.status = 'reveal' then
    update public.rooms
    set status = 'finished', updated_at = now()
    where id = p_room_id
    returning * into v_room;
  else
    raise exception 'Invalid transition from % to %', v_room.status, p_target_status;
  end if;

  return v_room;
end;
$$;

create or replace function public.reset_room(
  p_room_id uuid
)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'Room not found';
  end if;

  if v_room.host_id <> v_uid then
    raise exception 'Only the host can reset the room';
  end if;

  delete from public.room_votes where room_id = p_room_id;
  delete from public.room_answers where room_id = p_room_id;
  update public.room_players set score = 0 where room_id = p_room_id;

  update public.rooms
  set status = 'lobby',
      current_round = 0,
      question_template = null,
      target_player_id = null,
      target_player_name = null,
      answer_count = 0,
      vote_count = 0,
      round_started_at = null,
      updated_at = now()
  where id = p_room_id
  returning * into v_room;

  return v_room;
end;
$$;

create or replace function public.leave_room(
  p_room_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms;
  v_next_host uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    return true;
  end if;

  delete from public.room_players
  where room_id = p_room_id and user_id = v_uid;

  select user_id into v_next_host
  from public.room_players
  where room_id = p_room_id
  order by seat_order asc, joined_at asc
  limit 1;

  if v_next_host is null then
    delete from public.rooms where id = p_room_id;
  else
    if v_room.host_id = v_uid then
      update public.room_players set is_host = (user_id = v_next_host) where room_id = p_room_id;
      update public.rooms set host_id = v_next_host, updated_at = now() where id = p_room_id;
    else
      update public.rooms set updated_at = now() where id = p_room_id;
    end if;
  end if;

  return true;
end;
$$;

-- Anonymized ballot during voting; full author & vote reveal after reveal/finished
create or replace function public.get_round_ballot(
  p_room_id uuid
)
returns table (
  answer_id uuid,
  answer_text text,
  is_mine boolean,
  author_id uuid,
  author_name text,
  vote_count bigint,
  voted_by_me boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.room_players rp
    where rp.room_id = p_room_id and rp.user_id = v_uid
  ) then
    raise exception 'You are not seated in this room';
  end if;

  select * into v_room from public.rooms where id = p_room_id;
  if not found or v_room.current_round < 1 then
    return;
  end if;

  return query
  select
    a.id as answer_id,
    a.answer_text,
    (a.user_id = v_uid) as is_mine,
    case when v_room.status in ('reveal', 'finished') then a.user_id else null end as author_id,
    case when v_room.status in ('reveal', 'finished') then a.player_name else null end as author_name,
    case
      when v_room.status in ('reveal', 'finished')
        then (select count(*) from public.room_votes rv where rv.answer_id = a.id)
      else 0::bigint
    end as vote_count,
    exists (
      select 1 from public.room_votes rv
      where rv.answer_id = a.id and rv.voter_id = v_uid
    ) as voted_by_me
  from public.room_answers a
  where a.room_id = p_room_id
    and a.round_number = v_room.current_round
  order by
    case when v_room.status in ('reveal', 'finished')
      then (select count(*) from public.room_votes rv where rv.answer_id = a.id)
      else 0
    end desc,
    md5(a.id::text || p_room_id::text || v_room.current_round::text) asc;
end;
$$;

revoke execute on function public.create_room(text, text, text) from public, anon;
revoke execute on function public.join_room_by_code(text, text, text) from public, anon;
revoke execute on function public.start_round(uuid, integer, text, uuid, text) from public, anon;
revoke execute on function public.submit_answer(uuid, integer, text) from public, anon;
revoke execute on function public.submit_vote(uuid, integer, uuid) from public, anon;
revoke execute on function public.advance_phase(uuid, text) from public, anon;
revoke execute on function public.reset_room(uuid) from public, anon;
revoke execute on function public.leave_room(uuid) from public, anon;
revoke execute on function public.get_round_ballot(uuid) from public, anon;

grant execute on function public.create_room(text, text, text) to authenticated;
grant execute on function public.join_room_by_code(text, text, text) to authenticated;
grant execute on function public.start_round(uuid, integer, text, uuid, text) to authenticated;
grant execute on function public.submit_answer(uuid, integer, text) to authenticated;
grant execute on function public.submit_vote(uuid, integer, uuid) to authenticated;
grant execute on function public.advance_phase(uuid, text) to authenticated;
grant execute on function public.reset_room(uuid) to authenticated;
grant execute on function public.leave_room(uuid) to authenticated;
grant execute on function public.get_round_ballot(uuid) to authenticated;

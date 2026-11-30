-- 077: Portal do mecânico com PIN e sessão no banco (mesmo modelo do portal do cliente, migration 060).
-- Antes bastava digitar o celular de um mecânico para entrar como ele, e a sessão no aparelho não expirava.
-- Agora: PIN de 4 dígitos com hash bcrypt em tabela fechada, bloqueio após 5 erros (15 min),
-- sessão por token (expira com 180 dias sem uso) e reset pelo gestor.
-- Limite conhecido: o portal ainda carrega as tabelas pela chave pública (ver PENDENCIAS).

create table if not exists public.mechanic_portal_pins (
  employee_id uuid primary key references public.employees(id) on delete cascade,
  pin_hash text not null,
  failed_attempts int not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.mechanic_portal_pins enable row level security;
revoke all on public.mechanic_portal_pins from anon, authenticated;

create table if not exists public.mechanic_portal_sessions (
  token text primary key,
  employee_id uuid not null references public.employees(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists mechanic_portal_sessions_emp_idx on public.mechanic_portal_sessions(employee_id);
alter table public.mechanic_portal_sessions enable row level security;
revoke all on public.mechanic_portal_sessions from anon, authenticated;

-- Busca o mecânico pelo celular (só dígitos; aceita com ou sem o 55 dos dois lados). Devolve só o primeiro nome.
create or replace function public.mech_find_employee(p_phone text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare d text := regexp_replace(coalesce(p_phone,''), '\D', '', 'g'); e record;
begin
  if length(d) < 8 then return null; end if;
  select id, name into e from employees
   where regexp_replace(coalesce(phone,''), '\D', '', 'g') <> ''
     and (regexp_replace(coalesce(phone,''), '\D', '', 'g') in (d, '55' || d)
          or '55' || regexp_replace(coalesce(phone,''), '\D', '', 'g') = d)
   order by created_at limit 1;
  if e.id is null then return null; end if;
  return jsonb_build_object(
    'id', e.id,
    'name', split_part(trim(coalesce(e.name,'')), ' ', 1),
    'has_pin', exists(select 1 from mechanic_portal_pins where employee_id = e.id));
end $$;

create or replace function public._mech_new_session(p_employee_id uuid)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare tok text := encode(gen_random_bytes(32), 'hex');
begin
  insert into mechanic_portal_sessions(token, employee_id) values (tok, p_employee_id);
  return tok;
end $$;
revoke all on function public._mech_new_session(uuid) from public, anon, authenticated;

-- Cria o PIN (só se ainda não houver um) e já abre a sessão.
create or replace function public.mech_create_pin(p_employee_id uuid, p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  if coalesce(p_pin,'') !~ '^\d{4}$' then return jsonb_build_object('ok', false, 'error', 'formato'); end if;
  if not exists(select 1 from employees where id = p_employee_id) then return jsonb_build_object('ok', false, 'error', 'funcionario'); end if;
  insert into mechanic_portal_pins(employee_id, pin_hash) values (p_employee_id, crypt(p_pin, gen_salt('bf')))
  on conflict (employee_id) do nothing;
  get diagnostics n = row_count;
  if n = 0 then return jsonb_build_object('ok', false, 'error', 'existe'); end if;
  return jsonb_build_object('ok', true, 'token', _mech_new_session(p_employee_id));
end $$;

-- Confere o PIN. 5 erros seguidos bloqueiam por 15 minutos.
create or replace function public.mech_login(p_employee_id uuid, p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r mechanic_portal_pins;
begin
  select * into r from mechanic_portal_pins where employee_id = p_employee_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'sem_pin'); end if;
  if r.locked_until is not null and r.locked_until > now() then
    return jsonb_build_object('ok', false, 'error', 'bloqueado', 'until', r.locked_until);
  end if;
  if coalesce(p_pin,'') ~ '^\d{4}$' and r.pin_hash = crypt(p_pin, r.pin_hash) then
    update mechanic_portal_pins set failed_attempts = 0, locked_until = null where employee_id = p_employee_id;
    return jsonb_build_object('ok', true, 'token', _mech_new_session(p_employee_id));
  end if;
  if r.failed_attempts + 1 >= 5 then
    update mechanic_portal_pins set failed_attempts = 0, locked_until = now() + interval '15 minutes' where employee_id = p_employee_id;
    return jsonb_build_object('ok', false, 'error', 'bloqueado', 'until', now() + interval '15 minutes');
  end if;
  update mechanic_portal_pins set failed_attempts = r.failed_attempts + 1 where employee_id = p_employee_id;
  return jsonb_build_object('ok', false, 'error', 'pin', 'left', 5 - (r.failed_attempts + 1));
end $$;

-- Valida a sessão do aparelho e devolve o id do mecânico (null = sessão inválida ou expirada).
create or replace function public.mech_session(p_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare eid uuid;
begin
  delete from mechanic_portal_sessions where last_seen_at < now() - interval '180 days';
  update mechanic_portal_sessions set last_seen_at = now() where token = p_token returning employee_id into eid;
  return eid;
end $$;

create or replace function public.mech_logout(p_token text)
returns void language sql security definer set search_path = public as $$
  delete from mechanic_portal_sessions where token = p_token;
$$;

-- Reset pelo gestor (card do mecânico): apaga o PIN e encerra as sessões abertas.
create or replace function public.mech_reset_pin(p_employee_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from mechanic_portal_pins where employee_id = p_employee_id;
  delete from mechanic_portal_sessions where employee_id = p_employee_id;
end $$;

-- Quem já tem PIN (para o card do mecânico no app interno). Não expõe nada além disso.
create or replace function public.mech_pin_status()
returns setof uuid language sql security definer set search_path = public as $$
  select employee_id from mechanic_portal_pins;
$$;

grant execute on function public.mech_find_employee(text), public.mech_create_pin(uuid, text), public.mech_login(uuid, text),
  public.mech_session(text), public.mech_logout(text), public.mech_reset_pin(uuid), public.mech_pin_status() to anon, authenticated;

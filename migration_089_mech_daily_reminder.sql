-- Lembrete diário dos mecânicos: "Fim do dia: atualize o que você fez hoje".
-- 17h50 de Brasília (20h50 UTC; Brasil sem horário de verão), segunda a sexta, fora feriados nacionais.
-- Só para quem tem carro ativo (em serviço ou pausado) e não tem falta marcada no dia.
-- Envia pela edge function send-push (verify_jwt = false), uma chamada por mecânico.

create or replace function public.br_holiday(d date) returns boolean
language plpgsql immutable as $$
declare y int := extract(year from d); a int; b int; c int; dd int; e int; f int; g int; h int; i int; k int; l int; m int; easter date;
begin
  if to_char(d,'MM-DD') in ('01-01','04-21','05-01','09-07','10-12','11-02','11-15','11-20','12-25') then return true; end if;
  -- Páscoa (algoritmo de Meeus/Jones/Butcher)
  a := y % 19; b := y / 100; c := y % 100; dd := b / 4; e := b % 4; f := (b + 8) / 25; g := (b - f + 1) / 3;
  h := (19*a + b - dd - g + 15) % 30; i := c / 4; k := c % 4; l := (32 + 2*e + 2*i - h - k) % 7; m := (a + 11*h + 22*l) / 451;
  easter := make_date(y, (h + l - 7*m + 114) / 31, ((h + l - 7*m + 114) % 31) + 1);
  -- Carnaval (segunda e terça), Sexta-feira Santa, Corpus Christi
  return d in (easter - 48, easter - 47, easter - 2, easter + 60);
end $$;

-- p_test: envia só para esse funcionário, ignorando dia, feriado e regras (para teste).
-- p_dry: não envia; só devolve quem receberia.
create or replace function public.mech_daily_reminder(p_test uuid default null, p_dry boolean default false)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare today date := (now() at time zone 'America/Sao_Paulo')::date; r record; out jsonb := '[]'::jsonb;
begin
  if p_test is null and (extract(isodow from today) > 5 or br_holiday(today)) then
    return jsonb_build_object('skipped', today);
  end if;
  for r in
    select e.id, e.name from employees e
     where exists(select 1 from push_subscriptions p where p.employee_id = e.id)
       and (p_test is not null and e.id = p_test
         or p_test is null
            and coalesce((select data -> e.id::text ->> today::text from presenca where month_key = to_char(today,'YYYY-MM')), '') <> 'falta'
            and (e.working_vehicle_id is not null
              or e.division = 'finishing' and exists(select 1 from vehicles v where v.entered_at_finishing is not null and coalesce(v.status_finishing,'active') in ('active','paused'))
              or coalesce(e.division,'performance') <> 'finishing' and exists(select 1 from vehicles v
                   where coalesce(v.status,'') in ('active','paused')
                     and (v.employee_id = e.id or exists(select 1 from vehicle_mechanics m where m.vehicle_id = v.id and m.employee_id = e.id)))))
  loop
    if not p_dry then
      perform net.http_post(
        url := 'https://lchfmoeyzgbepunetuch.supabase.co/functions/v1/send-push',
        headers := jsonb_build_object('Content-Type','application/json'),
        body := jsonb_build_object('employeeId', r.id, 'title', 'Fim do dia', 'body', 'Atualize o que você fez hoje.', 'url', '/?portal=mecanico&lembrete=1'));
    end if;
    out := out || to_jsonb(r.name);
  end loop;
  return jsonb_build_object('day', today, 'dry', p_dry, 'to', out);
end $$;

revoke all on function public.mech_daily_reminder(uuid, boolean) from public, anon, authenticated;

select cron.unschedule('mech-daily-reminder') where exists(select 1 from cron.job where jobname = 'mech-daily-reminder');
select cron.schedule('mech-daily-reminder', '50 20 * * 1-5', 'select public.mech_daily_reminder()');

-- 083: o "carro em trabalho" do mecânico é limpo sozinho quando o carro é pausado, fica pronto,
-- é entregue ou tem a OS fechada. Performance limpa os mecânicos que não são da Finishing;
-- Finishing limpa os da Finishing. Vale para qualquer caminho (app, portal do mecânico, banco).
create or replace function public.clear_working_vehicle() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.status is distinct from old.status and new.status in ('paused','ready','delivered'))
     or (old.os_number is not null and new.os_number is null) then
    update employees set working_vehicle_id = null, working_since = null
     where working_vehicle_id = new.id and coalesce(division,'performance') <> 'finishing';
  end if;
  if (new.status_finishing is distinct from old.status_finishing and new.status_finishing in ('paused','ready','delivered'))
     or (old.os_number_finishing is not null and new.os_number_finishing is null) then
    update employees set working_vehicle_id = null, working_since = null
     where working_vehicle_id = new.id and division = 'finishing';
  end if;
  return new;
end $$;

drop trigger if exists vehicles_clear_working on vehicles;
create trigger vehicles_clear_working after update of status, status_finishing, os_number, os_number_finishing on vehicles
  for each row execute function public.clear_working_vehicle();

-- KM do carro por OS (Performance e Finishing). Vai para o histórico ao fechar e zera ao abrir/fechar OS.
alter table public.vehicles
  add column if not exists os_km integer,
  add column if not exists os_km_finishing integer;
alter table public.os_history add column if not exists os_km integer;

create or replace function public.os_history_fill_km() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.os_km is null and new.os_number is not null then
    if coalesce(new.division, 'performance') = 'finishing' then
      select v.os_km_finishing into new.os_km from vehicles v
       where v.id = new.vehicle_id and v.os_number_finishing = new.os_number;
    else
      select v.os_km into new.os_km from vehicles v
       where v.id = new.vehicle_id and v.os_number = new.os_number;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists os_history_fill_km on public.os_history;
create trigger os_history_fill_km before insert on public.os_history
  for each row execute function public.os_history_fill_km();

create or replace function public.vehicles_reset_km() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.os_number is distinct from old.os_number and (new.os_number is null or old.os_number is null) then
    new.os_km := null;
  end if;
  if new.os_number_finishing is distinct from old.os_number_finishing and (new.os_number_finishing is null or old.os_number_finishing is null) then
    new.os_km_finishing := null;
  end if;
  return new;
end $$;
drop trigger if exists vehicles_reset_km on public.vehicles;
create trigger vehicles_reset_km before update of os_number, os_number_finishing on public.vehicles
  for each row execute function public.vehicles_reset_km();

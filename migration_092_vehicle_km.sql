-- KM atual é dado do carro (vehicles.km), única no sistema. A OS só guarda no histórico a KM do carro no fechamento.
alter table public.vehicles
  add column if not exists km integer check (km between 0 and 9999999),
  add column if not exists km_at timestamptz,
  add column if not exists km_source text;

-- A tabela car_km (só a 330i) vira uma janela para o cadastro: car-connector e km-atual continuam iguais
update public.vehicles v set km = c.km, km_at = c.updated_at, km_source = c.source
  from public.car_km c where c.vehicle_id = v.id;
drop table public.car_km;
create view public.car_km with (security_invoker = true) as
  select id as vehicle_id, km, km_at as updated_at, km_source as source from public.vehicles;
revoke all on public.car_km from anon, authenticated;
grant select, update on public.car_km to service_role;

-- Aparelhos ainda na versão 2026.12.24.383 gravam os_km: repassa para a KM do carro
create or replace function public.vehicles_os_km_to_km() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.os_km is not null and new.os_km is distinct from old.os_km then
    new.km := new.os_km; new.km_at := now(); new.km_source := 'sistema';
  elsif new.os_km_finishing is not null and new.os_km_finishing is distinct from old.os_km_finishing then
    new.km := new.os_km_finishing; new.km_at := now(); new.km_source := 'sistema';
  end if;
  return new;
end $$;
drop trigger if exists vehicles_os_km_to_km on public.vehicles;
create trigger vehicles_os_km_to_km before update of os_km, os_km_finishing on public.vehicles
  for each row execute function public.vehicles_os_km_to_km();

-- Histórico: guarda a KM do carro se ela foi atualizada durante a OS (KM de visita antiga não entra)
create or replace function public.os_history_fill_km() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.os_km is null and new.os_number is not null then
    select v.km into new.os_km from vehicles v
     where v.id = new.vehicle_id and v.km_at >= new.entered_at
       and new.os_number = case when coalesce(new.division, 'performance') = 'finishing' then v.os_number_finishing else v.os_number end;
  end if;
  return new;
end $$;
notify pgrst, 'reload schema';

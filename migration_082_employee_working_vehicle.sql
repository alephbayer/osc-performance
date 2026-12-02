-- 082: "Carro em trabalho" de cada mecânico (o carro em que ele está mexendo agora).
-- Escolhido por botão no card do carro; aparece no topo da lista do mecânico. Apagar o carro limpa o campo.
alter table employees add column if not exists working_vehicle_id uuid references vehicles(id) on delete set null;
alter table employees add column if not exists working_since timestamptz;

-- Portal do mecânico: mech_load passa a devolver working_vehicle_id do mecânico e da equipe
-- (mesma função da 079, só com o campo novo; aplicado por replace sobre a definição atual).
do $m$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p where p.proname = 'mech_load';
  if position('working_vehicle_id' in d) = 0 then
    d := replace(d, '''specialty'', specialty)', '''specialty'', specialty, ''working_vehicle_id'', working_vehicle_id)');
    execute d;
  end if;
end $m$;

-- 074: ao abrir uma nova OS Performance, os mecânicos da OS anterior deixam de vir junto.
-- Remove do carro os mecânicos que não são da Finishing (os da Finishing ficam, pois a OS Finishing pode estar aberta)
-- e grava só o mecânico escolhido (também em vehicles.employee_id, usado como reserva quando não há vínculo).
-- O histórico não muda: os_history.mechanic_ids guarda quem trabalhou em cada OS fechada.
create or replace function public.open_vehicle_os(p_vehicle_id uuid, p_employee_id uuid, p_entered_at timestamp with time zone)
returns integer language plpgsql as $function$
declare
  v_os_number integer;
begin
  v_os_number := nextval('os_number_seq');

  update vehicles set
    os_number       = v_os_number,
    entered_at      = p_entered_at,
    delivered_at    = null,
    paused_at       = null,
    total_paused_ms = 0,
    status          = 'active',
    priority        = 'medium',
    photos          = '[]'::jsonb,
    notes           = '',
    checklist       = '[]'::jsonb,
    fuels           = '[]'::jsonb,
    tows            = '[]'::jsonb,
    fuel_cost       = 0,
    os_discount_pct = 0,
    sort_order      = 0,
    employee_id     = p_employee_id
  where id = p_vehicle_id;

  delete from vehicle_mechanics vm
   where vm.vehicle_id = p_vehicle_id
     and not exists (select 1 from employees e where e.id = vm.employee_id and e.division = 'finishing');

  if p_employee_id is not null then
    insert into vehicle_mechanics (vehicle_id, employee_id)
    values (p_vehicle_id, p_employee_id)
    on conflict (vehicle_id, employee_id) do nothing;
  end if;

  return v_os_number;
end;
$function$;

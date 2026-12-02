-- 080: correções da OS da Finishing.
-- 1) open_vehicle_os_finishing passa a gravar o mecânico escolhido em vehicle_mechanics (antes só ficava na tela e sumia ao recarregar).
--    Os mecânicos da Performance continuam no carro. A data de entrada já era parâmetro; o app passa a enviá-la.
-- 2) Remove a versão antiga de 1 argumento (sem uso; deixava a chamada ambígua).
-- (app) Acerto automático de peças da Finishing passa a ser por OS FD (source_key auto-parts-fd:<veículo>:<nº FD>, os_number = nº FD).
--    Antes era um por carro: ao fechar a OS FD o acerto era apagado ou sobrescrito na OS FD seguinte.
create or replace function public.open_vehicle_os_finishing(p_vehicle_id uuid, p_employee_id uuid default null, p_entered_at timestamp with time zone default now())
returns integer language plpgsql as $function$
declare
  v_os_number integer;
begin
  select nextval('os_number_finishing_seq') into v_os_number;

  update vehicles set
    os_number_finishing       = v_os_number,
    entered_at_finishing      = coalesce(p_entered_at, now()),
    status_finishing          = 'active',
    paused_at_finishing       = null,
    total_paused_ms_finishing = 0,
    photos_finishing          = '[]'::jsonb,
    notes_finishing           = '',
    checklist_finishing       = '[]'::jsonb,
    os_discount_pct_finishing = 0
  where id = p_vehicle_id;

  if p_employee_id is not null then
    insert into vehicle_mechanics (vehicle_id, employee_id)
    values (p_vehicle_id, p_employee_id)
    on conflict (vehicle_id, employee_id) do nothing;
  end if;

  return v_os_number;
end;
$function$;

drop function if exists public.open_vehicle_os_finishing(uuid);

-- Os acertos antigos (auto-parts:<veículo>) são convertidos pelo próprio app (useEffect do acerto automático),
-- para não duplicar enquanto houver aparelho com a versão anterior aberta.

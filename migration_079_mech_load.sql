-- 079: carga do portal do mecânico (?portal=mecanico) só com os dados dele, pela sessão (migration 077).
-- Antes o portal baixava o banco inteiro (clientes, pagamentos, estoque com custos) pela chave pública.
-- Devolve: o mecânico, os carros em que ele está (sem prontos/entregues), as tarefas desses carros
-- (sem valor por hora e desconto), os pedidos de peça desses carros (sem custo e markup), o nome do
-- cliente de cada carro e a lista de funcionários (id, nome, divisão, especialidade — sem telefone).
-- Carros: sem combustível, reboque, frete, peças importadas e desconto da OS (valores).
-- Os materiais das tarefas continuam com o custo: o portal regrava a lista inteira ao editar
-- e perderia o custo se ele não viesse (ver PENDENCIAS).
-- Limite conhecido: as tabelas seguem abertas à chave pública; isto tira o banco do aparelho, não fecha o banco.

create or replace function public.mech_load(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare eid uuid; vids uuid[];
begin
  delete from mechanic_portal_sessions where last_seen_at < now() - interval '180 days';
  update mechanic_portal_sessions set last_seen_at = now() where token = p_token returning employee_id into eid;
  if eid is null then return null; end if;

  select coalesce(array_agg(v.id), '{}') into vids from vehicles v
   where (exists(select 1 from vehicle_mechanics m where m.vehicle_id = v.id and m.employee_id = eid) or v.employee_id = eid)
     and coalesce(v.status, '') not in ('ready', 'delivered');

  return jsonb_build_object(
    'employee', (select jsonb_build_object('id', id, 'name', name, 'division', division, 'specialty', specialty) from employees where id = eid),
    'employees', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'division', division, 'specialty', specialty) order by created_at), '[]') from employees),
    'vehicles', (select coalesce(jsonb_agg(to_jsonb(v) - 'fuel_cost' - 'fuels' - 'tows' - 'freights' - 'import_parts' - 'os_discount_pct' - 'os_discount_pct_finishing' order by v.created_at), '[]') from vehicles v where v.id = any(vids)),
    'mechanics', (select coalesce(jsonb_agg(jsonb_build_object('vehicle_id', vehicle_id, 'employee_id', employee_id)), '[]') from vehicle_mechanics where vehicle_id = any(vids)),
    'owners', (select coalesce(jsonb_agg(jsonb_build_object('vehicle_id', o.vehicle_id, 'client_id', o.client_id)), '[]') from vehicle_owners o where o.vehicle_id = any(vids) and o.is_current),
    'clients', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name)), '[]') from clients c
                 where c.id in (select client_id from vehicles where id = any(vids)
                                union select client_id from vehicle_owners where vehicle_id = any(vids) and is_current)),
    'tasks', (select coalesce(jsonb_agg(to_jsonb(t) - 'rate_per_hour' - 'discount' - 'material_cost' order by t.created_at), '[]') from tasks t where t.vehicle_id = any(vids)),
    'purchase_orders', (select coalesce(jsonb_agg(to_jsonb(o) - 'cost_price' - 'markup_pct' - 'notes_admin' order by o.created_at desc), '[]') from purchase_orders o where o.vehicle_id = any(vids))
  );
end $$;

grant execute on function public.mech_load(text) to anon, authenticated;

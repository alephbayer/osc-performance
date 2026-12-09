-- Custo do serviço terceirizado: o que o profissional/empresa cobra da oficina (o valor ao cliente continua em hours × rate_per_hour).
-- Nulo = custo não lançado (OSs antigas). Só conta quando a tarefa é terceirizada e não é garantia.
-- Nunca vai para o cliente nem para o portal do mecânico: portal_load e mech_load cortam o campo da tarefa
-- e do retrato das OSs fechadas (tasks_snapshot guarda a tarefa no formato do app, chave outsourcedCost).
alter table public.tasks add column if not exists outsourced_cost numeric;

create or replace function public.strip_task_snapshot_cost(s jsonb)
 returns jsonb language sql immutable as $$
  select case when jsonb_typeof(s) = 'array'
    then coalesce((select jsonb_agg(case when jsonb_typeof(e) = 'object' then e - 'outsourcedCost' - 'outsourced_cost' else e end order by i)
                   from jsonb_array_elements(s) with ordinality x(e, i)), '[]'::jsonb)
    else s end
$$;

-- Ajusta as duas funções a partir da definição atual (troca pontual, falha se o trecho não existir)
do $mig$
declare d text; n text;
begin
  select pg_get_functiondef('public.portal_load(text)'::regprocedure) into d;
  n := replace(d, $x$'tasks', (select coalesce(jsonb_agg(t order by t.created_at), '[]') from tasks t$x$,
                  $x$'tasks', (select coalesce(jsonb_agg(to_jsonb(t) - 'outsourced_cost' order by t.created_at), '[]') from tasks t$x$);
  n := replace(n, $x$'os_history', (select coalesce(jsonb_agg(h order by h.delivered_at desc), '[]')$x$,
                  $x$'os_history', (select coalesce(jsonb_agg(to_jsonb(h) || jsonb_build_object('tasks_snapshot', strip_task_snapshot_cost(h.tasks_snapshot)) order by h.delivered_at desc), '[]')$x$);
  if n = d or position('strip_task_snapshot_cost' in n) = 0 or position($x$- 'outsourced_cost'$x$ in n) = 0 then
    raise exception 'portal_load: trecho esperado não encontrado';
  end if;
  execute n;

  select pg_get_functiondef('public.mech_load(text)'::regprocedure) into d;
  n := replace(d, $x$to_jsonb(t) - 'rate_per_hour' - 'discount' - 'material_cost'$x$,
                  $x$to_jsonb(t) - 'rate_per_hour' - 'discount' - 'material_cost' - 'outsourced_cost'$x$);
  if n = d then raise exception 'mech_load: trecho esperado não encontrado'; end if;
  execute n;
end $mig$;

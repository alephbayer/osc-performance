-- 084: OSs do histórico com tarefas sem valor de hora próprio (ratePerHour nulo) eram recalculadas
-- com a MO padrão ATUAL (PDF, card e financeiro), divergindo do total gravado no fechamento.
-- Grava no retrato a MO padrão vigente no fechamento: R$ 380 até 10/11/2026, R$ 420 a partir de 11/11/2026
-- (inferido dos totais gravados: 380 até a OS entregue em 09/11, 420 a partir de 13/11).
-- Backup do retrato anterior em os_history_snapshot_bkp_084 (apagar depois de conferido).

create table if not exists os_history_snapshot_bkp_084 as
  select id, tasks_snapshot, now() as backed_up_at from os_history
  where exists (select 1 from jsonb_array_elements(tasks_snapshot) t where t->'ratePerHour' is null or t->>'ratePerHour' is null);
alter table os_history_snapshot_bkp_084 enable row level security;

update os_history h set tasks_snapshot = (
  select jsonb_agg(case when t->>'ratePerHour' is null
      then t || jsonb_build_object('ratePerHour', case when h.delivered_at < '2026-11-11' then 380 else 420 end)
      else t end order by ord)
  from jsonb_array_elements(h.tasks_snapshot) with ordinality as x(t, ord))
where h.id in (select id from os_history_snapshot_bkp_084);

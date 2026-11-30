-- 078: autor da tarefa. Preenchido quando o mecânico cria a tarefa pelo portal (?portal=mecanico).
-- O portal só deixa o mecânico excluir ou mudar as horas das tarefas que ele mesmo criou.
-- Tarefas antigas e as criadas no app interno ficam com null (= do gestor).
alter table public.tasks add column if not exists created_by_employee_id uuid references public.employees(id) on delete set null;

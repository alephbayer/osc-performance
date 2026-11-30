-- Orçamento convertido direto em OS (sem passar por agendamento)
alter table public.quotes add column if not exists os_opened_at timestamptz;

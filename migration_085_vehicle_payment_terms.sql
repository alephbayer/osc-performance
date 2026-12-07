-- 085: condição de pagamento combinada da OS aberta (uma por veículo, vale para Performance + Finishing).
-- Formato: {"entry": número, "installments": [{"amount": número, "date": "AAAA-MM-DD"}], "note": texto visível ao cliente,
--           "setBy": perfil, "setAt": ISO}. Nulo = regra padrão (peças e terceirizados integrais + 50% da M.O.).
-- Limpa sozinha quando o veículo fica sem OS aberta (fechamento em supabase.js).
alter table public.vehicles add column if not exists payment_terms jsonb;

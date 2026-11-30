-- Orçamento com as despesas da OS: peças importadas, frete, reboque, combustível e desconto geral sobre a mão de obra
-- extras = { importParts:[], freights:[], tows:[], fuels:[], osDiscountPct: 0 }
alter table public.quotes add column if not exists extras jsonb not null default '{}'::jsonb;

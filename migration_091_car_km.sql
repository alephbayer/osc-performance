-- Migration 091: KM atual do carro acompanhado pelo car-connector (330i). Só a edge function (service role) lê e grava.
create table if not exists public.car_km (
  vehicle_id uuid primary key references public.vehicles(id) on delete cascade,
  km integer not null check (km between 90000 and 400000),
  updated_at timestamptz not null default now(),
  source text
);
alter table public.car_km enable row level security;
revoke all on public.car_km from anon, authenticated;

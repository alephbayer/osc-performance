-- Fotos da chave e da bateria no cadastro do veículo (registro interno; não vão para fotos da OS, linha do tempo nem portal do cliente)
alter table public.vehicles
  add column if not exists key_photo_url text,
  add column if not exists battery_photo_url text,
  add column if not exists battery_info text;

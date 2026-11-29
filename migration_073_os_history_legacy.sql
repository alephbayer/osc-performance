-- OSs importadas de sistemas antigos (ex.: Onmotor): origem e número antigo.
-- os_number fica nulo nessas OSs para não colidir com a numeração do app.
alter table os_history add column if not exists legacy_source text;
alter table os_history add column if not exists legacy_number text;

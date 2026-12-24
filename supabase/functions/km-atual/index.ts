// Endereço aberto, só leitura, para o widget do iPhone: devolve apenas a km atual e a data do ajuste (tabela car_km).
// Não identifica o carro e não recebe parâmetros. Quem grava a km é a ferramenta ajustar_km, do car-connector.
const VEHICLE_ID = "b361396c-e0e7-4ab9-bd28-39035940d151";
const BASE = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

Deno.serve(async (req: Request) => {
  if (req.method !== "GET") return json({ error: "method" }, 405);
  try {
    const res = await fetch(`${BASE}/rest/v1/car_km?select=km,updated_at&vehicle_id=eq.${VEHICLE_ID}`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
    });
    if (!res.ok) throw new Error(`leitura de car_km: ${res.status}`);
    const [r] = await res.json();
    if (!r) throw new Error("car_km sem linha");
    return json({ km: r.km, em: new Date(r.updated_at).toISOString() });
  } catch (e) {
    console.error((e as Error)?.message);
    return json({ error: "indisponivel" }, 503);
  }
});

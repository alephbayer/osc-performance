// Endereço aberto, só leitura, para o widget do iPhone: devolve apenas a km atual, a data do ajuste (tabela car_km)
// e o número e a situação da OS aberta (Performance). Não identifica o carro e não recebe parâmetros.
// Quem grava a km é a ferramenta ajustar_km, do car-connector.
const VEHICLE_ID = "b361396c-e0e7-4ab9-bd28-39035940d151";
const BASE = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const STATE: Record<string, string> = { active: "em serviço", paused: "pausada", ready: "pronta" };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

async function first(path: string) {
  const res = await fetch(`${BASE}/rest/v1/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
  if (!res.ok) throw new Error(`leitura: ${res.status}`);
  const [row] = await res.json();
  if (!row) throw new Error("sem linha");
  return row;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "GET") return json({ error: "method" }, 405);
  try {
    const [r, v] = await Promise.all([
      first(`car_km?select=km,updated_at&vehicle_id=eq.${VEHICLE_ID}`),
      first(`vehicles?select=status,os_number&id=eq.${VEHICLE_ID}`),
    ]);
    const state = STATE[v.status || "active"];
    const os = v.os_number != null && state ? { id: `OS-${String(v.os_number).padStart(3, "0")}`, state } : null;
    return json({ km: r.km, em: new Date(r.updated_at).toISOString(), os });
  } catch (e) {
    console.error((e as Error)?.message);
    return json({ error: "indisponivel" }, 503);
  }
});

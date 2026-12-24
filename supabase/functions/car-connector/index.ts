// Conector (MCP) de UM carro, para um projeto do claude.ai acompanhar o serviço. Só leitura, menos a KM atual (tabela car_km).
// Sem JWT: quem chama é o claude.ai. Autenticação pela chave no cabeçalho Authorization: Bearer <CAR_CONNECTOR_TOKEN>.
// Trocar ou revogar: mudar ou apagar o secret CAR_CONNECTOR_TOKEN (sem ele, nada é aceito).
// Limites: o carro é fixo aqui (nenhuma ferramenta recebe id de veículo), só há leitura (GET) no banco, fora ajustar_km,
// que grava apenas a linha deste carro em car_km, e a saída
// é montada campo a campo. Nunca devolver custo, markup, fornecedor, link de compra, custo de terceirizado,
// rascunho de aprovação, dados do cliente nem as fotos da chave e da bateria.
const VEHICLE_ID = "b361396c-e0e7-4ab9-bd28-39035940d151";
const BASE = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const MAX_IMG = 700_000; // bytes; foto maior volta só como link

type Row = Record<string, any>;
const arr = (x: unknown): Row[] => (Array.isArray(x) ? x : []);
const num = (x: unknown) => Number(x || 0) || 0;
const pct = (x: unknown) => parseFloat(String(x || 0).replace(",", ".")) || 0;
const r2 = (n: number) => Math.round(n * 100) / 100;
const sum = (l: Row[], f: (r: Row) => number) => l.reduce((s, r) => s + f(r), 0);

async function get(table: string, params: Record<string, string>): Promise<Row[]> {
  const res = await fetch(`${BASE}/rest/v1/${table}?${new URLSearchParams(params)}`, {
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
  });
  if (!res.ok) throw new Error(`leitura de ${table}: ${res.status}`);
  return await res.json();
}
const OWN = `eq.${VEHICLE_ID}`;

// ── KM atual: a única gravação deste conector ──
const kmOut = (r: Row) => ({ km: r.km, em: new Date(r.updated_at).toISOString(), origem: r.source || null });
async function readKm(): Promise<Row> {
  const [r] = await get("car_km", { select: "km,updated_at,source", vehicle_id: OWN });
  if (!r) throw new Error("car_km sem linha");
  return r;
}
async function adjustKm(a: Row) {
  const byStep = a.variacao !== undefined, value = byStep ? a.variacao : a.km;
  if (byStep === (a.km !== undefined) || !Number.isInteger(value)) throw new UserError("Informe variacao ou km, só um dos dois, em número inteiro.");
  if (byStep && (value === 0 || Math.abs(value) > 1000)) throw new UserError("A variação vai de 1 a 1.000 km, para mais ou para menos.");
  const source = String(a.origem || "chat").slice(0, 20);
  // Grava só se a km ainda for a que foi lida: dois toques ao mesmo tempo não se perdem.
  for (let i = 0; i < 4; i++) {
    const km = byStep ? (await readKm()).km : null, next = byStep ? km + value : value;
    if (next < 90000 || next > 400000) throw new UserError("A km fica entre 90.000 e 400.000.");
    const params = new URLSearchParams({ vehicle_id: OWN, select: "km,updated_at,source", ...(byStep ? { km: `eq.${km}` } : {}) });
    const res = await fetch(`${BASE}/rest/v1/car_km?${params}`, {
      method: "PATCH", body: JSON.stringify({ km: next, updated_at: new Date().toISOString(), source }),
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", Prefer: "return=representation" },
    });
    if (!res.ok) throw new Error(`gravação de car_km: ${res.status}`);
    const [r] = await res.json();
    if (r) return kmOut(r);
  }
  throw new UserError("A km mudou ao mesmo tempo em outro lugar. Tente de novo.");
}

// ── Mesmas contas do app (taskCost, isInternalTask, importFinal, openOsAccount em src/App.jsx). Mudou lá, mude aqui. ──
// O retrato da OS fechada usa camelCase; as tarefas abertas, snake_case.
const norm = (t: Row): Row => ({
  id: t.id, label: t.label || t.name || "", done: !!t.done, category: t.category || null, description: t.description || "",
  division: t.division || "performance", hours: num(t.hours), rate: t.ratePerHour ?? t.rate_per_hour ?? null,
  rateType: t.rateType || t.rate_type || "hour", discount: num(t.discount), warranty: !!t.warranty,
  outsourced: !!t.outsourced, internal: t.internal ?? null, materials: arr(t.materials), updates: arr(t.updates),
  completedAt: t.completedAt || t.completed_at || null,
});
const unitPrice = (m: Row) =>
  m.fromStock ? num(m.cost) : num(m.cost) * (1 + (m.markup != null ? num(m.markup) : m.quoteOnly ? 0 : 50) / 100);
function cost(t: Row, defRate: number) {
  const gross = t.hours * (t.rate != null ? num(t.rate) : defRate);
  const labor = t.warranty ? 0 : Math.max(0, gross - Math.min(t.discount, gross));
  const parts = sum(t.materials.filter((m: Row) => !m.noCharge), (m) => unitPrice(m) * Number(m.qty || 1));
  const freight = sum(t.materials, (m) => num(m.freight));
  return { labor, parts, freight, total: labor + parts + freight };
}
const isInternal = (t: Row) => {
  if (t.warranty) return false;
  if (typeof t.internal === "boolean") return t.internal;
  return !(t.hours > 0 || t.materials.some((m: Row) => (!m.noCharge && num(m.cost) > 0) || num(m.freight) > 0));
};
const importFinal = (p: Row) =>
  Math.max(0, num(p.amount) * num(p.rate) * (1 + num(p.taxPct) / 100) + num(p.extra) - num(p.discount));
const place = (x: Row) => [x.origin, x.destination].filter(Boolean).join(" > ") || null;
const extras = (v: Row) => [
  ...(num(v.fuel_cost) > 0 ? [{ tipo: "Combustível", detalhe: null, valor: r2(num(v.fuel_cost)) }] : []),
  ...arr(v.fuels).map((f) => ({ tipo: "Combustível", detalhe: f.date || null, valor: r2(num(f.value)) })),
  ...arr(v.tows).map((t) => ({ tipo: "Reboque", detalhe: place(t), valor: r2(num(t.value)) })),
  ...arr(v.freights).map((f) => ({ tipo: "Frete", detalhe: [place(f), f.description].filter(Boolean).join(" · ") || null, valor: r2(num(f.value)) })),
  ...arr(v.import_parts).map((p) => ({ tipo: "Peça importada", detalhe: `${p.name || "Peça"} · ${p.arrived ? "chegou" : "a caminho"}`, valor: r2(importFinal(p)) })),
].filter((x) => x.valor > 0);

const osLabel = (n: unknown, div: string) => (n == null ? null : `${div === "finishing" ? "FD" : "OS"}-${String(n).padStart(3, "0")}`);
const taskOut = (t: Row, rate: number) => {
  const c = cost(t, rate);
  return {
    servico: t.label, situacao: t.done ? "concluído" : "em aberto", concluido_em: t.done ? t.completedAt : null,
    categoria: t.category, descricao: t.description || null, garantia_sem_cobranca: t.warranty, terceirizado: t.outsourced,
    mao_de_obra: r2(c.labor), pecas: r2(c.parts), frete_das_pecas: r2(c.freight), total: r2(c.total),
    lista_de_pecas: t.materials.filter((m: Row) => m.name).map((m: Row) => ({
      nome: m.name, marca: m.brand || null, quantidade: Number(m.qty || 1), valor_unitario: m.noCharge ? 0 : r2(unitPrice(m)),
    })),
    atualizacoes: t.updates.map((u: Row) => ({ quando: u.at || null, autor: u.author || "Equipe", texto: u.text || "" })),
  };
};
const payOut = (p: Row) => ({ data: p.paid_at, valor: r2(num(p.amount)), forma: p.method || null, observacao: p.note || null });
const STATUS: Record<string, string> = { active: "Em serviço", paused: "Pausado", ready: "Pronto" };

const V_COLS = "id,plate,brand,model,year,color,engine,fuel_type,photo,photos,photos_finishing,notes,status,status_finishing," +
  "os_number,os_number_finishing,entered_at,entered_at_finishing,os_discount_pct,os_discount_pct_finishing," +
  "fuel_cost,fuels,tows,freights,import_parts,payment_terms";
const H_COLS = "id,os_number,division,entered_at,delivered_at,total_value,tasks_snapshot,os_discount_pct,discount_note," +
  "fuel_cost,fuels,tows,freights,import_parts,photos,legacy_source,legacy_number";
const P_COLS = "vehicle_id,amount,method,paid_at,note,division,os_history_id";

async function vehicle() {
  const [v] = await get("vehicles", { select: V_COLS, id: OWN });
  if (!v) throw new Error("veículo não encontrado");
  return v;
}
const history = () => get("os_history", { select: H_COLS, vehicle_id: OWN, order: "delivered_at.desc" });
const openTasks = async () =>
  (await get("tasks", { select: "id,label,done,category,description,division,hours,rate_per_hour,rate_type,discount,warranty,outsourced,internal,materials,updates,completed_at", vehicle_id: OWN, order: "created_at" })).map(norm);
const defaultRate = async () => num((await get("settings", { select: "default_rate", id: "eq.1" }))[0]?.default_rate);
async function payments(hist: Row[]) {
  const ids = hist.map((h) => h.id).join(",");
  return await get("payments", {
    select: P_COLS, order: "paid_at",
    ...(ids ? { or: `(vehicle_id.eq.${VEHICLE_ID},os_history_id.in.(${ids}))` } : { vehicle_id: OWN }),
  });
}

async function currentOs() {
  const [v, tasks, rate, hist] = await Promise.all([vehicle(), openTasks(), defaultRate(), history()]);
  const pays = (await payments(hist)).filter((p) => !p.os_history_id);
  const divs = ["performance", "finishing"].map((div) => {
    const fin = div === "finishing";
    const all = tasks.filter((t) => t.division === div);
    const entered = fin ? v.entered_at_finishing : v.entered_at;
    if (!entered && !all.length) return null;
    const ex = fin ? [] : extras(v);
    const costs = all.map((t) => cost(t, rate));
    const discount = sum(costs, (c) => c.labor) * pct(fin ? v.os_discount_pct_finishing : v.os_discount_pct) / 100;
    const total = r2(sum(costs, (c) => c.total) + sum(ex, (e) => e.valor) - discount);
    const mine = pays.filter((p) => (p.division || "performance") === div);
    const paid = r2(sum(mine, (p) => num(p.amount)));
    const shown = all.filter((t) => !isInternal(t)); // tarefa interna não aparece para o cliente
    return {
      divisao: fin ? "OSC Finishing Division" : "OSC Performance",
      os: osLabel(fin ? v.os_number_finishing : v.os_number, div), entrada: entered,
      situacao: STATUS[(fin ? v.status_finishing : v.status) || "active"] || null,
      servicos_concluidos: shown.filter((t) => t.done).length, servicos_total: shown.length,
      total, pago: paid, saldo: r2(total - paid), desconto_na_mao_de_obra: r2(discount),
      servicos: shown.map((t) => taskOut(t, rate)), despesas_adicionais: ex, pagamentos: mine.map(payOut),
    };
  }).filter(Boolean) as Row[];
  return { v, divs, hist };
}
const histHead = (h: Row) => ({
  os: h.os_number == null && h.legacy_number ? `${h.legacy_source === "onmotor" ? "Onmotor" : "Antiga"} ${h.legacy_number}` : osLabel(h.os_number, h.division || "performance"),
  divisao: h.division === "finishing" ? "OSC Finishing Division" : "OSC Performance",
  entrada: h.entered_at, entrega: h.delivered_at, total: r2(num(h.total_value)),
});
function photoList(v: Row, tasks: Row[], hist: Row[]) {
  const out: Row[] = [], seen = new Set<string>();
  const add = (list: unknown, origem: string, ts: Row[]) => arr(list).forEach((p: any) => {
    const url = typeof p === "string" ? p : p?.url;
    if (!url || seen.has(url)) return;
    seen.add(url);
    out.push({ numero: out.length + 1, origem, servico: ts.find((t) => t.id === p?.taskId && !isInternal(t))?.label || null, legenda: p?.caption || null, link: url });
  });
  if (v.photo) add([v.photo], "Capa do carro", []);
  add(v.photos, "OS atual, Performance", tasks);
  add(v.photos_finishing, "OS atual, Finishing", tasks);
  arr(v.freights).forEach((f) => add(f.photos, "Frete da OS atual", []));
  hist.forEach((h) => add(h.photos, histHead(h).os || "OS fechada", arr(h.tasks_snapshot).map(norm)));
  return out;
}
const photos = async () => {
  const [v, tasks, hist] = await Promise.all([vehicle(), openTasks(), history()]);
  return photoList(v, tasks, hist);
};

const noArgs = { type: "object", properties: {}, additionalProperties: false };
type Tool = { write?: boolean; title: string; description: string; inputSchema: Row; run: (a: Row) => Promise<unknown> };
const TOOLS: Record<string, Tool> = {
  resumo_do_carro: {
    title: "Resumo do carro", inputSchema: noArgs,
    description: "Dados do carro, situação de cada OS aberta (serviços concluídos e em aberto, total, pago, saldo), condição de pagamento combinada e quantas OSs já foram fechadas. Comece por aqui.",
    run: async () => {
      const { v, divs, hist } = await currentOs();
      const pt = v.payment_terms;
      return {
        carro: { marca: v.brand, modelo: v.model, ano: v.year, placa: v.plate, cor: v.color, motor: v.engine, combustivel: v.fuel_type },
        observacoes: v.notes || null,
        os_abertas: divs.map(({ servicos, despesas_adicionais: _d, pagamentos: _p, ...d }) => ({
          ...d, em_aberto: servicos.filter((s: Row) => s.situacao === "em aberto").map((s: Row) => s.servico),
          concluidos: servicos.filter((s: Row) => s.situacao === "concluído").map((s: Row) => s.servico),
        })),
        condicao_de_pagamento: pt && typeof pt === "object"
          ? { entrada: num(pt.entry), parcelas: arr(pt.installments).map((x) => ({ valor: num(x.amount), data: x.date })), observacao: pt.note || null } : null,
        os_fechadas: hist.length,
      };
    },
  },
  ler_km: {
    title: "KM atual", inputSchema: noArgs,
    description: "KM atual do carro, quando foi ajustada e por onde (widget, painel ou chat). Vale mais que qualquer cópia da km em outro lugar.",
    run: async () => kmOut(await readKm()),
  },
  ajustar_km: {
    write: true, title: "Ajustar a KM",
    description: "Muda a KM atual do carro, por variação (ex.: 100 ou -100) ou pelo valor lido no hodômetro. Só a KM muda. Devolve a km nova.",
    inputSchema: { type: "object", properties: {
      variacao: { type: "integer", minimum: -1000, maximum: 1000, description: "Quanto somar ou tirar, em km" },
      km: { type: "integer", minimum: 90000, maximum: 400000, description: "Valor do hodômetro, em km" },
      origem: { type: "string", enum: ["widget", "painel", "chat"], description: "Por onde veio o ajuste" },
    }, additionalProperties: false },
    run: adjustKm,
  },
  os_atual: {
    title: "OS atual", inputSchema: noArgs,
    description: "OS aberta em detalhe: cada serviço com situação, mão de obra, peças, valores, atualizações da equipe, despesas adicionais e pagamentos.",
    run: async () => ({ os_abertas: (await currentOs()).divs }),
  },
  historico: {
    title: "Histórico de OSs", inputSchema: noArgs,
    description: "Lista das OSs já fechadas deste carro, com datas, total e nomes dos serviços. Para valores e peças de uma delas, use detalhe_da_os.",
    run: async () => ({
      os_fechadas: (await history()).map((h) => ({ ...histHead(h), servicos: arr(h.tasks_snapshot).map(norm).filter((t) => !isInternal(t)).map((t) => t.label) })),
    }),
  },
  detalhe_da_os: {
    title: "Detalhe de uma OS fechada",
    description: "Detalhe de uma OS fechada deste carro, pelo número: serviços, peças, valores, despesas e pagamentos.",
    inputSchema: { type: "object", properties: { numero: { type: "integer", description: "Número da OS, só os dígitos. Ex.: 55" } }, required: ["numero"], additionalProperties: false },
    run: async (a) => {
      const n = Number(a.numero);
      if (!Number.isInteger(n)) throw new UserError("Informe o número da OS, só os dígitos.");
      const [hist, rate] = await Promise.all([history(), defaultRate()]);
      const found = hist.filter((h) => Number(h.os_number) === n || (h.legacy_number != null && String(h.legacy_number) === String(n)));
      if (!found.length) throw new UserError(`Este carro não tem OS fechada com o número ${n}. Use historico para ver as que existem; a OS aberta está em os_atual.`);
      const pays = await payments(hist);
      return {
        os: found.map((h) => {
          const mine = pays.filter((p) => p.os_history_id === h.id), paid = r2(sum(mine, (p) => num(p.amount)));
          return {
            ...histHead(h), pago_registrado: paid, saldo: r2(num(h.total_value) - paid),
            desconto_na_mao_de_obra_pct: pct(h.os_discount_pct), observacao_do_desconto: h.discount_note || null,
            servicos: arr(h.tasks_snapshot).map(norm).filter((t) => !isInternal(t)).map((t) => taskOut(t, rate)),
            despesas_adicionais: extras(h), pagamentos: mine.map(payOut),
          };
        }),
      };
    },
  },
  pecas: {
    title: "Pedidos e aprovações de peças", inputSchema: noArgs,
    description: "Pedidos de peças deste carro (pedido, a caminho, chegou) e as listas de peças enviadas para aprovação do cliente, com a decisão de cada item.",
    run: async () => {
      const [po, pa] = await Promise.all([
        get("purchase_orders", { select: "part_name,quantity,status,created_at,bought_at,received_at,consumed_at", vehicle_id: OWN, order: "created_at.desc" }),
        get("parts_approvals", { select: "status,note,sent_at,valid_until,decided_at,total_approved,items", vehicle_id: OWN, status: "in.(sent,decided)", order: "sent_at.desc" }),
      ]);
      return {
        pedidos: po.map((p) => ({
          peca: p.part_name, quantidade: p.quantity, situacao: p.status === "received" ? "chegou" : p.status === "bought" ? "a caminho" : "pedido",
          pedido_em: p.created_at, comprado_em: p.bought_at, chegou_em: p.received_at, usado_em: p.consumed_at,
        })),
        aprovacoes: pa.map((x) => ({
          situacao: x.status === "decided" ? "decidida" : "aguardando o cliente", enviada_em: x.sent_at, valida_ate: x.valid_until, decidida_em: x.decided_at,
          total_aprovado: x.total_approved == null ? null : num(x.total_approved), observacao: x.note || null,
          itens: arr(x.items).map((i) => ({ peca: i.name, marca: i.brand || null, quantidade: num(i.qty), total: r2(num(i.total)), decisao: i.decision === "approved" ? "aprovada" : i.decision === "rejected" ? "recusada" : null })),
        })),
      };
    },
  },
  pagamentos: {
    title: "Pagamentos", inputSchema: noArgs,
    description: "Todos os pagamentos registrados para este carro, da OS aberta e das fechadas.",
    run: async () => {
      const hist = await history();
      const list = await payments(hist);
      return {
        total_pago: r2(sum(list, (p) => num(p.amount))),
        pagamentos: list.map((p) => {
          const h = hist.find((x) => x.id === p.os_history_id);
          return { ...payOut(p), os: h ? histHead(h).os : "OS aberta" };
        }),
      };
    },
  },
  fotos: {
    title: "Lista de fotos", inputSchema: noArgs,
    description: "Lista numerada das fotos do serviço deste carro, com OS, serviço e link. Para ver a imagem, use ver_foto com o número.",
    run: async () => ({ fotos: await photos() }),
  },
  ver_foto: {
    title: "Ver uma foto",
    description: "Abre uma foto da lista de fotos, pelo número.",
    inputSchema: { type: "object", properties: { numero: { type: "integer", description: "Número da foto na ferramenta fotos" } }, required: ["numero"], additionalProperties: false },
    run: async (a) => {
      const p = (await photos()).find((x) => x.numero === Number(a.numero));
      if (!p) throw new UserError("Foto não encontrada. Use fotos para ver a lista.");
      const info = { type: "text", text: JSON.stringify(p) };
      if (!String(p.link).startsWith(`${BASE}/storage/v1/object/public/`)) return new Content([info]);
      const res = await fetch(p.link);
      const mime = (res.headers.get("content-type") || "").split(";")[0];
      const buf = res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
      if (!buf || buf.length > MAX_IMG || !/^image\/(jpeg|png|webp|gif)$/.test(mime)) return new Content([info, { type: "text", text: "Imagem indisponível por aqui; abra pelo link." }]);
      let bin = "";
      for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode(...buf.subarray(i, i + 8192));
      return new Content([info, { type: "image", data: btoa(bin), mimeType: mime }]);
    },
  },
};
class UserError extends Error {}
class Content { list: Row[]; constructor(list: Row[]) { this.list = list; } }

async function authorized(req: Request) {
  const secret = Deno.env.get("CAR_CONNECTOR_TOKEN") || "";
  if (secret.length < 32) return false; // sem chave (ou chave curta) nada é aceito
  const got = (req.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i)?.[1]?.trim() || "";
  const h = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([h(secret.trim()), h(got)]);
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers } });

const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
async function rpc(m: Row): Promise<Row | null> {
  if (!m || typeof m !== "object" || m.id === undefined || m.id === null) return null; // notificação: sem resposta
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id: m.id, result });
  const fail = (code: number, message: string) => ({ jsonrpc: "2.0", id: m.id, error: { code, message } });
  if (m.method === "initialize") {
    const asked = m.params?.protocolVersion;
    return ok({
      protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[1], capabilities: { tools: {} },
      serverInfo: { name: "osc-carro", title: "OSC Group: acompanhamento do carro", version: "1.1.0" },
      instructions: "Acompanhamento de um único carro na oficina OSC Group. Só leitura, menos a KM atual (ajustar_km). Os dados são lidos do sistema a cada consulta. Valores em reais; datas em UTC (a oficina fica em Brasília, UTC-3).",
    });
  }
  if (m.method === "ping") return ok({});
  if (m.method === "tools/list") {
    return ok({ tools: Object.entries(TOOLS).map(([name, { run: _r, write, ...t }]) => ({ name, ...t, annotations: { readOnlyHint: !write, destructiveHint: false, idempotentHint: !write, openWorldHint: false } })) });
  }
  if (m.method === "tools/call") {
    const name = String(m.params?.name || "");
    if (!Object.hasOwn(TOOLS, name)) return fail(-32602, "Ferramenta desconhecida");
    try {
      const out = await TOOLS[name].run(m.params?.arguments || {});
      return ok({ content: out instanceof Content ? out.list : [{ type: "text", text: JSON.stringify(out) }] });
    } catch (e) {
      if (!(e instanceof UserError)) console.error(name, (e as Error)?.message);
      return ok({ isError: true, content: [{ type: "text", text: e instanceof UserError ? e.message : "Não foi possível ler os dados agora. Tente de novo." }] });
    }
  }
  return fail(-32601, "Método não suportado");
}

Deno.serve(async (req: Request) => {
  if (!(await authorized(req))) return json({ error: "unauthorized" }, 401, { "WWW-Authenticate": "Bearer" });
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
  let body: any;
  try { body = await req.json(); } catch { return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido" } }, 400); }
  if (Array.isArray(body)) return json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Envie uma mensagem por vez" } }, 400);
  const out = await rpc(body);
  return out ? json(out) : new Response(null, { status: 202 });
});

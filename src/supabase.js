import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://lchfmoeyzgbepunetuch.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxjaGZtb2V5emdiZXB1bmV0dWNoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI3NzEzOTUsImV4cCI6MjA5ODM0NzM5NX0.2RTbc1Dd_VWGT56ak1T41HH2zGXCS6MDbnXe4EY3SYQ";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ── Realtime subscription ─────────────────────────────────────────────────────
// Calls onEvent({ table, eventType, record, old }) whenever DB changes
export function subscribeToChanges(onEvent) {
  const channel = supabase
    .channel("osc-realtime")
    .on("postgres_changes", { event: "*", schema: "public", table: "tasks" },
      (payload) => onEvent({ table: "tasks", ...payload }))
    .on("postgres_changes", { event: "*", schema: "public", table: "vehicles" },
      (payload) => onEvent({ table: "vehicles", ...payload }))
    .on("postgres_changes", { event: "*", schema: "public", table: "payments" },
      (payload) => onEvent({ table: "payments", ...payload }))
    .on("postgres_changes", { event: "*", schema: "public", table: "employees" },
      (payload) => onEvent({ table: "employees", ...payload }))
    .on("postgres_changes", { event: "*", schema: "public", table: "stock" },
      (payload) => onEvent({ table: "stock", ...payload }))
    .on("postgres_changes", { event: "*", schema: "public", table: "investments" },
      (payload) => onEvent({ table: "investments", ...payload }))
    .on("postgres_changes", { event: "*", schema: "public", table: "purchase_orders" },
      (payload) => onEvent({ table: "purchase_orders", ...payload }))
    .on("postgres_changes", { event: "*", schema: "public", table: "expenses" },
      (payload) => onEvent({ table: "expenses", ...payload }))
    .on("postgres_changes", { event: "*", schema: "public", table: "internal_transfers" },
      (payload) => onEvent({ table: "internal_transfers", ...payload }))
    .on("postgres_changes", { event: "*", schema: "public", table: "appointments" },
      (payload) => onEvent({ table: "appointments", ...payload }))
    .on("postgres_changes", { event: "*", schema: "public", table: "appointment_services" },
      (payload) => onEvent({ table: "appointment_services", ...payload }))
    .on("postgres_changes", { event: "*", schema: "public", table: "appointment_payments" },
      (payload) => onEvent({ table: "appointment_payments", ...payload }))
    .on("postgres_changes", { event: "*", schema: "public", table: "os_history" },
      (payload) => onEvent({ table: "os_history", ...payload }))
    .on("postgres_changes", { event: "*", schema: "public", table: "clients" },
      (payload) => onEvent({ table: "clients", ...payload }))
    .subscribe();
  return () => supabase.removeChannel(channel);
}

// ─── Image upload to Supabase Storage ────────────────────────────────────────
export async function uploadPhoto(file, folder = "misc") {
  const ext = file.name?.split(".").pop() || "jpg";
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabase.storage.from("photos").upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw error;
  const { data } = supabase.storage.from("photos").getPublicUrl(path);
  return data.publicUrl;
}

// Resize before upload to keep things fast & cheap
export async function resizeAndUpload(file, folder = "misc", maxW = 1000, quality = 0.78) {
  const resizedBlob = await resizeToBlob(file, maxW, quality);
  const ext = "jpg";
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabase.storage.from("photos").upload(path, resizedBlob, {
    cacheControl: "3600",
    contentType: "image/jpeg",
    upsert: false,
  });
  if (error) throw error;
  const { data } = supabase.storage.from("photos").getPublicUrl(path);
  return data.publicUrl;
}

function resizeToBlob(file, maxW, quality) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ─── Mappers: DB (snake_case) <-> App (camelCase) ────────────────────────────
const mapVehicleIn = (v) => ({
  id: v.id,
  employeeId: v.employee_id,         // legacy, kept for compat
  clientId: v.client_id,             // legacy, kept for compat
  model: v.model,
  plate: v.plate,
  color: v.color || '',
  year: v.year || null,
  photo: v.photo,
  photos: v.photos || [],
  brand: v.brand || '',
  blackPlate: !!v.black_plate,
  engine: v.engine || '',
  chassis: v.chassis || '',
  engineNumber: v.engine_number || '',
  keyPhotoUrl: v.key_photo_url || '',
  batteryPhotoUrl: v.battery_photo_url || '',
  batteryInfo: v.battery_info || '',
  osKm: v.os_km ?? null,
  osKmFinishing: v.os_km_finishing ?? null,
  fuelType: v.fuel_type || '',
  enteredAt: v.entered_at || null,
  deliveredAt: v.delivered_at || null,
  createdAt: v.created_at,
  osNumber: v.os_number || null,
  status: v.status || "active",
  pausedAt: v.paused_at || null,
  totalPausedMs: Number(v.total_paused_ms || 0),
  priority: v.priority || "medium",
  sortOrder: Number(v.sort_order || 0),
  urgent: v.urgent || false,
  fuelCost: Number(v.fuel_cost || 0),
  fuels: Array.isArray(v.fuels) ? v.fuels : (v.fuels ? JSON.parse(v.fuels) : []),
  checklist: Array.isArray(v.checklist) ? v.checklist : (v.checklist ? JSON.parse(v.checklist) : []),
  deliveryCheck: (v.delivery_check && typeof v.delivery_check==='object' && !Array.isArray(v.delivery_check)) ? v.delivery_check : {},
  osNumberFinishing:     v.os_number_finishing || null,
  enteredAtFinishing:    v.entered_at_finishing || null,
  statusFinishing:       v.status_finishing || 'active',
  pausedAtFinishing:     v.paused_at_finishing || null,
  totalPausedMsFinishing:Number(v.total_paused_ms_finishing || 0),
  photosFinishing:       Array.isArray(v.photos_finishing) ? v.photos_finishing : (v.photos_finishing ? JSON.parse(v.photos_finishing) : []),
  notesFinishing:        v.notes_finishing || '',
  checklistFinishing:    Array.isArray(v.checklist_finishing) ? v.checklist_finishing : (v.checklist_finishing ? JSON.parse(v.checklist_finishing) : []),
  osDiscountPctFinishing:Number(v.os_discount_pct_finishing || 0),
  paymentTerms: (v.payment_terms && typeof v.payment_terms === 'object') ? v.payment_terms : null,
  partsList: Array.isArray(v.parts_list) ? v.parts_list : (v.parts_list ? JSON.parse(v.parts_list) : []),
  partsListFinishing: Array.isArray(v.parts_list_finishing) ? v.parts_list_finishing : (v.parts_list_finishing ? JSON.parse(v.parts_list_finishing) : []),
  osDiscountPct: Number(v.os_discount_pct || 0),
  tows: Array.isArray(v.tows) ? v.tows : (v.tows ? JSON.parse(v.tows) : []),
  freights: Array.isArray(v.freights) ? v.freights : (v.freights ? JSON.parse(v.freights) : []),
  importParts: Array.isArray(v.import_parts) ? v.import_parts : [],
  notes: v.notes || '',
  // Finishing Division
  osNumberFinishing: v.os_number_finishing || null,
  enteredAtFinishing: v.entered_at_finishing || null,
  statusFinishing: v.status_finishing || 'active',
  pausedAtFinishing: v.paused_at_finishing || null,
  totalPausedMsFinishing: Number(v.total_paused_ms_finishing || 0),
  photosFinishing: Array.isArray(v.photos_finishing) ? v.photos_finishing : (v.photos_finishing ? JSON.parse(v.photos_finishing) : []),
  notesFinishing: v.notes_finishing || '',
  checklistFinishing: Array.isArray(v.checklist_finishing) ? v.checklist_finishing : (v.checklist_finishing ? JSON.parse(v.checklist_finishing) : []),
  osDiscountPctFinishing: Number(v.os_discount_pct_finishing || 0),
  paymentTerms: (v.payment_terms && typeof v.payment_terms === 'object') ? v.payment_terms : null,
  mechanicIds: [],    // hydrated separately after load
  currentClientId: v.client_id,      // convenience alias
});
const mapVehicleOut = (v) => ({
  employee_id: v.employeeId,
  client_id: v.clientId,
  model: v.model,
  plate: v.plate,
  color: v.color || '',
  year: v.year || null,
  photo: v.photo,
  photos: v.photos,
  entered_at: v.enteredAt || null,
  ...(v.brand ? { brand: v.brand } : {}),
  ...(v.blackPlate ? { black_plate: true } : {}),
  ...(v.engine ? { engine: v.engine } : {}),
  ...(v.chassis ? { chassis: v.chassis } : {}),
  ...(v.engineNumber ? { engine_number: v.engineNumber } : {}),
  ...(v.keyPhotoUrl ? { key_photo_url: v.keyPhotoUrl } : {}),
  ...(v.batteryPhotoUrl ? { battery_photo_url: v.batteryPhotoUrl } : {}),
  ...(v.batteryInfo ? { battery_info: v.batteryInfo } : {}),
  ...(v.fuelType ? { fuel_type: v.fuelType } : {}),
});
// Link público (?v=/?vh=): tarefas sem o custo do terceirizado (outsourced_cost) e retrato das OSs sem ele
const TASK_PUBLIC_COLS = "id,vehicle_id,label,done,hours,rate_per_hour,created_at,materials,completed_at,completed_by_employee_id,outsourced,discount,category,description,rate_type,division,warranty,updates,internal,featured,spec,spec_photos,created_by_employee_id";
const stripSnapCost = (h) => (h && Array.isArray(h.tasks_snapshot)
  ? { ...h, tasks_snapshot: h.tasks_snapshot.map(t => { if (!t || typeof t !== "object") return t; const { outsourcedCost, outsourced_cost, ...rest } = t; return rest; }) }
  : h);
const mapTaskIn = (t) => ({
  id: t.id,
  vehicleId: t.vehicle_id,
  label: t.label,
  done: t.done,
  materials: t.materials || [],
  hours: t.hours,
  ratePerHour: t.rate_per_hour,
  completedAt: t.completed_at,
  completedByEmployeeId: t.completed_by_employee_id || null,
  createdByEmployeeId: t.created_by_employee_id || null,
  outsourced: t.outsourced || false,
  outsourcedCost: t.outsourced_cost != null ? Number(t.outsourced_cost) : null,
  warranty: t.warranty || false,
  internal: typeof t.internal === 'boolean' ? t.internal : null,
  featured: !!t.featured,
  spec: t.spec && typeof t.spec === 'object' ? t.spec : null,
  specPhotos: Array.isArray(t.spec_photos) ? t.spec_photos : [],
  discount: Number(t.discount || 0),
  category: t.category || null,
  description: t.description || '',
  rateType: t.rate_type || 'hour',
  division: t.division || 'performance',
  updates: Array.isArray(t.updates) ? t.updates : [],
});
const mapTaskOut = (t) => ({
  vehicle_id: t.vehicleId,
  label: t.label,
  done: t.done,
  materials: t.materials || [],
  hours: t.hours,
  rate_per_hour: t.ratePerHour,
  completed_at: t.completedAt || null,
  category: t.category || null,
  division: t.division || 'performance',
  rate_type: t.rateType || 'hour',
  description: t.description || '',
  outsourced: t.outsourced || false,
  warranty: t.warranty || false,
  internal: typeof t.internal === 'boolean' ? t.internal : null,
  featured: !!t.featured,
  spec: t.spec || null,
  spec_photos: t.specPhotos || null,
  discount: Number(t.discount || 0),
  ...(t.createdByEmployeeId ? { created_by_employee_id: t.createdByEmployeeId } : {}),
  ...(t.outsourcedCost != null ? { outsourced_cost: t.outsourcedCost } : {}),
});
const mapStockIn = (s) => ({
  id: s.id,
  name: s.name,
  brand: s.brand,
  type: s.type,
  qty: s.qty,
  costPrice: s.cost_price,
  markup: s.markup,
  salePrice: s.sale_price,
  photo: s.photo,
  location: s.location || "",
  minQty: s.min_qty != null ? s.min_qty : 2,
  orderLink: s.order_link || "",
  notes: s.notes || "",
});
const mapStockOut = (s) => ({
  name: s.name,
  brand: s.brand,
  type: s.type,
  qty: s.qty,
  cost_price: s.costPrice,
  markup: s.markup,
  sale_price: s.salePrice,
  photo: s.photo,
  location: s.location || "",
  min_qty: s.minQty != null ? s.minQty : 2,
  notes: s.notes || null,
});

const mapPurchaseIn = (p) => ({
  id: p.id,
  stockId: p.stock_id,
  purchaseDate: p.purchase_date,
  supplier: p.supplier,
  qty: p.qty,
  unitCost: Number(p.unit_cost),
  totalCost: Number(p.total_cost),
  invoiceNumber: p.invoice_number,
});

const mapPaymentIn = (p) => ({
  id: p.id,
  vehicleId: p.vehicle_id,
  osHistoryId: p.os_history_id || null,
  amount: Number(p.amount),
  method: p.method,
  paidAt: p.paid_at,
  division: p.division || 'performance',
  note: p.note,
  groupId: p.group_id || null,
  saleId: p.sale_id || null,
});

// ─── Data API ─────────────────────────────────────────────────────────────────
export const db = {
  // Load everything at once
  async loadAll() {
    const [emp, cli, veh, tsk, stk, set, pay, pur, vmec, vown, osh] = await Promise.all([
      supabase.from("employees").select("*").order("created_at"),
      supabase.from("clients").select("*").order("created_at"),
      supabase.from("vehicles").select("*").order("created_at"),
      supabase.from("tasks").select("*").order("created_at"),
      supabase.from("stock").select("*").order("created_at"),
      supabase.from("settings").select("*").eq("id", 1).single(),
      supabase.from("payments").select("*").order("paid_at"),
      supabase.from("stock_purchases").select("*").order("purchase_date", { ascending: false }),
      supabase.from("vehicle_mechanics").select("*"),
      supabase.from("vehicle_owners").select("*").order("started_at"),
      supabase.from("os_history").select("*").order("delivered_at", { ascending: false }),
    ]);
    const mechMap = {};
    (vmec.data || []).forEach(r => {
      if (!mechMap[r.vehicle_id]) mechMap[r.vehicle_id] = [];
      mechMap[r.vehicle_id].push(r.employee_id);
    });
    const ownerMap = {};
    (vown.data || []).forEach(r => {
      if (r.is_current) ownerMap[r.vehicle_id] = r.client_id;
    });
    const vehicles = (veh.data || []).map(v => {
      const mapped = mapVehicleIn(v);
      mapped.mechanicIds = mechMap[v.id] || (v.employee_id ? [v.employee_id] : []);
      mapped.clientId = ownerMap[v.id] ?? v.client_id;
      mapped.currentClientId = mapped.clientId;
      return mapped;
    });
    return {
      employees: emp.data || [],
      clients: cli.data || [],
      vehicles,
      tasks: (tsk.data || []).map(mapTaskIn),
      stock: (stk.data || []).map(mapStockIn),
      defaultRate: set.data?.default_rate || 0,
      company: {
        name: set.data?.company_name || "OSC Performance",
        address: set.data?.company_address || "",
        phone: set.data?.company_phone || "",
        document: set.data?.company_document || "",
      },
      payments: (pay.data || []).map(mapPaymentIn),
      stockPurchases: (pur.data || []).map(mapPurchaseIn),
      vehicleOwners: vown.data || [],
      osHistory: osh.data || [],
    };
  },

  // Link público do veículo (?v= / ?vh=): carrega só o que esse veículo precisa,
  // nunca a lista de clientes, pagamentos ou estoque da oficina inteira.
  async loadPublicVehicle(vehicleId) {
    const empty = { vehicles: [], tasks: [], employees: [], clients: [], payments: [], osHistory: [], purchaseOrders: [], stock: [], defaultRate: 0 };
    const raw = String(vehicleId || "").toLowerCase();
    let veh = null;
    if (/^[0-9a-f-]{36}$/.test(raw)) {
      const { data, error } = await supabase.from("vehicles").select("*").eq("id", raw).maybeSingle();
      if (error) throw error;
      veh = data;
    } else if (/^[0-9a-f]{8}$/.test(raw)) {
      // link curto: 8 primeiros caracteres do id (só vale se apontar para um único veículo)
      const { data, error } = await supabase.from("vehicles").select("*")
        .gte("id", `${raw}-0000-0000-0000-000000000000`).lte("id", `${raw}-ffff-ffff-ffff-ffffffffffff`).limit(2);
      if (error) throw error;
      if ((data || []).length === 1) veh = data[0];
    }
    if (!veh) return empty;
    vehicleId = veh.id;
    const [vmec, vown, tsk, pay, osh, po, set] = await Promise.all([
      supabase.from("vehicle_mechanics").select("vehicle_id,employee_id").eq("vehicle_id", vehicleId),
      supabase.from("vehicle_owners").select("client_id,is_current").eq("vehicle_id", vehicleId).eq("is_current", true),
      supabase.from("tasks").select(TASK_PUBLIC_COLS).eq("vehicle_id", vehicleId).order("created_at"),
      supabase.from("payments").select("*").eq("vehicle_id", vehicleId).order("paid_at"),
      supabase.from("os_history").select("*").eq("vehicle_id", vehicleId).order("delivered_at", { ascending: false }),
      supabase.from("purchase_orders").select("id,vehicle_id,task_id,part_name,description,photo_url,quantity,status,created_at,ready_at,bought_at,received_at,consumed_at").eq("vehicle_id", vehicleId).order("created_at", { ascending: false }),
      supabase.from("settings").select("default_rate,company_name,company_address,company_phone,company_document").eq("id", 1).single(),
    ]);
    for (const r of [vmec, vown, tsk, pay, osh]) if (r.error) throw r.error;
    const vehicle = mapVehicleIn(veh);
    const mechIds = (vmec.data || []).map(r => r.employee_id);
    vehicle.mechanicIds = mechIds.length ? mechIds : (veh.employee_id ? [veh.employee_id] : []);
    vehicle.clientId = (vown.data || [])[0]?.client_id ?? veh.client_id;
    vehicle.currentClientId = vehicle.clientId;
    const tasks = (tsk.data || []).map(mapTaskIn);
    const empIds = [...new Set([...vehicle.mechanicIds, ...tasks.map(t => t.completedByEmployeeId)].filter(Boolean))];
    const purchaseOrders = (po.data || []).map(o => this._mapOrder(o));
    const partNames = [...(vehicle.partsList || []), ...(vehicle.partsListFinishing || [])].map(p => p?.name).filter(Boolean);
    const [emp, cli, stk] = await Promise.all([
      empIds.length ? supabase.from("employees").select("id,name,division").in("id", empIds) : { data: [] },
      vehicle.clientId ? supabase.from("clients").select("id,name").eq("id", vehicle.clientId) : { data: [] },
      partNames.length ? supabase.from("stock").select("name,photo").in("name", partNames) : { data: [] },
    ]);
    return {
      vehicles: [vehicle],
      tasks,
      employees: emp.data || [],
      clients: cli.data || [],
      payments: (pay.data || []).map(mapPaymentIn),
      osHistory: (osh.data || []).map(stripSnapCost),
      purchaseOrders,
      stock: (stk.data || []).map(s => ({ name: s.name, photo: s.photo || "" })),
      defaultRate: set.data?.default_rate || 0,
      company: { name: set.data?.company_name || "OSC Group", address: set.data?.company_address || "", phone: set.data?.company_phone || "", document: set.data?.company_document || "" },
    };
  },

  // Portal do cliente (?portal=cliente): PIN e sessão ficam no banco (migration 060);
  // a carga traz só os dados do cliente da sessão, nunca o banco inteiro.
  async _portalRpc(fn, args) {
    const { data, error } = await supabase.rpc(fn, args);
    if (error) throw error;
    return data;
  },
  portalFindClient(phone) { return this._portalRpc("portal_find_client", { p_phone: phone }); },
  portalCreatePin(clientId, pin) { return this._portalRpc("portal_create_pin", { p_client_id: clientId, p_pin: pin }); },
  portalLogin(clientId, pin) { return this._portalRpc("portal_login", { p_client_id: clientId, p_pin: pin }); },
  portalLogout(token) { return this._portalRpc("portal_logout", { p_token: token }); },
  portalDecideParts(token, id, decisions) { return this._portalRpc("portal_decide_parts", { p_token: token, p_id: id, p_decisions: decisions }); },

  // ── Aprovação de peças pelo cliente (carro em serviço) ──
  _mapPA(a) {
    return { id: a.id, vehicleId: a.vehicle_id, clientId: a.client_id, division: a.division || "performance", status: a.status,
      items: Array.isArray(a.items) ? a.items : [], note: a.note || "", validDays: a.valid_days || 3, validUntil: a.valid_until,
      createdBy: a.created_by || "", createdAt: a.created_at, sentAt: a.sent_at, decidedAt: a.decided_at,
      decidedMeta: a.decided_meta || null, totalApproved: a.total_approved != null ? Number(a.total_approved) : null, cancelledAt: a.cancelled_at };
  },
  async loadPartsApprovals() {
    const { data, error } = await supabase.from("parts_approvals").select("*").neq("status", "cancelled").order("created_at", { ascending: false }).limit(500);
    if (error) throw error;
    return (data || []).map(a => this._mapPA(a));
  },
  async savePartsApproval(a) {
    const row = { vehicle_id: a.vehicleId, client_id: a.clientId || null, division: a.division || "performance", status: a.status || "draft",
      items: a.items || [], note: a.note || "", valid_days: Math.max(1, Number(a.validDays) || 3), created_by: a.createdBy || null };
    const q = a.id ? supabase.from("parts_approvals").update(row).eq("id", a.id) : supabase.from("parts_approvals").insert(row);
    const { data, error } = await q.select().single();
    if (error) throw error;
    return this._mapPA(data);
  },
  async cancelPartsApproval(id) {
    const { data, error } = await supabase.from("parts_approvals").update({ status: "cancelled" }).eq("id", id).select().single();
    if (error) throw error;
    return this._mapPA(data);
  },
  async deletePartsApproval(id) {
    const { error } = await supabase.from("parts_approvals").delete().eq("id", id);
    if (error) throw error;
  },
  subscribePartsApprovals(cb) {
    const ch = supabase.channel("osc-parts-approvals").on("postgres_changes", { event: "*", schema: "public", table: "parts_approvals" }, () => cb()).subscribe();
    return () => supabase.removeChannel(ch);
  },
  portalResetPin(clientId) { return this._portalRpc("portal_reset_pin", { p_client_id: clientId }); },
  // Portal do mecânico (?portal=mecanico): PIN e sessão no banco (migration 077)
  mechFindEmployee(phone) { return this._portalRpc("mech_find_employee", { p_phone: phone }); },
  mechCreatePin(employeeId, pin) { return this._portalRpc("mech_create_pin", { p_employee_id: employeeId, p_pin: pin }); },
  mechLogin(employeeId, pin) { return this._portalRpc("mech_login", { p_employee_id: employeeId, p_pin: pin }); },
  mechSession(token) { return this._portalRpc("mech_session", { p_token: token }); },
  mechLogout(token) { return this._portalRpc("mech_logout", { p_token: token }); },
  mechResetPin(employeeId) { return this._portalRpc("mech_reset_pin", { p_employee_id: employeeId }); },
  async mechPinStatus() { return (await this._portalRpc("mech_pin_status", {})) || []; },
  // Carga do portal do mecânico (migration 079): só os carros dele, sem valores. null = sessão inválida.
  async loadMechanicPortal(token) {
    const d = await this._portalRpc("mech_load", { p_token: token });
    if (!d || !d.employee) return null;
    const mechMap = {};
    (d.mechanics || []).forEach(r => { (mechMap[r.vehicle_id] = mechMap[r.vehicle_id] || []).push(r.employee_id); });
    const ownerMap = {};
    (d.owners || []).forEach(r => { ownerMap[r.vehicle_id] = r.client_id; });
    const vehicles = (d.vehicles || []).map(v => {
      const m = mapVehicleIn(v);
      m.mechanicIds = mechMap[v.id] || (v.employee_id ? [v.employee_id] : []);
      m.clientId = ownerMap[v.id] ?? v.client_id;
      m.currentClientId = m.clientId;
      return m;
    });
    return {
      employee: d.employee,
      employees: d.employees || [],
      vehicles,
      clients: d.clients || [],
      tasks: (d.tasks || []).map(t => ({ ...mapTaskIn(t), createdAt: t.created_at })),
      purchaseOrders: (d.purchase_orders || []).map(o => this._mapOrder(o)),
    };
  },
  async loadClientPortal(token) {
    const d = await this._portalRpc("portal_load", { p_token: token });
    if (!d || !d.client) return null;
    const mechMap = {};
    (d.mechanics || []).forEach(r => { (mechMap[r.vehicle_id] = mechMap[r.vehicle_id] || []).push(r.employee_id); });
    const vehicles = (d.vehicles || []).map(v => {
      const m = mapVehicleIn(v);
      m.mechanicIds = mechMap[v.id] || (v.employee_id ? [v.employee_id] : []);
      m.clientId = d.client.id;
      m.currentClientId = d.client.id;
      return m;
    });
    return {
      client: d.client,
      vehicles,
      tasks: (d.tasks || []).map(mapTaskIn),
      employees: d.employees || [],
      payments: (d.payments || []).map(mapPaymentIn),
      osHistory: d.os_history || [],
      purchaseOrders: (d.purchase_orders || []).map(o => this._mapOrder(o)),
      appointments: this._mapAppointments(d.appointments, d.appointment_services, d.appointment_payments),
      quotes: (d.quotes || []).map(q => this._mapQuote(q)),
      clientCredits: (d.client_credits || []).map(r => ({ id: r.id, clientId: r.client_id, amount: Number(r.amount), note: r.note || "", createdAt: r.created_at, createdBy: r.created_by })),
      stock: d.stock || [],
      partsApprovals: (d.parts_approvals || []).map(a => ({ id: a.id, vehicleId: a.vehicle_id, division: a.division, status: a.status, note: a.note || "", sentAt: a.sent_at, validUntil: a.valid_until, decidedAt: a.decided_at, totalApproved: a.total_approved != null ? Number(a.total_approved) : null, items: a.items || [] })),
      defaultRate: Number(d.default_rate || 0),
      company: d.company || {},
    };
  },

  // Employees
  async addEmployee(name, phone, division="performance") {
    const { data, error } = await supabase.from("employees").insert({ name, phone, division }).select().single();
    if (error) throw error;
    return data;
  },
  async updateEmployee(id, patch) {
    const { error } = await supabase.from("employees").update(patch).eq("id", id);
    if (error) throw error;
  },
  async deleteEmployee(id) {
    const { error } = await supabase.from("employees").delete().eq("id", id);
    if (error) throw error;
  },

  // Clients
  async getClientRow(id) {
    const { data, error } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return data;
  },
  async addClient(name, phone, email="") {
    const { data, error } = await supabase.from("clients").insert({ name, phone, email }).select().single();
    if (error) throw error;
    return data;
  },
  async updateClient(id, patch) {
    const allowed = {};
    if ("name"  in patch) allowed.name  = patch.name;
    if ("phone" in patch) allowed.phone = patch.phone;
    if ("email" in patch) allowed.email = patch.email;
    const { error } = await supabase.from("clients").update(allowed).eq("id", id);
    if (error) throw error;
  },
  async deleteClient(id) {
    const { error } = await supabase.from("clients").delete().eq("id", id);
    if (error) throw error;
  },

  // Vehicles
  async addVehicle(v) {
    const { data, error } = await supabase.from("vehicles").insert(mapVehicleOut(v)).select().single();
    if (error) throw error;
    return mapVehicleIn(data);
  },

  // Open a new OS on an existing vehicle: generate OS number, set entered_at, assign mechanic
  async openNewOS(vehicleId, employeeId) {
    // Use Postgres to get next OS number via RPC or update
    // We update the vehicle with entered_at + reset fields, then get the new os_number via a DB function
    // Since we can't call nextval directly from JS, we insert a dummy and read back
    const enteredAt = new Date().toISOString();
    // Trick: set os_number to null first so the default nextval fires on update via a workaround —
    // actually we'll use a raw SQL RPC. Simpler: use upsert to trigger default.
    // Cleanest approach: update with os_number = nextval via SQL function call
    const { data, error } = await supabase.rpc("open_vehicle_os", {
      p_vehicle_id: vehicleId,
      p_employee_id: employeeId,
      p_entered_at: enteredAt,
    });
    if (error) throw error;
    return data; // returns the new os_number
  },

  async openNewOSFinishing(vehicleId, employeeId, enteredAtIso = null) {
    const enteredAt = enteredAtIso || new Date().toISOString();
    const { data, error } = await supabase.rpc("open_vehicle_os_finishing", {
      p_vehicle_id: vehicleId,
      p_employee_id: employeeId,
      p_entered_at: enteredAt,
    });
    if (error) throw error;
    return data; // returns the new os_number_finishing
  },

  // Maior KM já registrada em OSs fechadas do carro
  async lastKm(vehicleId) {
    const { data, error } = await supabase.from("os_history").select("os_km").eq("vehicle_id", vehicleId).not("os_km", "is", null).order("os_km", { ascending: false }).limit(1);
    if (error) throw error;
    return data?.[0]?.os_km ?? null;
  },
  async updateVehicle(id, patch) {
    const dbPatch = {};
    if ("employeeId"             in patch) dbPatch.employee_id              = patch.employeeId;
    if ("clientId"               in patch) dbPatch.client_id                = patch.clientId;
    if ("model"                  in patch) dbPatch.model                    = patch.model;
    if ("plate"                  in patch) dbPatch.plate                    = patch.plate;
    if ("color"                  in patch) dbPatch.color                    = patch.color;
    if ("year"                   in patch) dbPatch.year                     = patch.year;
    if ("brand"                  in patch) dbPatch.brand                    = patch.brand || null;
    if ("blackPlate"             in patch) dbPatch.black_plate              = !!patch.blackPlate;
    if ("engine"                 in patch) dbPatch.engine                   = patch.engine || null;
    if ("chassis"                in patch) dbPatch.chassis                  = patch.chassis || null;
    if ("engineNumber"           in patch) dbPatch.engine_number            = patch.engineNumber || null;
    if ("keyPhotoUrl"            in patch) dbPatch.key_photo_url            = patch.keyPhotoUrl || null;
    if ("batteryPhotoUrl"        in patch) dbPatch.battery_photo_url        = patch.batteryPhotoUrl || null;
    if ("batteryInfo"            in patch) dbPatch.battery_info             = patch.batteryInfo || null;
    if ("osKm"                   in patch) dbPatch.os_km                    = patch.osKm ?? null;
    if ("osKmFinishing"          in patch) dbPatch.os_km_finishing          = patch.osKmFinishing ?? null;
    if ("fuelType"               in patch) dbPatch.fuel_type                = patch.fuelType || null;
    if ("photo"                  in patch) dbPatch.photo                    = patch.photo;
    if ("photos"                 in patch) dbPatch.photos                   = patch.photos;
    if ("enteredAt"              in patch) dbPatch.entered_at               = patch.enteredAt;
    if ("deliveredAt"            in patch) dbPatch.delivered_at             = patch.deliveredAt;
    if ("status"                 in patch) dbPatch.status                   = patch.status;
    if ("priority"               in patch) dbPatch.priority                 = patch.priority;
    if ("sortOrder"              in patch) dbPatch.sort_order               = patch.sortOrder;
    if ("urgent"                 in patch) dbPatch.urgent                   = patch.urgent;
    if ("fuelCost"               in patch) dbPatch.fuel_cost                = patch.fuelCost;
    if ("fuels"                  in patch) dbPatch.fuels                    = patch.fuels;
    if ("tows"                   in patch) dbPatch.tows                     = patch.tows;
    if ("freights"               in patch) dbPatch.freights                 = patch.freights;
    if ("importParts"            in patch) dbPatch.import_parts             = patch.importParts;
    if ("notes"                  in patch) dbPatch.notes                    = patch.notes;
    if ("pausedAt"               in patch) dbPatch.paused_at                = patch.pausedAt;
    if ("totalPausedMs"          in patch) dbPatch.total_paused_ms          = patch.totalPausedMs;
    if ("osDiscountPct"          in patch) dbPatch.os_discount_pct          = patch.osDiscountPct;
    if ("checklist"              in patch) dbPatch.checklist                = patch.checklist;
    if ("partsList"              in patch) dbPatch.parts_list               = patch.partsList;
    if ("partsListFinishing"     in patch) dbPatch.parts_list_finishing     = patch.partsListFinishing;
    // Finishing fields
    if ("osNumberFinishing"       in patch) dbPatch.os_number_finishing      = patch.osNumberFinishing;
    if ("enteredAtFinishing"      in patch) dbPatch.entered_at_finishing     = patch.enteredAtFinishing;
    if ("statusFinishing"         in patch) dbPatch.status_finishing         = patch.statusFinishing;
    if ("pausedAtFinishing"       in patch) dbPatch.paused_at_finishing      = patch.pausedAtFinishing;
    if ("totalPausedMsFinishing"  in patch) dbPatch.total_paused_ms_finishing= patch.totalPausedMsFinishing;
    if ("photosFinishing"         in patch) dbPatch.photos_finishing         = patch.photosFinishing;
    if ("notesFinishing"          in patch) dbPatch.notes_finishing          = patch.notesFinishing;
    if ("checklistFinishing"      in patch) dbPatch.checklist_finishing      = patch.checklistFinishing;
    if ("deliveryCheck"           in patch) dbPatch.delivery_check           = patch.deliveryCheck;
    if ("osDiscountPctFinishing"  in patch) dbPatch.os_discount_pct_finishing= patch.osDiscountPctFinishing;
    if ("paymentTerms"            in patch) dbPatch.payment_terms            = patch.paymentTerms || null;
    const { error } = await supabase.from("vehicles").update(dbPatch).eq("id", id);
    if (error) throw error;
  },
  async deleteVehicle(id) {
    const { error } = await supabase.from("vehicles").delete().eq("id", id);
    if (error) throw error;
  },

  // Vehicle mechanics (multi-mechanic)
  async addVehicleMechanic(vehicleId, employeeId) {
    // Já vinculado (ex.: a abertura da OS gravou) não é erro
    const { error } = await supabase.from("vehicle_mechanics").upsert({ vehicle_id: vehicleId, employee_id: employeeId }, { onConflict: "vehicle_id,employee_id", ignoreDuplicates: true });
    if (error) throw error;
  },
  async removeVehicleMechanic(vehicleId, employeeId) {
    const { error } = await supabase.from("vehicle_mechanics").delete().eq("vehicle_id", vehicleId).eq("employee_id", employeeId);
    if (error) throw error;
  },

  // Vehicle owner transfer
  async transferVehicleOwner(vehicleId, newClientId) {
    await supabase.from("vehicle_owners")
      .update({ ended_at: new Date().toISOString(), is_current: false })
      .eq("vehicle_id", vehicleId).eq("is_current", true);
    const { error } = await supabase.from("vehicle_owners").insert({
      vehicle_id: vehicleId, client_id: newClientId,
      started_at: new Date().toISOString(), is_current: true,
    });
    if (error) throw error;
    await supabase.from("vehicles").update({ client_id: newClientId }).eq("id", vehicleId);
  },

  // Archive current OS to history and reset vehicle for next OS
  async archiveAndResetVehicle(vehicleId, historyRecord) {
    // 1) Save OS snapshot to os_history — try with photos first, fallback without
    let hData, hErr;
    const insertPayload = {
      vehicle_id: vehicleId,
      os_number: historyRecord.osNumber,
      client_id: historyRecord.clientId,
      mechanic_ids: historyRecord.mechanicIds,
      entered_at: historyRecord.enteredAt,
      delivered_at: historyRecord.deliveredAt,
      total_paused_ms: historyRecord.totalPausedMs || 0,
      tasks_snapshot: historyRecord.tasksSnapshot,
      fuel_cost: historyRecord.fuelCost || 0,
      fuels: historyRecord.fuels || [],
      tows: historyRecord.tows || [],
      freights: historyRecord.freights || [],
      import_parts: historyRecord.importParts || [],
      os_discount_pct: historyRecord.osDiscountPct || 0,
      total_value: historyRecord.totalValue || 0,
      photos: historyRecord.photos || [],
      delivery_check: historyRecord.deliveryCheck || {},
      delivery_check_pdf: historyRecord.deliveryCheckPdf || null,
      delivery_check_at: historyRecord.deliveryCheckAt || null,
    };
    ({ data: hData, error: hErr } = await supabase.from("os_history").insert(insertPayload).select("id").single());
    // If photos column doesn't exist yet, retry without it
    if (hErr && hErr.message && hErr.message.includes("photos")) {
      const { photos: _, ...payloadWithoutPhotos } = insertPayload;
      ({ data: hData, error: hErr } = await supabase.from("os_history").insert(payloadWithoutPhotos).select("id").single());
    }
    if (hErr) throw hErr;

    const osHistoryId = hData.id;

    // 2) Migrate existing vehicle payments to this OS history
    await supabase.from("payments")
      .update({ os_history_id: osHistoryId })
      .eq("vehicle_id", vehicleId)
      .is("os_history_id", null);

    // 3) Delete all current tasks for this vehicle
    await supabase.from("tasks").delete().eq("vehicle_id", vehicleId).eq("division", "performance");

    // 3) Reset vehicle: clear timers, os_number, status — keep model/plate/client/mechanics
    const { error: vErr } = await supabase.from("vehicles").update({
      entered_at: null,
      paused_at: null,
      total_paused_ms: 0,
      status: "active",
      os_number: null,
      priority: "medium",
      sort_order: 0,
      fuel_cost: 0,
      fuels: [],
      checklist: [],
      delivery_check: historyRecord.keepDeliveryCheck || {},
      parts_list: historyRecord.partsListKeep || [],
      photos: [],
      os_discount_pct: 0,
      tows: [],
      freights: [],
      import_parts: [],
      notes: '',
    }).eq("id", vehicleId);
    if (vErr) throw vErr;
    // Condição combinada vale enquanto houver OS aberta no carro
    await supabase.from("vehicles").update({ payment_terms: null }).eq("id", vehicleId).is("entered_at_finishing", null);
  },

  async archiveAndResetVehicleFinishing(vehicleId, historyRecord) {
    // 1) Save Finishing OS snapshot to os_history with division="finishing"
    let hData, hErr;
    const insertPayload = {
      vehicle_id: vehicleId,
      os_number: historyRecord.osNumber,
      client_id: historyRecord.clientId,
      mechanic_ids: historyRecord.mechanicIds,
      entered_at: historyRecord.enteredAt,
      delivered_at: historyRecord.deliveredAt,
      total_paused_ms: historyRecord.totalPausedMs || 0,
      tasks_snapshot: historyRecord.tasksSnapshot,
      fuel_cost: 0,
      fuels: [],
      tows: [],
      os_discount_pct: historyRecord.osDiscountPct || 0,
      total_value: historyRecord.totalValue || 0,
      division: "finishing",
      photos: historyRecord.photos || [],
      delivery_check: historyRecord.deliveryCheck || {},
      delivery_check_pdf: historyRecord.deliveryCheckPdf || null,
      delivery_check_at: historyRecord.deliveryCheckAt || null,
    };
    ({ data: hData, error: hErr } = await supabase.from("os_history").insert(insertPayload).select("id").single());
    if (hErr && hErr.message && hErr.message.includes("photos")) {
      const { photos: _, ...payloadWithoutPhotos } = insertPayload;
      ({ data: hData, error: hErr } = await supabase.from("os_history").insert(payloadWithoutPhotos).select("id").single());
    }
    if (hErr) throw hErr;

    const osHistoryId = hData.id;

    // 2) Migrate finishing payments to this OS history
    await supabase.from("payments")
      .update({ os_history_id: osHistoryId })
      .eq("vehicle_id", vehicleId)
      .eq("division", "finishing")
      .is("os_history_id", null);

    // 3) Delete finishing tasks for this vehicle
    await supabase.from("tasks").delete().eq("vehicle_id", vehicleId).eq("division", "finishing");

    // 4) Reset finishing fields on vehicle
    const { error: vErr } = await supabase.from("vehicles").update({
      os_number_finishing: null,
      entered_at_finishing: null,
      status_finishing: "active",
      paused_at_finishing: null,
      total_paused_ms_finishing: 0,
      photos_finishing: [],
      notes_finishing: "",
      checklist_finishing: [],
      delivery_check: historyRecord.keepDeliveryCheck || {},
      parts_list_finishing: historyRecord.partsListKeep || [],
      os_discount_pct_finishing: 0,
    }).eq("id", vehicleId);
    if (vErr) throw vErr;
    // Condição combinada vale enquanto houver OS aberta no carro
    await supabase.from("vehicles").update({ payment_terms: null }).eq("id", vehicleId).is("entered_at", null);
  },

  // Tasks
  async addTask(t) {
    const { data, error } = await supabase.from("tasks").insert(mapTaskOut(t)).select().single();
    if (error) throw error;
    return mapTaskIn(data);
  },
  async updateTask(id, patch) {
    const dbPatch = {};
    const map = { vehicleId:"vehicle_id", label:"label", done:"done", materials:"materials", hours:"hours", ratePerHour:"rate_per_hour", completedAt:"completed_at", completedByEmployeeId:"completed_by_employee_id", outsourced:"outsourced", outsourcedCost:"outsourced_cost", warranty:"warranty", internal:"internal", featured:"featured", spec:"spec", specPhotos:"spec_photos", discount:"discount", category:"category", description:"description", rateType:"rate_type", division:"division", updates:"updates" };
    Object.keys(patch).forEach((k) => { if (map[k]) dbPatch[map[k]] = patch[k]; });
    const { error } = await supabase.from("tasks").update(dbPatch).eq("id", id);
    if (error) throw error;
  },
  async deleteTask(id) {
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (error) throw error;
  },

  // Stock
  async addStock(s) {
    const { data, error } = await supabase.from("stock").insert(mapStockOut(s)).select().single();
    if (error) throw error;
    return mapStockIn(data);
  },
  // ── Consumo interno de estoque (por funcionário) ──
  async getStockUsage() {
    const { data, error } = await supabase.from("stock_usage").select("*").order("used_at", { ascending: false }).limit(2000);
    if (error) throw error; return data || [];
  },
  async addStockUsage(u) {
    const { data, error } = await supabase.from("stock_usage").insert([u]).select().single();
    if (error) throw error; return data;
  },
  async deleteStockUsage(id) {
    const { error } = await supabase.from("stock_usage").delete().eq("id", id);
    if (error) throw error;
  },
  async updateStock(id, patch) {
    const dbPatch = {};
    const map = { name:"name", brand:"brand", type:"type", qty:"qty", costPrice:"cost_price", markup:"markup", salePrice:"sale_price", photo:"photo", location:"location", minQty:"min_qty", orderLink:"order_link", notes:"notes" };
    Object.keys(patch).forEach((k) => { if (map[k]) dbPatch[map[k]] = patch[k]; });
    const { error } = await supabase.from("stock").update(dbPatch).eq("id", id);
    if (error) throw error;
  },
  async deleteStock(id) {
    const { error } = await supabase.from("stock").delete().eq("id", id);
    if (error) throw error;
  },

  // Stock purchases (immutable history once created)
  async addPurchase(p) {
    const { data, error } = await supabase.from("stock_purchases").insert({
      stock_id: p.stockId,
      purchase_date: p.purchaseDate,
      supplier: p.supplier,
      qty: p.qty,
      unit_cost: p.unitCost,
      total_cost: p.totalCost,
      invoice_number: p.invoiceNumber,
    }).select().single();
    if (error) throw error;
    return mapPurchaseIn(data);
  },
  async updatePurchase(id, patch) {
    const dbPatch = {};
    const map = { purchaseDate:"purchase_date", supplier:"supplier", qty:"qty", unitCost:"unit_cost", totalCost:"total_cost", invoiceNumber:"invoice_number" };
    Object.keys(patch).forEach((k) => { if (map[k]) dbPatch[map[k]] = patch[k]; });
    const { error } = await supabase.from("stock_purchases").update(dbPatch).eq("id", id);
    if (error) throw error;
  },
  async deletePurchase(id) {
    const { error } = await supabase.from("stock_purchases").delete().eq("id", id);
    if (error) throw error;
  },

  // Settings
  // Trava o valor/hora vigente nas tarefas que ainda usam o padrão (rate_per_hour nulo), antes de uma mudança da MO padrão
  async freezeTaskRates(rate) {
    const { data, error } = await supabase.from("tasks").update({ rate_per_hour: rate }).is("rate_per_hour", null).gt("hours", 0).select("id");
    if (error) throw error;
    return (data || []).map((r) => r.id);
  },
  async setDefaultRate(rate) {
    const { error } = await supabase.from("settings").update({ default_rate: rate }).eq("id", 1);
    if (error) throw error;
  },
  async setCompanyInfo(info) {
    const { error } = await supabase.from("settings").update({
      company_name: info.name,
      company_address: info.address,
      company_phone: info.phone,
      company_document: info.document,
    }).eq("id", 1);
    if (error) throw error;
  },

  // Payments
  async addPayment(p) {
    const { data, error } = await supabase.from("payments").insert({
      vehicle_id: p.vehicleId,
      os_history_id: p.osHistoryId || null,
      amount: p.amount,
      method: p.method,
      paid_at: p.paidAt,
      note: p.note || "",
      division: p.division || "performance",
      group_id: p.groupId || null,
      sale_id: p.saleId || null,
    }).select().single();
    if (error) throw error;
    return mapPaymentIn(data);
  },
  async deletePayment(id) {
    const { error } = await supabase.from("payments").delete().eq("id", id);
    if (error) throw error;
  },
  async updatePayment(id, patch) {
    const map = {};
    if (patch.amount   !== undefined) map.amount    = patch.amount;
    if (patch.method   !== undefined) map.method    = patch.method;
    if (patch.note     !== undefined) map.note      = patch.note;
    if (patch.paidAt   !== undefined) map.paid_at   = patch.paidAt;
    if (patch.division !== undefined) map.division  = patch.division;
    const { error } = await supabase.from("payments").update(map).eq("id", id);
    if (error) throw error;
  },
  // ─── Client Credits ──────────────────────────────────────────────────────────
  async getClientCredits() {
    const { data, error } = await supabase.from("client_credits").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return (data || []).map(r => ({ id: r.id, clientId: r.client_id, amount: Number(r.amount), note: r.note || "", createdAt: r.created_at, createdBy: r.created_by }));
  },
  async addClientCredit(clientId, amount, note = "", createdBy = "") {
    const { data, error } = await supabase.from("client_credits").insert({ client_id: clientId, amount, note, created_by: createdBy }).select("id").single();
    if (error) throw error;
    return data.id;
  },
  async deleteClientCredit(id) {
    const { error } = await supabase.from("client_credits").delete().eq("id", id);
    if (error) throw error;
  },
  // Migrate existing vehicle payments to a specific OS history record
  async migratePaymentsToHistory(vehicleId, osHistoryId) {
    const { error } = await supabase.from("payments")
      .update({ os_history_id: osHistoryId })
      .eq("vehicle_id", vehicleId)
      .is("os_history_id", null);
    if (error) throw error;
  },

  // ── Push Notifications ────────────────────────────────────────────────────
  async savePushSubscription(employeeId, subscription) {
    const { error } = await supabase.from("push_subscriptions").upsert({
      employee_id: employeeId,
      endpoint: subscription.endpoint,
      p256dh: btoa(String.fromCharCode(...new Uint8Array(subscription.getKey("p256dh")))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=/g,""),
      auth: btoa(String.fromCharCode(...new Uint8Array(subscription.getKey("auth")))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=/g,""),
    }, { onConflict: "endpoint" });
    if (error) throw error;
  },

  async saveAdminPushSubscription(role, subscription) {
    const { error } = await supabase.from("admin_push_subscriptions").upsert({
      role,
      endpoint: subscription.endpoint,
      p256dh: btoa(String.fromCharCode(...new Uint8Array(subscription.getKey("p256dh")))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=/g,""),
      auth: btoa(String.fromCharCode(...new Uint8Array(subscription.getKey("auth")))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=/g,""),
    }, { onConflict: "endpoint" });
    if (error) throw error;
  },

  // Quando o próprio gestor está logado e mexendo no sistema, não avisa os aparelhos dele
  // (os avisos de mecânico/cliente continuam chegando, pois vêm de outra sessão).
  async uploadConferenciaPdf(vehicleId, blob) {
    const path = `conferencia/${vehicleId}/${Date.now()}.pdf`;
    const { error } = await supabase.storage.from("photos").upload(path, blob, { contentType: "application/pdf", cacheControl: "31536000", upsert: false });
    if (error) throw error;
    return supabase.storage.from("photos").getPublicUrl(path).data.publicUrl;
  },

  async uploadPurchasePdf(vehicleId, file) {
    const path = `compras/${vehicleId}/${Date.now()}.pdf`;
    const { error } = await supabase.storage.from("photos").upload(path, file, { contentType: "application/pdf", cacheControl: "31536000", upsert: false });
    if (error) throw error;
    return supabase.storage.from("photos").getPublicUrl(path).data.publicUrl;
  },

  setAdminSession(active) { db._adminSession = !!active; },

  async sendPushToAdmins(title, body, url, force = false) {
    if (db._adminSession && !force) return;
    const { error } = await supabase.functions.invoke("send-push", {
      body: { adminAll: true, title, body, url },
    });
    if (error) console.warn("Admin push error:", error);
  },

  async saveClientPushSubscription(clientId, subscription) {
    const { error } = await supabase.from("client_push_subscriptions").upsert({
      client_id: clientId,
      endpoint: subscription.endpoint,
      p256dh: btoa(String.fromCharCode(...new Uint8Array(subscription.getKey("p256dh")))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=/g,""),
      auth: btoa(String.fromCharCode(...new Uint8Array(subscription.getKey("auth")))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=/g,""),
    }, { onConflict: "endpoint" });
    if (error) throw error;
  },

  async sendPushToClient(clientId, title, body, url) {
    const { error } = await supabase.functions.invoke("send-push", {
      body: { clientId, title, body, url },
    });
    if (error) console.warn("Client push error:", error);
  },

  async loadAllClientVehicleNotes() {
    const { data, error } = await supabase.from("client_vehicle_notes")
      .select("*").eq("resolved", false).order("created_at", { ascending: false });
    if (error) throw error;
    return (data||[]).map(n=>({id:n.id,vehicleId:n.vehicle_id,clientId:n.client_id,note:n.note,createdAt:n.created_at}));
  },

  async getClientVehicleNotes(vehicleId) {
    const { data, error } = await supabase.from("client_vehicle_notes")
      .select("*").eq("vehicle_id", vehicleId).order("created_at", { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async addClientVehicleNote(vehicleId, clientId, note) {
    const { data, error } = await supabase.from("client_vehicle_notes")
      .insert({ vehicle_id: vehicleId, client_id: clientId, note })
      .select().single();
    if (error) throw error;
    return data;
  },

  async deleteClientVehicleNote(id) {
    const { error } = await supabase.from("client_vehicle_notes").delete().eq("id", id);
    if (error) throw error;
  },

  async resolveClientVehicleNote(id) {
    const { error } = await supabase.from("client_vehicle_notes")
      .update({ resolved: true, resolved_at: new Date().toISOString() }).eq("id", id);
    if (error) throw error;
  },

  async removePushSubscription(endpoint) {
    const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
    if (error) throw error;
  },

  async sendPushToEmployee(employeeId, title, body, url) {
    const { error } = await supabase.functions.invoke("send-push", {
      body: { employeeId, title, body, url },
    });
    if (error) console.warn("Push send error:", error);
  },

  // ── Purchase Orders ───────────────────────────────────────────────────────
  _mapOrder(o) {
    return {
      id: o.id,
      vehicleId: o.vehicle_id,
      employeeId: o.employee_id,
      taskId: o.task_id,
      partName: o.part_name,
      description: o.description||"",
      photoUrl: o.photo_url||"",
      quantity: o.quantity||1,
      link: o.link||"",
      costPrice: o.cost_price!=null?Number(o.cost_price):null,
      markupPct: o.markup_pct!=null?Number(o.markup_pct):30,
      notesAdmin: o.notes_admin||"",
      status: o.status||"pending",
      createdAt: o.created_at,
      readyAt: o.ready_at,
      boughtAt: o.bought_at,
      receivedAt: o.received_at,
      consumedAt: o.consumed_at||null,
    };
  },
  async loadPurchaseOrders() {
    const { data, error } = await supabase.from("purchase_orders")
      .select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return (data||[]).map(o=>this._mapOrder(o));
  },
  async addPurchaseOrder(p) {
    const { data, error } = await supabase.from("purchase_orders").insert({
      vehicle_id: p.vehicleId,
      employee_id: p.employeeId||null,
      task_id: p.taskId||null,
      part_name: p.partName,
      description: p.description||"",
      photo_url: p.photoUrl||"",
      quantity: p.quantity||1,
      link: p.link||"",
      notes_admin: p.brand||"",
      cost_price: p.costPrice!=null?p.costPrice:null,
      status: p.status||"pending",
      ...(p.status==="ready_to_buy"?{ready_at:new Date().toISOString()}:{}),
    }).select().single();
    if (error) throw error;
    return this._mapOrder(data);
  },
  async updatePurchaseOrder(id, patch) {
    const map = {};
    if(patch.link!==undefined) map.link=patch.link;
    if(patch.costPrice!==undefined) map.cost_price=patch.costPrice;
    if(patch.brand!==undefined) map.notes_admin=patch.brand; // reuse notes_admin for brand
    if(patch.notesAdmin!==undefined) map.notes_admin=patch.notesAdmin;
    if(patch.consumedAt!==undefined) map.consumed_at=patch.consumedAt;
    if(patch.quantity!==undefined) map.quantity=patch.quantity;
    if(patch.status!==undefined) {
      map.status=patch.status;
      if(patch.status==="ready_to_buy") map.ready_at=new Date().toISOString();
      if(patch.status==="bought") map.bought_at=new Date().toISOString();
      if(patch.status==="received") map.received_at=new Date().toISOString();
    }
    const { data, error } = await supabase.from("purchase_orders")
      .update(map).eq("id", id).select().single();
    if (error) throw error;
    return this._mapOrder(data);
  },
  async deletePurchaseOrder(id) {
    const { error } = await supabase.from("purchase_orders").delete().eq("id", id);
    if (error) throw error;
  },

  // ── Investments ───────────────────────────────────────────────────────────
  _mapInvestment(i) {
    return {
      id: i.id, name: i.name, link: i.link||"", value: Number(i.value||0),
      quantity: i.quantity||1, objective: i.objective||"",
      division: i.division||"performance", category: i.category||"leve",
      priority: i.priority||3, status: i.status||"pending",
      createdBy: i.created_by||"", createdAt: i.created_at,
      receivedAt: i.received_at||null,
      stockItemId: i.stock_item_id||null,
    };
  },
  async loadInvestments() {
    const { data, error } = await supabase.from("investments")
      .select("*").order("priority").order("created_at");
    if (error) throw error;
    return (data||[]).map(i=>this._mapInvestment(i));
  },
  async addInvestment(inv) {
    const { data, error } = await supabase.from("investments").insert({
      name: inv.name, link: inv.link||"", value: inv.value||0,
      quantity: inv.quantity||1, objective: inv.objective||"",
      division: inv.division||"performance", category: inv.category||"leve",
      priority: inv.priority||3, status: "pending", created_by: inv.createdBy||"",
      stock_item_id: inv.stockItemId||null,
    }).select().single();
    if (error) throw error;
    return this._mapInvestment(data);
  },
  async updateInvestment(id, patch) {
    const map = {};
    if(patch.name!==undefined) map.name=patch.name;
    if(patch.link!==undefined) map.link=patch.link;
    if(patch.value!==undefined) map.value=patch.value;
    if(patch.quantity!==undefined) map.quantity=patch.quantity;
    if(patch.objective!==undefined) map.objective=patch.objective;
    if(patch.division!==undefined) map.division=patch.division;
    if(patch.category!==undefined) map.category=patch.category;
    if(patch.priority!==undefined) map.priority=patch.priority;
    if(patch.status!==undefined) map.status=patch.status;
    if(patch.status==="received") map.received_at=new Date().toISOString();
    const { data, error } = await supabase.from("investments").update(map).eq("id",id).select().single();
    if (error) throw error;
    return this._mapInvestment(data);
  },
  async deleteInvestment(id) {
    const { error } = await supabase.from("investments").delete().eq("id", id);
    if (error) throw error;
  },

  // ── Expenses ──────────────────────────────────────────────────────────────
  async loadExpenses() {
    const { data, error } = await supabase.from("expenses").select("*").order("category").order("name");
    if (error) throw error;
    return (data || []).map(e=>({
      id: e.id, name: e.name, amount: Number(e.amount), category: e.category,
      recurrent: e.recurrent, division: e.division, createdAt: e.created_at, date: e.created_at, qty: e.qty!=null?Number(e.qty):null,
    }));
  },
  async addExpense(exp) {
    const { data, error } = await supabase.from("expenses").insert({
      name: exp.name, amount: exp.amount, category: exp.category||"outros",
      recurrent: exp.recurrent!==false, division: exp.division||"ambos",
      ...(exp.date ? { created_at: exp.date } : {}),
      ...(Number(exp.qty)>0 ? { qty: Number(exp.qty) } : {}),
    }).select().single();
    if (error) throw error;
    return { id:data.id, name:data.name, amount:Number(data.amount), category:data.category, recurrent:data.recurrent, division:data.division, createdAt:data.created_at, date:data.created_at, qty:data.qty!=null?Number(data.qty):null };
  },
  async updateExpense(id, patch) {
    const { error } = await supabase.from("expenses").update({
      name: patch.name, amount: patch.amount, category: patch.category,
      recurrent: patch.recurrent, division: patch.division,
      ...(patch.qty!==undefined ? { qty: Number(patch.qty)>0 ? Number(patch.qty) : null } : {}),
    }).eq("id", id);
    if (error) throw error;
  },
  async deleteExpense(id) {
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) throw error;
  },

  // ── Sales / Shelf ──────────────────────────────────────────────────────────
  async getShelfItems() {
    const { data, error } = await supabase.from("shelf_items").select("*").eq("active", true).order("name");
    if (error) throw error;
    return data || [];
  },
  async addShelfItem(item) {
    const { data, error } = await supabase.from("shelf_items").insert([item]).select().single();
    if (error) throw error;
    return data;
  },
  async updateShelfItem(id, patch) {
    const { data, error } = await supabase.from("shelf_items").update(patch).eq("id", id).select().single();
    if (error) throw error;
    return data;
  },
  async deleteShelfItem(id) {
    const { error } = await supabase.from("shelf_items").update({ active: false }).eq("id", id);
    if (error) throw error;
  },
  async getSales() {
    const { data, error } = await supabase.from("sales").select("*, sale_items(*)").order("sold_at", { ascending: false });
    if (error) throw error;
    return data || [];
  },
  async addSale(sale, items) {
    const { data: saleRow, error: saleErr } = await supabase.from("sales").insert([sale]).select().single();
    if (saleErr) throw saleErr;
    if (items?.length) {
      const rows = items.map(i => ({ ...i, sale_id: saleRow.id }));
      const { error: itemErr } = await supabase.from("sale_items").insert(rows);
      if (itemErr) throw itemErr;
    }
    return { ...saleRow, sale_items: items?.map(i => ({ ...i, sale_id: saleRow.id })) || [] };
  },
  async updateSale(id, patch) {
    const {error}=await supabase.from("sales").update(patch).eq("id",id);
    if(error) throw error;
  },
  async deleteSale(id) {
    const { error } = await supabase.from("sales").delete().eq("id", id);
    if (error) throw error;
  },

  // ── Parceiros (empresas que terceirizam serviços pontuais) ─────────────────
  // ── Fornecedores (cadastro) ──
  async getSuppliers() {
    const { data, error } = await supabase.from("suppliers").select("*").eq("active", true).order("name");
    if (error) throw error; return data || [];
  },
  async addSupplier(sp) {
    const { data, error } = await supabase.from("suppliers").insert([sp]).select().single();
    if (error) throw error; return data;
  },
  async updateSupplier(id, patch, oldName = null) {
    const { data, error } = await supabase.from("suppliers").update(patch).eq("id", id).select().single();
    if (error) throw error;
    // renomeou: mantém as compras antigas ligadas ao mesmo fornecedor
    if (oldName && patch.name && oldName.trim() !== patch.name.trim()) {
      const { error: e2 } = await supabase.from("stock_purchases").update({ supplier: patch.name.trim() }).eq("supplier", oldName);
      if (e2) console.warn("rename supplier in purchases", e2);
    }
    return data;
  },
  async deleteSupplier(id) {
    const { error } = await supabase.from("suppliers").update({ active: false }).eq("id", id);
    if (error) throw error;
  },
  async getSupplierDocs() {
    const { data, error } = await supabase.from("supplier_documents").select("*").order("created_at", { ascending: false });
    if (error) throw error; return data || [];
  },
  async addSupplierDoc(d) {
    const { data, error } = await supabase.from("supplier_documents").insert([d]).select().single();
    if (error) throw error; return data;
  },
  async setSupplierDocNote(id, noteId) {
    const { error } = await supabase.from("supplier_documents").update({ note_id: noteId }).eq("id", id);
    if (error) throw error;
  },
  async deleteSupplierDoc(id) {
    const { error } = await supabase.from("supplier_documents").delete().eq("id", id);
    if (error) throw error;
  },
  async uploadSupplierPdf(supplierId, file) {
    const path = `fornecedores/${supplierId}/${Date.now()}.pdf`;
    const { error } = await supabase.storage.from("photos").upload(path, file, { contentType: "application/pdf", cacheControl: "31536000", upsert: false });
    if (error) throw error;
    return supabase.storage.from("photos").getPublicUrl(path).data.publicUrl;
  },
  // ── Leitura de nota escaneada (IA com visão) ──
  async readInvoice(pdfBase64) {
    const { data, error } = await supabase.functions.invoke("read-invoice", { body: { pdf_base64: pdfBase64 } });
    if (error) {
      let m = error.message;
      try { const j = await error.context?.json?.(); if (j?.error) m = j.error; } catch {}
      throw new Error(m);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  },
  // ── Mercado Livre (compras da conta) ──
  async mlCall(action, body = {}) {
    const { data, error } = await supabase.functions.invoke("ml-sync", { body: { action, ...body } });
    if (error) {
      let m = error.message;
      try { const j = await error.context?.json?.(); if (j?.error) m = j.error; } catch {}
      throw new Error(m);
    }
    return data;
  },
  async getMLArriving() {
    const { data, error } = await supabase.from("ml_purchase_items").select("id,title,qty,seller,vehicle_label,task_label,ship_status,ship_substatus,eta_at,eta_first_at,order_status,destination,delivery_key,ml_key")
      .in("ship_status", ["pending", "handling", "ready_to_ship", "shipped"]).neq("order_status", "cancelled").limit(300);
    if (error) throw error; return data || [];
  },
  // previsão/andamento das peças do ML já destinadas a carros (para o card do material)
  async getMLCardInfo() {
    const { data, error } = await supabase.from("ml_purchase_items").select("id,ship_status,ship_substatus,eta_at,eta_first_at,delivered_at,order_status")
      .eq("destination", "vehicle").neq("order_status", "cancelled").order("ordered_at", { ascending: false }).limit(600);
    if (error) throw error; return data || [];
  },
  // histórico de entregas (calendário): peças já entregues, no dia em que chegaram
  async getMLDeliveredHistory() {
    const d = new Date(Date.now() - 120 * 86400000).toISOString();
    const { data, error } = await supabase.from("ml_purchase_items").select("id,title,seller,vehicle_label,destination,delivered_at,order_status")
      .eq("ship_status", "delivered").neq("order_status", "cancelled").gte("delivered_at", d).order("delivered_at", { ascending: false }).limit(600);
    if (error) throw error; return data || [];
  },
  async getMLDeliveredToday() {
    const d = new Date(Date.now() - 86400000).toISOString();
    const { data, error } = await supabase.from("ml_purchase_items").select("id,title,qty,seller,vehicle_label,task_label,ship_status,delivered_at,status_at,order_status,destination,ml_key")
      .eq("ship_status", "delivered").neq("order_status", "cancelled").gte("delivered_at", d).limit(100);
    if (error) throw error; return data || [];
  },
  async getMLToReceive() {
    const { data, error } = await supabase.from("ml_purchase_items").select("*").not("link_type", "is", null).eq("ship_status", "delivered").is("link_done_at", null);
    if (error) throw error; return data || [];
  },
  // entregues pelo ML mas ainda sem conferência/confirmação do admin (entrada no estoque ou pedido de compra pendente)
  async getMLToConfirm() {
    const { data, error } = await supabase.from("ml_purchase_items").select("id,title,qty,destination,vehicle_label,ship_status,delivered_at,status_at,stock_plan,link_type,link_done_at")
      .eq("ship_status", "delivered").neq("order_status", "cancelled").not("destination", "is", null).limit(100);
    if (error) throw error;
    return (data || []).filter(i => i.destination !== "return" && i.destination !== "ignored" && ((i.destination === "stock" && i.stock_plan) || (i.link_type && !i.link_done_at)));
  },
  async getMLItems() {
    const { data, error } = await supabase.from("ml_purchase_items").select("*").order("ordered_at", { ascending: false }).limit(600);
    if (error) throw error; return data || [];
  },
  // reserva o item (só se ainda estiver pendente): false = alguém já destinou
  async getMLReturns() {
    const { data, error } = await supabase.from("ml_purchase_items").select("id,title,qty,unit_price,return_status,return_deadline,return_reason")
      .eq("destination", "return").neq("return_status", "done").limit(200);
    if (error) throw error; return data || [];
  },
  // reflete no card do ML o destino dado pelo lado dos Pedidos de Compra (só se a peça ainda estiver sem destino)
  async syncMLByLink(linkType, linkId, patch) {
    if (!linkType || !linkId) return 0;
    const { data, error } = await supabase.from("ml_purchase_items").update(patch).eq("link_type", linkType).eq("link_id", linkId).is("destination", null).select("id");
    if (error) throw error; return (data || []).length;
  },
  async claimMLItem(id, patch) {
    const { data, error } = await supabase.from("ml_purchase_items").update(patch).eq("id", id).is("destination", null).select("id");
    if (error) throw error; return (data || []).length > 0;
  },
  // destinar só parte das unidades: a parte destinada vira uma linha própria (variation_id "…#sN") e o resto continua sem destino
  async splitMLItem(item, units) {
    const n = Number(item.qty) || 1, k = Math.round(Number(units) || 0);
    if (k < 1 || k >= n) return item;
    const fr = Number(item.freight) || 0, frK = Math.round(fr * k / n * 100) / 100;
    const { data, error } = await supabase.from("ml_purchase_items")
      .update({ qty: n - k, freight: Math.round((fr - frK) * 100) / 100, is_split: true })
      .eq("id", item.id).is("destination", null).eq("qty", n).select("id");
    if (error) throw error; if (!data || !data.length) return null;
    const { id, created_at, ...rest } = item;
    const row = { ...rest, variation_id: (item.variation_id || "") + "#s" + Date.now().toString(36), qty: k, freight: frK, is_split: false };
    const { data: ch, error: e2 } = await supabase.from("ml_purchase_items").insert(row).select().single();
    if (e2) { await supabase.from("ml_purchase_items").update({ qty: n, freight: fr }).eq("id", item.id); throw e2; }
    return ch;
  },
  // estoque: entrada só quando o ML marca "entregue" (plano guardado em stock_plan)
  async getMLStockPending() {
    const { data, error } = await supabase.from("ml_purchase_items").select("id,stock_plan,delivered_at,status_at,ordered_at,ml_order_id")
      .eq("destination", "stock").eq("ship_status", "delivered").not("stock_plan", "is", null);
    if (error) throw error; return data || [];
  },
  async claimMLStockPlan(id) {
    const { data, error } = await supabase.from("ml_purchase_items").update({ stock_plan: null }).eq("id", id).not("stock_plan", "is", null).select("id");
    if (error) throw error; return !!(data && data.length);
  },
  // ── Ferramentas (patrimônio) ─────────────────────────────────────────────
  async getTools() {
    const { data, error } = await supabase.from("tools").select("*").order("purchased_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false });
    if (error) throw error; return data || [];
  },
  async addTool(t) {
    const { data, error } = await supabase.from("tools").insert({
      name: t.name, value: Number(t.value) || 0, qty: Math.max(1, Math.round(Number(t.qty) || 1)), purchased_at: t.purchased_at || null,
      location: t.location || "", notes: t.notes || "", link: t.link || null, seller: t.seller || null, ml_item_id: t.ml_item_id || null,
    }).select().single();
    if (error) throw error; return data;
  },
  async updateTool(id, patch) {
    const { error } = await supabase.from("tools").update(patch).eq("id", id);
    if (error) throw error;
  },
  async deleteTool(id) {
    const { error } = await supabase.from("tools").delete().eq("id", id);
    if (error) throw error;
  },
  // peça removida da OS volta para "Sem destino" (por id da linha ML ou, nas antigas, pelo link do anúncio + tarefa)
  async releaseMLItems(taskId, rowIds = [], links = []) {
    const clear = { destination: null, vehicle_id: null, vehicle_label: null, task_id: null, task_label: null, stock_id: null, assigned_by: null, assigned_at: null };
    let n = 0;
    if (rowIds.length) { const { data } = await supabase.from("ml_purchase_items").update(clear).in("id", rowIds).eq("destination", "vehicle").select("id"); n += (data || []).length; }
    if (links.length) { const { data } = await supabase.from("ml_purchase_items").update(clear).eq("task_id", String(taskId)).eq("destination", "vehicle").in("permalink", links).select("id"); n += (data || []).length; }
    return n;
  },
  async setMLItem(id, patch) {
    const { error } = await supabase.from("ml_purchase_items").update(patch).eq("id", id);
    if (error) throw error;
  },
  // ── Notas importadas (anti-duplicidade) ──
  async getPurchaseImports(noteId) {
    const { data, error } = await supabase.from("purchase_imports").select("*").eq("note_id", noteId);
    if (error) throw error; return data || [];
  },
  async getAllPurchaseImports() {
    const { data, error } = await supabase.from("purchase_imports").select("note_id,item_key,items_total,destination,created_at");
    if (error) throw error; return data || [];
  },
  // reserva o item: falha (dup=true) se já foi importado por alguém
  async claimPurchaseImport(row) {
    const { data, error } = await supabase.from("purchase_imports").insert([row]).select().single();
    if (error) { if (error.code === "23505") return { dup: true }; throw error; }
    return { dup: false, row: data };
  },
  async releasePurchaseImport(id) {
    const { error } = await supabase.from("purchase_imports").delete().eq("id", id);
    if (error) throw error;
  },
  async releaseNoteImports(noteId) {
    const { error } = await supabase.from("purchase_imports").delete().eq("note_id", noteId);
    if (error) throw error;
  },
  async getPartners() {
    const { data, error } = await supabase.from("partners").select("*").eq("active", true).order("name");
    if (error) throw error; return data || [];
  },
  async addPartner(p) {
    const { data, error } = await supabase.from("partners").insert([p]).select().single();
    if (error) throw error; return data;
  },
  async getPartnerServices() {
    const { data, error } = await supabase.from("partner_services").select("*").order("name");
    if (error) throw error; return data || [];
  },
  async addPartnerService(s) {
    const { data, error } = await supabase.from("partner_services").insert([s]).select().single();
    if (error) throw error; return data;
  },
  async deletePartnerService(id) {
    const { error } = await supabase.from("partner_services").delete().eq("id", id);
    if (error) throw error;
  },
  async getPartnerJobs() {
    const { data, error } = await supabase.from("partner_jobs").select("*").order("job_date", { ascending: false }).order("created_at", { ascending: false });
    if (error) throw error; return data || [];
  },
  async addPartnerJob(j) {
    const { data, error } = await supabase.from("partner_jobs").insert([j]).select().single();
    if (error) throw error; return data;
  },
  async updatePartnerJob(id, patch) {
    const { data, error } = await supabase.from("partner_jobs").update(patch).eq("id", id).select().single();
    if (error) throw error; return data;
  },
  async deletePartnerJob(id) {
    const { error } = await supabase.from("partner_jobs").delete().eq("id", id);
    if (error) throw error;
  },
  // ── Entregas 99 ─────────────────────────────────────────────────────────────
  // Cobranças parciais (itens cobrados ficam travados; cancelar libera)
  async getPartialCharges(vehicleId, division) {
    const { data, error } = await supabase.from("partial_charges").select("*").eq("vehicle_id", vehicleId).eq("division", division).order("number", { ascending: true });
    if (error) throw error; return data || [];
  },
  async addPartialCharge(c) {
    const { data, error } = await supabase.from("partial_charges").insert([c]).select().single();
    if (error) throw error; return data;
  },
  async cancelPartialCharge(id) {
    const { error } = await supabase.from("partial_charges").update({ canceled_at: new Date().toISOString() }).eq("id", id);
    if (error) throw error;
  },
  // Catálogo de serviços (menu padrão). Valores são copiados para a tarefa ao escolher; mudar aqui não altera OS antiga.
  async getServiceCatalog() {
    const { data, error } = await supabase.from("service_catalog").select("*").order("name");
    if (error) throw error; return data || [];
  },
  async addServiceCatalog(s) {
    const { data, error } = await supabase.from("service_catalog").insert([s]).select().single();
    if (error) throw error; return data;
  },
  async updateServiceCatalog(id, patch) {
    const { data, error } = await supabase.from("service_catalog").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id).select().single();
    if (error) throw error; return data;
  },
  async deleteServiceCatalog(id) {
    const { error } = await supabase.from("service_catalog").delete().eq("id", id);
    if (error) throw error;
  },
  async getDeliveries99() {
    const { data, error } = await supabase.from("deliveries_99").select("*").order("delivery_date", { ascending: false }).order("created_at", { ascending: false });
    if (error) throw error; return data || [];
  },
  async addDelivery99(d) {
    const { data, error } = await supabase.from("deliveries_99").insert([d]).select().single();
    if (error) throw error; return data;
  },
  async updateDelivery99(id, patch) {
    const { data, error } = await supabase.from("deliveries_99").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id).select().single();
    if (error) throw error; return data;
  },
  async deleteDelivery99(id) {
    const { error } = await supabase.from("deliveries_99").delete().eq("id", id);
    if (error) throw error;
  },
  async getDeliveryOrigin() {
    const { data, error } = await supabase.from("settings").select("delivery_origin,company_name,company_phone").eq("id", 1).single();
    if (error) throw error; return data || {};
  },
  async setDeliveryOrigin(origin) {
    const { error } = await supabase.from("settings").update({ delivery_origin: origin }).eq("id", 1);
    if (error) throw error;
  },
  // Consulta de veículo pela placa (edge function plate-lookup; cache por placa no banco)
  async lookupPlate(plate) {
    const { data, error } = await supabase.functions.invoke("plate-lookup", { body: { plate } });
    if (error) {
      let msg = error.message;
      try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch {}
      throw new Error(msg);
    }
    if (data?.error) throw new Error(data.error);
    return data; // { found, cached, plate, vehicle }
  },
  // Uber Direct (edge function uber-direct): status | quote | create | refresh | cancel
  async uberDirect(action, body = {}) {
    const { data, error } = await supabase.functions.invoke("uber-direct", { body: { action, ...body } });
    if (error) {
      let msg = error.message;
      try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch {}
      throw new Error(msg);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  },
  async setPartnerJobsPaid(ids, paid) {
    const { error } = await supabase.from("partner_jobs").update({ paid, paid_at: paid ? new Date().toISOString() : null }).in("id", ids);
    if (error) throw error;
  },

  // ── Internal Transfers ──────────────────────────────────────────────────────
  async loadInternalTransfers() {
    const { data, error } = await supabase.from("internal_transfers").select("*").order("date",{ascending:false});
    if (error) throw error;
    return data || [];
  },
  async addInternalTransfer(t) {
    const { data, error } = await supabase.from("internal_transfers").insert({
      vehicle_id:    t.vehicleId   || null,
      os_number:     t.osNumber    || null,
      division_from: t.divisionFrom,
      division_to:   t.divisionTo,
      amount:        t.amount,
      reason:        t.reason      || "",
      date:          t.date        || new Date().toISOString().slice(0,10),
    }).select().single();
    if (error) throw error;
    return data;
  },
  // Acerto automático por veículo: peças (preço de venda + frete) das tarefas da Finishing, pagas pela Performance
  // Acerto automático por OS da Finishing: key = auto-parts-fd:<veículo>:<nº FD>. `cur` pode ser um acerto antigo
  // (key auto-parts:<veículo>, um por carro); nesse caso ele é convertido para a key da OS atual.
  async syncAutoPartsTransfer(vehicleId, amount, osNumberFD, cur) {
    const key = "auto-parts-fd:" + vehicleId + ":" + osNumberFD;
    if (!(amount > 0)) {
      if (cur) { const { error } = await supabase.from("internal_transfers").delete().eq("id", cur.id); if (error) throw error; }
      return null;
    }
    const row = {
      vehicle_id: vehicleId, os_number: osNumberFD, division_from: "finishing", division_to: "performance",
      amount, reason: "Peças da Finishing pagas pela Performance (automático)",
      date: cur?.date || new Date().toLocaleDateString("sv-SE"), auto: true, source_key: key,
    };
    const q = cur
      ? supabase.from("internal_transfers").update(row).eq("id", cur.id)
      : supabase.from("internal_transfers").upsert(row, { onConflict: "source_key" });
    const { data, error } = await q.select().single();
    if (error) throw error;
    return data;
  },
  async deleteInternalTransferBySourceKey(key) {
    const { error } = await supabase.from("internal_transfers").delete().eq("source_key", key);
    if (error) throw error;
  },
  async deleteInternalTransfer(id) {
    const { error } = await supabase.from("internal_transfers").delete().eq("id", id);
    if (error) throw error;
  },

  // ── Appointments ─────────────────────────────────────────────────────────────
  async loadAppointments() {
    const [apt,svc,pay]=await Promise.all([
      supabase.from("appointments").select("*").order("created_at",{ascending:false}),
      supabase.from("appointment_services").select("*").order("created_at"),
      supabase.from("appointment_payments").select("*").order("paid_at"),
    ]);
    if(apt.error) throw apt.error;
    return (apt.data||[]).map(a=>({
      id:a.id, vehicleId:a.vehicle_id, clientId:a.client_id,
      status:a.status, notes:a.notes||"", createdAt:a.created_at,
      services:(svc.data||[]).filter(s=>s.appointment_id===a.id).map(s=>({
        id:s.id, appointmentId:s.appointment_id, label:s.label,
        category:s.category||null, division:s.division||"performance",
        estimatedValue:Number(s.estimated_value||0), notes:s.notes||"",
      })),
      payments:(pay.data||[]).filter(p=>p.appointment_id===a.id).map(p=>({
        id:p.id, appointmentId:p.appointment_id, amount:Number(p.amount),
        method:p.method, note:p.note||"", paidAt:p.paid_at,
      })),
    }));
  },
  async addAppointment(a) {
    const {data,error}=await supabase.from("appointments").insert({
      vehicle_id:a.vehicleId, client_id:a.clientId||null,
      status:"open", notes:a.notes||"",
    }).select().single();
    if(error) throw error;
    return {...data,vehicleId:data.vehicle_id,clientId:data.client_id,createdAt:data.created_at,services:[],payments:[]};
  },
  async updateAppointment(id,patch) {
    const map={notes:"notes",status:"status"};
    const dbp={};
    Object.keys(patch).forEach(k=>{if(map[k])dbp[map[k]]=patch[k];});
    dbp.updated_at=new Date().toISOString();
    const {error}=await supabase.from("appointments").update(dbp).eq("id",id);
    if(error) throw error;
  },
  async deleteAppointment(id) {
    const {error}=await supabase.from("appointments").delete().eq("id",id);
    if(error) throw error;
  },
  async addAppointmentService(s) {
    const {data,error}=await supabase.from("appointment_services").insert({
      appointment_id:s.appointmentId, label:s.label, category:s.category||null,
      division:s.division||"performance", estimated_value:s.estimatedValue||0, notes:s.notes||"",
    }).select().single();
    if(error) throw error;
    return {id:data.id,appointmentId:data.appointment_id,label:data.label,category:data.category,division:data.division,estimatedValue:Number(data.estimated_value),notes:data.notes||""};
  },
  async updateAppointmentService(id,patch) {
    const map={label:"label",category:"category",division:"division",estimatedValue:"estimated_value",notes:"notes"};
    const dbp={};
    Object.keys(patch).forEach(k=>{if(map[k])dbp[map[k]]=patch[k];});
    const {error}=await supabase.from("appointment_services").update(dbp).eq("id",id);
    if(error) throw error;
  },
  async deleteAppointmentService(id) {
    const {error}=await supabase.from("appointment_services").delete().eq("id",id);
    if(error) throw error;
  },
  async addAppointmentPayment(p) {
    const {data,error}=await supabase.from("appointment_payments").insert({
      appointment_id:p.appointmentId, amount:p.amount, method:p.method||"Pix",
      note:p.note||"", paid_at:p.paidAt||new Date().toISOString(),
    }).select().single();
    if(error) throw error;
    return {id:data.id,appointmentId:data.appointment_id,amount:Number(data.amount),method:data.method,note:data.note||"",paidAt:data.paid_at};
  },
  async deleteAppointmentPayment(id) {
    const {error}=await supabase.from("appointment_payments").delete().eq("id",id);
    if(error) throw error;
  },

  // ── Appointments ────────────────────────────────────────────────────────────
  async loadAppointments() {
    const [appt,svcs,pays] = await Promise.all([
      supabase.from("appointments").select("*").order("created_at",{ascending:false}),
      supabase.from("appointment_services").select("*").order("created_at"),
      supabase.from("appointment_payments").select("*").order("paid_at"),
    ]);
    if(appt.error) throw appt.error;
    return this._mapAppointments(appt.data,svcs.data,pays.data);
  },
  _mapAppointments(appts,svcs,pays) {
    return (appts||[]).map(a=>({
      id:a.id, vehicleId:a.vehicle_id, clientId:a.client_id,
      title:a.title, notes:a.notes, status:a.status,
      estimatedValue:Number(a.estimated_value||0),
      scheduledDate:a.scheduled_date||null,
      createdAt:a.created_at, convertedAt:a.converted_at,
      services:(svcs||[]).filter(s=>s.appointment_id===a.id).map(s=>({
        id:s.id, appointmentId:s.appointment_id, label:s.label,
        estimatedValue:Number(s.estimated_value||0),
        division:s.division||"performance", done:s.done, createdAt:s.created_at,
        materials:s.materials||[], category:s.category||null,
        hours:Number(s.hours||0), rate:Number(s.rate||0),
      })),
      payments:(pays||[]).filter(p=>p.appointment_id===a.id).map(p=>({
        id:p.id, appointmentId:p.appointment_id, amount:Number(p.amount||0),
        method:p.method, note:p.note, paidAt:p.paid_at,
      })),
    }));
  },
  async addAppointment(a) {
    const {data,error}=await supabase.from("appointments").insert({
      vehicle_id:a.vehicleId||null, client_id:a.clientId||null,
      title:a.title||"", notes:a.notes||"",
      estimated_value:a.estimatedValue||0, status:"open",
      scheduled_date:a.scheduledDate||null,
    }).select().single();
    if(error) throw error;
    return {...data,vehicleId:data.vehicle_id,clientId:data.client_id,estimatedValue:Number(data.estimated_value||0),scheduledDate:data.scheduled_date||null,createdAt:data.created_at,convertedAt:null,services:[],payments:[]};
  },
  async updateAppointment(id,patch) {
    const map={title:"title",notes:"notes",status:"status",estimatedValue:"estimated_value",convertedAt:"converted_at",scheduledDate:"scheduled_date"};
    const dbp={};
    Object.keys(patch).forEach(k=>{if(map[k]) dbp[map[k]]=patch[k];});
    const {error}=await supabase.from("appointments").update(dbp).eq("id",id);
    if(error) throw error;
  },
  async deleteAppointment(id) {
    const {error}=await supabase.from("appointments").delete().eq("id",id);
    if(error) throw error;
  },
  async addAppointmentService(s) {
    const {data,error}=await supabase.from("appointment_services").insert({
      appointment_id:s.appointmentId, label:s.label, estimated_value:s.estimatedValue||0,
      division:s.division||"performance", done:false, materials:s.materials||[], category:s.category||null,
      hours:s.hours||0, rate:s.rate||0,
    }).select().single();
    if(error) throw error;
    return {id:data.id,appointmentId:data.appointment_id,label:data.label,estimatedValue:Number(data.estimated_value||0),division:data.division,done:data.done,createdAt:data.created_at,materials:data.materials||[],category:data.category||null,hours:Number(data.hours||0),rate:Number(data.rate||0)};
  },
  async updateAppointmentService(id,patch) {
    const dbp={label:patch.label,estimated_value:patch.estimatedValue,division:patch.division,done:patch.done};
    if(patch.materials!==undefined) dbp.materials=patch.materials;
    const {error}=await supabase.from("appointment_services").update(dbp).eq("id",id);
    if(error) throw error;
  },
  async deleteAppointmentService(id) {
    const {error}=await supabase.from("appointment_services").delete().eq("id",id);
    if(error) throw error;
  },
  async addAppointmentPayment(p) {
    const {data,error}=await supabase.from("appointment_payments").insert({
      appointment_id:p.appointmentId, amount:p.amount,
      method:p.method||"Pix", note:p.note||"",
      paid_at:p.paidAt||new Date().toISOString(),
    }).select().single();
    if(error) throw error;
    return {id:data.id,appointmentId:data.appointment_id,amount:Number(data.amount),method:data.method,note:data.note,paidAt:data.paid_at};
  },
  async deleteAppointmentPayment(id) {
    const {error}=await supabase.from("appointment_payments").delete().eq("id",id);
    if(error) throw error;
  },

  // ── Calendar Events ──────────────────────────────────────────────────────────
  async loadCalendarEvents() {
    const {data,error}=await supabase.from("calendar_events").select("*").order("date").order("time");
    if(error) throw error;
    return (data||[]).map(e=>({
      id:e.id, title:e.title, date:e.date, time:e.time||null,
      type:e.type||"manual", vehicleId:e.vehicle_id||null, clientId:e.client_id||null,
      color:e.color||null, notes:e.notes||"", endDate:e.end_date||null, employeeId:e.employee_id||null, done:!!e.done, createdAt:e.created_at,
    }));
  },
  async addCalendarEvent(e) {
    const {data,error}=await supabase.from("calendar_events").insert({
      title:e.title, date:e.date, time:e.time||null,
      type:e.type||"manual", vehicle_id:e.vehicleId||null, client_id:e.clientId||null,
      color:e.color||null, notes:e.notes||"", end_date:e.endDate||null, employee_id:e.employeeId||null, done:!!e.done,
    }).select().single();
    if(error) throw error;
    return {id:data.id,title:data.title,date:data.date,time:data.time,type:data.type,vehicleId:data.vehicle_id,clientId:data.client_id,color:data.color,notes:data.notes,endDate:data.end_date,employeeId:data.employee_id,done:!!data.done,createdAt:data.created_at};
  },
  async updateCalendarEvent(id,patch) {
    const map={title:"title",date:"date",time:"time",type:"type",vehicleId:"vehicle_id",clientId:"client_id",color:"color",notes:"notes",endDate:"end_date",employeeId:"employee_id",done:"done"};
    const dbp={};Object.keys(patch).forEach(k=>{if(map[k])dbp[map[k]]=patch[k];});
    const {error}=await supabase.from("calendar_events").update(dbp).eq("id",id);
    if(error) throw error;
  },
  async deleteCalendarEvent(id) {
    const {error}=await supabase.from("calendar_events").delete().eq("id",id);
    if(error) throw error;
  },

  // ── Reminders ────────────────────────────────────────────────────────────────
  async loadReminders() {
    const {data,error}=await supabase.from("reminders").select("*").order("done").order("created_at",{ascending:false});
    if(error) throw error;
    return (data||[]).map(r=>({
      id:r.id, title:r.title, body:r.body||"", priority:r.priority||"medium",
      dueDate:r.due_date||null, category:r.category||null, vehicleId:r.vehicle_id||null,
      visibility:r.visibility||"both", done:r.done||false, doneAt:r.done_at||null,
      createdBy:r.created_by||null, createdAt:r.created_at,
    }));
  },
  async addReminder(r) {
    const {data,error}=await supabase.from("reminders").insert({
      title:r.title, body:r.body||"", priority:r.priority||"medium",
      due_date:r.dueDate||null, category:r.category||null, vehicle_id:r.vehicleId||null,
      visibility:r.visibility||"both", done:false, created_by:r.createdBy||null,
    }).select().single();
    if(error) throw error;
    return {id:data.id,title:data.title,body:data.body||"",priority:data.priority,dueDate:data.due_date||null,category:data.category||null,vehicleId:data.vehicle_id||null,visibility:data.visibility,done:data.done,doneAt:null,createdBy:data.created_by||null,createdAt:data.created_at};
  },
  async updateReminder(id,patch) {
    const map={title:"title",body:"body",priority:"priority",dueDate:"due_date",category:"category",vehicleId:"vehicle_id",visibility:"visibility",done:"done",doneAt:"done_at"};
    const dbp={};Object.keys(patch).forEach(k=>{if(map[k])dbp[map[k]]=patch[k];});
    const {error}=await supabase.from("reminders").update(dbp).eq("id",id);
    if(error) throw error;
  },
  async deleteReminder(id) {
    const {error}=await supabase.from("reminders").delete().eq("id",id);
    if(error) throw error;
  },

  // ── Vehicle Timeline ─────────────────────────────────────────────────────────
  async loadTimeline(vehicleId) {
    const {data,error}=await supabase.from("vehicle_timeline")
      .select("*").eq("vehicle_id",vehicleId).order("created_at",{ascending:false}).limit(80);
    if(error) throw error;
    return (data||[]).map(e=>({
      id:e.id, vehicleId:e.vehicle_id, type:e.type, title:e.title,
      body:e.body||"", actor:e.actor||null, category:e.category||null,
      color:e.color||null, meta:e.meta||{}, createdAt:e.created_at,
    }));
  },
  async addTimelineEvent(e) {
    const {data,error}=await supabase.from("vehicle_timeline").insert({
      vehicle_id:e.vehicleId, type:e.type, title:e.title, body:e.body||"",
      actor:e.actor||null, category:e.category||null, color:e.color||null, meta:e.meta||{},
    }).select().single();
    if(error) throw error;
    return {id:data.id,vehicleId:data.vehicle_id,type:data.type,title:data.title,body:data.body||"",actor:data.actor||null,category:data.category||null,color:data.color||null,meta:data.meta||{},createdAt:data.created_at};
  },
  async deleteTimelineEvent(id) {
    const {error}=await supabase.from("vehicle_timeline").delete().eq("id",id);
    if(error) throw error;
  },

  // ── Vehicle Timeline ─────────────────────────────────────────────────────────
  async loadTimeline(vehicleId) {
    const {data,error}=await supabase.from("vehicle_timeline")
      .select("*").eq("vehicle_id",vehicleId).order("created_at",{ascending:false}).limit(80);
    if(error) throw error;
    return (data||[]).map(e=>({
      id:e.id, vehicleId:e.vehicle_id, type:e.type, title:e.title,
      body:e.body||"", actor:e.actor||null, category:e.category||null,
      color:e.color||null, meta:e.meta||{}, createdAt:e.created_at,
    }));
  },
  async addTimelineEvent(e) {
    const {data,error}=await supabase.from("vehicle_timeline").insert({
      vehicle_id:e.vehicleId, type:e.type, title:e.title, body:e.body||"",
      actor:e.actor||null, category:e.category||null, color:e.color||null, meta:e.meta||{},
    }).select().single();
    if(error) throw error;
    return {id:data.id,vehicleId:data.vehicle_id,type:data.type,title:data.title,body:data.body||"",actor:data.actor||null,category:data.category||null,color:data.color||null,meta:data.meta||{},createdAt:data.created_at};
  },
  async deleteTimelineEvent(id) {
    const {error}=await supabase.from("vehicle_timeline").delete().eq("id",id);
    if(error) throw error;
  },

  async updateOsHistory(id, patch) {
    const {error}=await supabase.from("os_history").update(patch).eq("id",id);
    if(error) throw error;
  },
  async loadQuotes() {
    const {data,error}=await supabase.from("quotes").select("*").order("created_at",{ascending:false});
    if(error) throw error;
    return (data||[]).map(q=>this._mapQuote(q));
  },
  _mapQuote(q) {
    return ({
      id:q.id, createdAt:q.created_at, updatedAt:q.updated_at,
      clientId:q.client_id, vehicleId:q.vehicle_id,
      tempName:q.temp_name||"", tempPhone:q.temp_phone||"", tempEmail:q.temp_email||"",
      tempModel:q.temp_model||"", tempPlate:q.temp_plate||"", tempVehicle:q.temp_vehicle||{},
      description:q.description||"", division:q.division||"performance",
      status:q.status||"draft", notes:q.notes||"",
      items:q.items||[], approvedItems:q.approved_items||[],
      approvedAt:q.approved_at, rejectedAt:q.rejected_at,
      appointmentId:q.appointment_id, osOpenedAt:q.os_opened_at||null, extras:q.extras||{},
    });
  },
  // Modelo do veículo e nome do cliente de um orçamento (para o aviso à oficina no link ?q=)
  async getQuoteContext(q) {
    const [v, c] = await Promise.all([
      q?.vehicleId ? supabase.from("vehicles").select("model,plate,brand").eq("id", q.vehicleId).maybeSingle() : { data: null },
      q?.clientId ? supabase.from("clients").select("name").eq("id", q.clientId).maybeSingle() : { data: null },
    ]);
    const vb = String(v.data?.brand || "").trim(), vm = String(v.data?.model || "").trim();
    const vName = vb && !vm.toUpperCase().startsWith(vb.toUpperCase() + " ") ? [vb, vm].filter(Boolean).join(" ") : vm;
    return { model: vName || q?.tempModel || "", plate: v.data?.plate || q?.tempPlate || "", clientName: c.data?.name || q?.tempName || "" };
  },
  // Dados da empresa para o cabeçalho do PDF no link público do orçamento
  async getCompanyPublic() {
    const { data } = await supabase.from("settings").select("default_rate,company_name,company_address,company_phone,company_document").eq("id", 1).maybeSingle();
    return { defaultRate: Number(data?.default_rate || 0), company: { name: data?.company_name || "OSC Group", address: data?.company_address || "", phone: data?.company_phone || "", document: data?.company_document || "" } };
  },
  async getQuote(id) {
    const {data,error}=await supabase.from("quotes").select("*").eq("id",id).single();
    if(error) throw error;
    return {id:data.id,createdAt:data.created_at,clientId:data.client_id,vehicleId:data.vehicle_id,
      tempName:data.temp_name||"",tempPhone:data.temp_phone||"",tempEmail:data.temp_email||"",
      tempModel:data.temp_model||"",tempPlate:data.temp_plate||"",tempVehicle:data.temp_vehicle||{},
      description:data.description||"",division:data.division||"performance",
      status:data.status||"draft",notes:data.notes||"",
      items:data.items||[],approvedItems:data.approved_items||[],
      approvedAt:data.approved_at,rejectedAt:data.rejected_at,appointmentId:data.appointment_id,osOpenedAt:data.os_opened_at||null,extras:data.extras||{}};
  },
  async addQuote(q) {
    const {data,error}=await supabase.from("quotes").insert({
      client_id:q.clientId||null, vehicle_id:q.vehicleId||null,
      temp_name:q.tempName||null, temp_phone:q.tempPhone||null, temp_email:q.tempEmail||null,
      temp_model:q.tempModel||null, temp_plate:q.tempPlate||null, temp_vehicle:q.tempVehicle&&Object.keys(q.tempVehicle).length?q.tempVehicle:null,
      description:q.description||"", division:q.division||"performance",
      status:"draft", notes:q.notes||"", items:q.items||[], extras:q.extras||{},
    }).select().single();
    if(error) throw error;
    return {id:data.id,createdAt:data.created_at,clientId:data.client_id,vehicleId:data.vehicle_id,
      tempName:data.temp_name||"",tempPhone:data.temp_phone||"",tempModel:data.temp_model||"",tempPlate:data.temp_plate||"",tempVehicle:data.temp_vehicle||{},
      description:data.description||"",division:data.division||"performance",status:data.status||"draft",
      notes:data.notes||"",items:data.items||[],extras:data.extras||{},approvedItems:[],approvedAt:null,rejectedAt:null,appointmentId:null};
  },
  async updateQuote(id,patch) {
    const map={};
    if(patch.status!==undefined) map.status=patch.status;
    if(patch.items!==undefined) map.items=patch.items;
    if(patch.approvedItems!==undefined) map.approved_items=patch.approvedItems;
    if(patch.approvedAt!==undefined) map.approved_at=patch.approvedAt;
    if(patch.rejectedAt!==undefined) map.rejected_at=patch.rejectedAt;
    if(patch.appointmentId!==undefined) map.appointment_id=patch.appointmentId;
    if(patch.osOpenedAt!==undefined) map.os_opened_at=patch.osOpenedAt;
    if(patch.extras!==undefined) map.extras=patch.extras||{};
    if(patch.clientId!==undefined) map.client_id=patch.clientId;
    if(patch.notes!==undefined) map.notes=patch.notes;
    if(patch.division!==undefined) map.division=patch.division||"performance";
    if(patch.description!==undefined) map.description=patch.description;
    if(patch.vehicleId!==undefined) map.vehicle_id=patch.vehicleId;
    if(patch.tempName!==undefined) map.temp_name=patch.tempName||null;
    if(patch.tempPhone!==undefined) map.temp_phone=patch.tempPhone||null;
    if(patch.tempModel!==undefined) map.temp_model=patch.tempModel||null;
    if(patch.tempPlate!==undefined) map.temp_plate=patch.tempPlate||null;
    if(patch.tempVehicle!==undefined) map.temp_vehicle=patch.tempVehicle&&Object.keys(patch.tempVehicle).length?patch.tempVehicle:null;
    map.updated_at=new Date().toISOString();
    const {error}=await supabase.from("quotes").update(map).eq("id",id);
    if(error) throw error;
  },
  async deleteQuote(id) {
    const {error}=await supabase.from("quotes").delete().eq("id",id);
    if(error) throw error;
  },
  async getPresenca(monthKey) {
    const {data,error}=await supabase.from("presenca").select("data").eq("month_key",monthKey).single();
    if(error) return {};
    return data?.data||{};
  },
  async setPresenca(monthKey, presencaData) {
    const {error}=await supabase.from("presenca").upsert({month_key:monthKey,data:presencaData,updated_at:new Date().toISOString()},{onConflict:"month_key"});
    if(error) throw error;
  },
  async deleteOsHistory(id) {
    const { error } = await supabase.from("os_history").delete().eq("id", id);
    if (error) throw error;
  },

  async deleteVehicle(id) {
    const { error } = await supabase.from("vehicles").delete().eq("id", id);
    if (error) throw error;
  },

  // ── Internal mappers exposed for Realtime ──
  _mapTask: mapTaskIn,
  _mapVehicle: mapVehicleIn,
  _mapPayment: mapPaymentIn,
  _mapStock: mapStockIn,
  _mapPurchaseOrder: (o) => db._mapOrder(o),
  _mapEmployee: (e) => e,
};

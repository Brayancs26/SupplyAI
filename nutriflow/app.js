// ============================================================
// NutriFlow — Interfaz (SPA en JS puro, sin dependencias)
// ============================================================
const M = window.Motor;
const PERFIL_LOCAL = new URLSearchParams(location.search).get('perfil'); // varios usuarios en un mismo equipo
const CLAVE_LS = 'nutriflow:v1' + (PERFIL_LOCAL ? ':' + PERFIL_LOCAL : '');
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const soles = (x) => 'S/ ' + (x || 0).toFixed(2);
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const LUGARES = { nevera: { n: 'Nevera', i: '🧊' }, congelador: { n: 'Congelador', i: '❄️' }, alacena: { n: 'Alacena', i: '🗄️' } };
const ALERGENOS = { gluten: 'Gluten', lactosa: 'Lactosa', huevo: 'Huevo', pescado: 'Pescado', frutos_secos: 'Frutos secos' };

// ---------------- Estado ----------------
const ESTADO_INICIAL = () => ({
  recetasPropias: [],
  favoritos: [],
  plan: {},
  despensa: [
    { id: M.uid(), k: 'huevo', q: 6, u: 'unid', lugar: 'nevera' },
    { id: M.uid(), k: 'arroz_integral', q: 1000, u: 'g', lugar: 'alacena' },
    { id: M.uid(), k: 'aceite_oliva', q: 500, u: 'ml', lugar: 'alacena' },
    { id: M.uid(), k: 'sal', q: 1000, u: 'g', lugar: 'alacena' },
    { id: M.uid(), k: 'limon', q: 6, u: 'unid', lugar: 'nevera' },
  ],
  lista: { desde: null, hasta: null, checks: {}, manuales: [], ocultarEnCasa: false },
  perfil: { nombreFamilia: 'Mi familia', familia: 4, kcal: 2000, pctP: 30, pctC: 40, pctG: 30, alergias: [], tiempoMax: 45, presupuestoPorcion: 10, batch: true, snacks: true, vegetariano: false, iaUrl: '', miNombre: '' },
  semana: null,
  compartida: null, // {codigo, nombre, dueño}
});
let S = cargar();
function cargar() {
  try { const s = JSON.parse(localStorage.getItem(CLAVE_LS)); if (s) return { ...ESTADO_INICIAL(), ...s, perfil: { ...ESTADO_INICIAL().perfil, ...s.perfil }, lista: { ...ESTADO_INICIAL().lista, ...s.lista } }; } catch (e) { /* estado corrupto: reinicia */ }
  return ESTADO_INICIAL();
}
function guardar() { localStorage.setItem(CLAVE_LS, JSON.stringify(S)); }
function commit() { guardar(); render(); if (S.compartida && S.compartida.dueño) programarPublicacion(); }

const UI = { vista: 'descubrir', filtroTipo: 'todos', filtroTag: null, busqueda: '', seleccion: null, trayTipo: 'todos', modoSuper: false, tabDespensa: 'despensa', tengo: [] };

function todasRecetas() { return [...RECETAS_BASE, ...S.recetasPropias]; }
function recetasPorId() { const o = {}; todasRecetas().forEach((r) => (o[r.id] = r)); return o; }
function semanaActual() { return S.semana || M.iso(M.lunesDe(new Date())); }
function fechasSemana() { return M.diasSemana(new Date(semanaActual() + 'T12:00:00')); }
function hoy() { return M.iso(new Date()); }

// ---------------- Navegación ----------------
const VISTAS = [
  { id: 'descubrir', n: 'Descubrir', i: '🏠' },
  { id: 'planificador', n: 'Planificador', i: '📅' },
  { id: 'recetas', n: 'Mis Recetas', i: '📖' },
  { id: 'compras', n: 'Compras', i: '🛒' },
  { id: 'despensa', n: 'Despensa', i: '🥫' },
];
function renderNav() {
  const pend = S.compartida && Sync.lista ? Sync.lista.items.filter((x) => !x.ok).length : listaActual().filter((x) => !x.enCasa && !S.lista.checks[x.clave]).length;
  const btns = VISTAS.map((v) => `<button class="navbtn ${UI.vista === v.id ? 'active' : ''}" data-act="ir" data-v="${v.id}"><span class="ico">${v.i}</span>${v.n}${v.id === 'compras' && pend ? `<span class="badge">${pend}</span>` : ''}</button>`).join('');
  $('#bottomnav').innerHTML = btns;
  $('#sidebar').innerHTML = `<div class="brand"><div class="brand-logo">🌿</div>NutriFlow</div>${btns}<div style="margin-top:auto" class="tiny">Datos guardados en este dispositivo.<br>${esc(S.perfil.nombreFamilia)} · ${S.perfil.familia} personas</div>`;
}
function render() {
  renderNav();
  const v = { descubrir: vDescubrir, planificador: vPlanificador, recetas: vRecetas, compras: vCompras, despensa: vDespensa }[UI.vista];
  $('#view').innerHTML = v();
  if (UI.vista === 'planificador') activarDnD();
}

// ---------------- Componentes ----------------
function fondo(r) { return r.img ? `background-image:url('${esc(r.img)}')` : `background:linear-gradient(135deg,${r.color[0]},${r.color[1]})`; }
function tarjeta(r) {
  const m = M.macrosReceta(r); const fav = S.favoritos.includes(r.id);
  return `<article class="rcard" data-act="ver" data-id="${r.id}">
    <div class="rimg" style="${fondo(r)}">${r.img ? '' : r.emoji}<span class="time">⏱ ${r.tiempo} min</span><button class="fav" data-act="fav" data-id="${r.id}" aria-label="Favorito">${fav ? '❤️' : '🤍'}</button></div>
    <div class="rbody"><h3>${esc(r.nombre)}</h3>
      <div class="rmeta"><span>🔥 ${m.kcal} kcal</span><span>💪 ${m.p} g prot.</span><span>${M.NOMBRE_COMIDA[r.tipo] || ''}</span></div>
      <div class="rtags">${(r.etiquetas || []).slice(0, 3).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
    </div></article>`;
}
function macrosHTML(m, mult = 1) {
  return `<div class="macros"><div class="macro k"><b>${Math.round(m.kcal * mult)}</b><span>kcal</span></div><div class="macro p"><b>${Math.round(m.p * mult)}g</b><span>Proteína</span></div><div class="macro c"><b>${Math.round(m.c * mult)}g</b><span>Carbos</span></div><div class="macro g"><b>${Math.round(m.g * mult)}g</b><span>Grasas</span></div></div>`;
}
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }
function abrirModal(html) { $('#modal-root').innerHTML = `<div class="overlay" data-act="cerrar-fondo"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`; }
function cerrarModal() { $('#modal-root').innerHTML = ''; }

// ================= 1. DESCUBRIR =================
function vDescubrir() {
  const byId = recetasPorId();
  const tot = M.totalesDia(S.plan, hoy(), byId);
  const pct = Math.min(100, Math.round((tot.kcal / S.perfil.kcal) * 100));
  const q = M.norm(UI.busqueda);
  const lista = todasRecetas().filter((r) =>
    (UI.filtroTipo === 'todos' || (UI.filtroTipo === 'favoritos' ? S.favoritos.includes(r.id) : r.tipo === UI.filtroTipo)) &&
    (!UI.filtroTag || (r.etiquetas || []).includes(UI.filtroTag)) &&
    (!q || M.norm(r.nombre).includes(q) || M.ingredientesDe(r).some((i) => M.norm(M.infoIng(i).n).includes(q))));
  const tipos = [['todos', 'Todas'], ['desayuno', '☀️ Desayunos'], ['almuerzo', '🍽️ Almuerzos'], ['cena', '🌙 Cenas'], ['snack', '🍏 Snacks'], ['favoritos', '❤️ Favoritas']];
  const comidasHoy = M.COMIDAS.map((m) => (S.plan[hoy()] || {})[m] || []).flat();
  return `
  <div class="topbar"><div class="brand mobile-only"><div class="brand-logo">🌿</div>NutriFlow</div>
    <button class="btn btn-soft btn-sm" data-act="ir" data-v="despensa" data-tab="tengo">🧊 ¿Qué hay en mi nevera?</button></div>
  <div class="hero">
    <div style="flex:1">
      <div class="tiny" style="color:#047857;font-weight:700">HOY · ${new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
      <h2>${comidasHoy.length ? `${tot.kcal} de ${S.perfil.kcal} kcal planificadas` : 'Aún no planificas el día de hoy'}</h2>
      <div class="bar ${pct > 105 ? 'over' : ''}" style="margin:10px 0;background:#fff"><i style="width:${pct}%"></i></div>
      <div class="row"><span class="tag gray">💪 ${tot.p} g proteína</span><span class="tag gray">🍞 ${tot.c} g carbos</span><span class="tag gray">🥑 ${tot.g} g grasas</span></div>
      <div class="row" style="margin-top:12px"><button class="btn btn-primary btn-sm" data-act="ir" data-v="planificador">Ver mi semana</button><button class="btn btn-ghost btn-sm" data-act="generar-modal">✨ Generar semana</button></div>
    </div>
    <div class="big">🥗</div>
  </div>
  <div style="margin-top:16px" class="search"><input class="input" id="buscar" placeholder="Busca recetas o ingredientes: quinua, pollo, palta…" value="${esc(UI.busqueda)}" data-input="buscar" /></div>
  <div class="chips" style="margin-top:12px">${tipos.map(([id, n]) => `<button class="chip ${UI.filtroTipo === id ? 'on' : ''}" data-act="filtro-tipo" data-v="${id}">${n}</button>`).join('')}</div>
  <div class="chips" style="margin-top:8px">${ETIQUETAS.map((t) => `<button class="chip ${UI.filtroTag === t ? 'on' : ''}" data-act="filtro-tag" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>
  <div class="section-title"><h2>Recetas saludables</h2><span class="tiny">${lista.length} recetas</span></div>
  ${lista.length ? `<div class="recipe-grid">${lista.map(tarjeta).join('')}</div>` : `<div class="empty"><div class="big">🔎</div>No hay recetas con esos filtros.</div>`}`;
}

// ================= Detalle de receta =================
function modalReceta(id, porciones) {
  const r = recetasPorId()[id]; if (!r) return;
  porciones = porciones || S.perfil.familia || r.porciones;
  const m = M.macrosReceta(r);
  const ings = M.escalar(r, porciones);
  const alerg = M.alergenosReceta(r);
  const fechas = fechasSemana();
  abrirModal(`
    <div class="sheet-hero" style="${fondo(r)}">${r.img ? '' : r.emoji}<button class="icon-btn" data-act="cerrar">✕</button></div>
    <div class="sheet-body">
      <div><div class="row" style="margin-bottom:6px">${(r.etiquetas || []).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
        <h2 style="font-size:22px">${esc(r.nombre)}</h2>
        <div class="rmeta" style="margin-top:6px"><span>⏱ ${r.tiempo} min</span><span>💰 ${soles(M.costoPorcion(r))}/porción</span>${alerg.length ? `<span>⚠️ ${alerg.map((a) => ALERGENOS[a]).join(', ')}</span>` : ''}</div></div>
      <div><div class="tiny" style="margin-bottom:6px;font-weight:700">POR PORCIÓN</div>${macrosHTML(m)}</div>
      <div class="row" style="justify-content:space-between"><b>Comensales</b>
        <div class="stepper"><button data-act="porc" data-id="${r.id}" data-n="${Math.max(1, porciones - 1)}">−</button><b>${porciones}</b><button data-act="porc" data-id="${r.id}" data-n="${porciones + 1}">+</button></div></div>
      <div class="chips">${[1, 2, 4, 6].map((n) => `<button class="chip ${n === porciones ? 'on' : ''}" data-act="porc" data-id="${r.id}" data-n="${n}">${n} ${n === 1 ? 'persona' : 'personas'}</button>`).join('')}</div>
      <div><h3 style="font-size:16px;margin-bottom:4px">Ingredientes <span class="tiny">(${porciones} porciones · ${Math.round(m.kcal * porciones)} kcal en total)</span></h3>
        ${ings.map((i) => `<div class="ing"><span>${esc(i.info.n || i.nombre)}</span><b>${M.formatearCantidad(i.q, i.u)}</b></div>`).join('')}</div>
      <div><h3 style="font-size:16px;margin-bottom:8px">Preparación</h3><ol class="steps">${(r.pasos || []).map((p) => `<li>${esc(p)}</li>`).join('') || '<li>Sin pasos registrados.</li>'}</ol></div>
      <div class="card" style="background:#F9FAFB;box-shadow:none">
        <b style="font-size:14px">Agregar al planificador</b>
        <div class="grid2" style="margin-top:8px">
          <select class="input" id="add-dia">${fechas.map((f, i) => `<option value="${f}" ${f === hoy() ? 'selected' : ''}>${DIAS[i]} ${f.slice(8)}</option>`).join('')}</select>
          <select class="input" id="add-comida">${M.COMIDAS.map((c) => `<option value="${c}" ${c === r.tipo ? 'selected' : ''}>${M.NOMBRE_COMIDA[c]}</option>`).join('')}</select>
        </div>
        <label class="row" style="margin-top:8px;font-size:13px"><input type="checkbox" id="add-batch"> 🍱 Cocinar doble porción (sobras para mañana)</label>
        <button class="btn btn-primary" style="width:100%;margin-top:10px" data-act="agregar-plan" data-id="${r.id}" data-p="${porciones}">Agregar al plan</button>
      </div>
      <div class="row">
        <button class="btn btn-soft" style="flex:1" data-act="saludable" data-id="${r.id}">✨ Hacerlo más saludable</button>
        <button class="btn btn-ghost" data-act="fav" data-id="${r.id}">${S.favoritos.includes(r.id) ? '❤️' : '🤍'}</button>
        ${r.propia ? `<button class="btn btn-danger" data-act="borrar-receta" data-id="${r.id}">🗑</button>` : ''}
      </div>
    </div>`);
}
function agregarAlPlan(rid, fecha, comida, porciones, batch) {
  S.plan[fecha] = S.plan[fecha] || {}; S.plan[fecha][comida] = S.plan[fecha][comida] || [];
  S.plan[fecha][comida].push({ id: M.uid(), rid, porciones: Number(porciones) || S.perfil.familia, batch: !!batch });
  if (batch) crearSobra(rid, fecha, comida, porciones);
}
function crearSobra(rid, fecha, comida, porciones, factor) {
  // Cena de hoy → almuerzo de mañana; almuerzo → cena de hoy... se prefiere el día siguiente
  const destino = M.sumarDias(fecha, 1); const dc = comida === 'cena' || comida === 'desayuno' ? 'almuerzo' : 'cena';
  S.plan[destino] = S.plan[destino] || {}; S.plan[destino][dc] = S.plan[destino][dc] || [];
  S.plan[destino][dc].push({ id: M.uid(), rid, porciones: Number(porciones) || S.perfil.familia, factor, sobraDe: fecha });
  return { destino, dc };
}

function modalSaludable(id) {
  const r = recetasPorId()[id]; const h = M.hacerMasSaludable(r);
  const dk = h.antes.kcal - h.despues.kcal;
  abrirModal(`
    <div class="sheet-head"><h2 style="font-size:20px">✨ Versión más saludable</h2><button class="icon-btn" data-act="cerrar">✕</button></div>
    <div class="sheet-body">
      <div class="muted">${esc(r.nombre)}</div>
      ${h.cambios.map((c) => `<div class="swap"><b>${esc(c.de)}</b> <span class="arrow">→</span> <b>${esc(c.a)}</b><div class="tiny" style="margin-top:4px;color:#065F46">${esc(c.motivo)}${c.ahorro > 0 ? ` · −${c.ahorro} kcal/porción` : ''}</div></div>`).join('')}
      <div class="grid2"><div><div class="tiny" style="font-weight:700;margin-bottom:6px">ANTES</div>${macrosHTML(h.antes)}</div><div><div class="tiny" style="font-weight:700;margin-bottom:6px">DESPUÉS</div>${macrosHTML(h.despues)}</div></div>
      <div class="card" style="box-shadow:none;background:var(--accent-l);text-align:center"><b style="font-size:20px;color:var(--accent-d)">${dk > 0 ? `−${dk} kcal por porción` : 'Receta ya optimizada'}</b>${dk > 0 ? `<div class="tiny">${Math.round((dk / h.antes.kcal) * 100)}% menos energía · ${(h.despues.g - h.antes.g).toFixed(1)} g de grasa</div>` : ''}</div>
      ${S.perfil.iaUrl ? `<button class="btn btn-ghost" data-act="ia-saludable" data-id="${r.id}">🤖 Pedir más ideas a la IA</button><div id="ia-out"></div>` : ''}
      <div class="row"><button class="btn btn-primary" style="flex:1" data-act="guardar-saludable" data-id="${r.id}" ${h.cambios.every((c) => !c.ahorro) ? 'disabled' : ''}>Guardar como nueva receta</button><button class="btn btn-ghost" data-act="ver" data-id="${r.id}">Volver</button></div>
    </div>`);
}

// ================= 2. PLANIFICADOR =================
function vPlanificador() {
  const byId = recetasPorId(); const fechas = fechasSemana();
  const totales = fechas.map((f) => M.totalesDia(S.plan, f, byId));
  const conComida = totales.filter((t) => t.kcal > 0);
  const prom = conComida.length ? Math.round(conComida.reduce((a, b) => a + b.kcal, 0) / conComida.length) : 0;
  const promP = conComida.length ? Math.round(conComida.reduce((a, b) => a + b.p, 0) / conComida.length) : 0;
  const huecos = fechas.reduce((a, f) => a + ['desayuno', 'almuerzo', 'cena'].filter((m) => !((S.plan[f] || {})[m] || []).length).length, 0);
  const cocinas = fechas.reduce((a, f) => a + M.COMIDAS.reduce((b, m) => b + ((S.plan[f] || {})[m] || []).filter((e) => !e.sobraDe).length, 0), 0);
  const d0 = new Date(fechas[0] + 'T12:00:00'), d6 = new Date(fechas[6] + 'T12:00:00');
  const rango = `${d0.getDate()} ${d0.toLocaleDateString('es-PE', { month: 'short' })} – ${d6.getDate()} ${d6.toLocaleDateString('es-PE', { month: 'short' })}`;
  const tray = todasRecetas().filter((r) => UI.trayTipo === 'todos' || r.tipo === UI.trayTipo);
  return `
  <div class="topbar"><h1>Planificador</h1>
    <div class="week-nav"><button class="icon-btn" data-act="semana" data-n="-7">‹</button><b style="font-size:14px;min-width:120px;text-align:center">${rango}</b><button class="icon-btn" data-act="semana" data-n="7">›</button></div></div>
  <div class="kpis">
    <div class="kpi"><span>Promedio diario / persona</span><b>${prom} <small class="tiny">/ ${S.perfil.kcal} kcal</small></b></div>
    <div class="kpi"><span>Proteína promedio</span><b>${promP} g</b></div>
    <div class="kpi"><span>Comidas sin planificar</span><b>${huecos}</b></div>
    <div class="kpi"><span>Veces que se cocina</span><b>${cocinas}</b></div>
  </div>
  <div class="row" style="margin:14px 0">
    <button class="btn btn-primary" data-act="generar-modal">✨ Generar semana con IA</button>
    <button class="btn btn-soft" data-act="lista-semana">🛒 Lista de compras</button>
    <button class="btn btn-ghost" data-act="limpiar-semana">Limpiar</button>
  </div>
  <div class="planner-tip">${UI.seleccion ? `👆 Toca un espacio del calendario para colocar <b>${esc(byId[UI.seleccion].nombre)}</b> · <a href="#" data-act="desel">cancelar</a>` : '🖱️ Arrastra una receta al calendario (o tócala y luego toca el espacio). Toca una comida planificada para editarla o cocinar doble.'}</div>
  <div class="chips" style="margin-top:10px">${[['todos', 'Todas'], ['desayuno', 'Desayunos'], ['almuerzo', 'Almuerzos'], ['cena', 'Cenas'], ['snack', 'Snacks']].map(([id, n]) => `<button class="chip ${UI.trayTipo === id ? 'on' : ''}" data-act="tray-tipo" data-v="${id}">${n}</button>`).join('')}</div>
  <div class="tray">${tray.map((r) => `<div class="pill ${UI.seleccion === r.id ? 'sel' : ''}" draggable="true" data-drag-rid="${r.id}" data-act="sel" data-id="${r.id}"><span style="font-size:18px">${r.emoji}</span>${esc(r.nombre.length > 28 ? r.nombre.slice(0, 26) + '…' : r.nombre)}</div>`).join('')}</div>
  <div class="week">${fechas.map((f, i) => {
    const t = totales[i]; const pct = Math.min(100, Math.round((t.kcal / S.perfil.kcal) * 100));
    return `<div class="day ${f === hoy() ? 'today' : ''}">
      <div class="day-h"><b>${DIAS[i]}</b><span>${f.slice(8)}/${f.slice(5, 7)}</span></div>
      ${M.COMIDAS.map((m) => `<div class="slot" data-drop="${f}|${m}" data-act="slot" data-f="${f}" data-m="${m}">
        <div class="slot-h">${M.NOMBRE_COMIDA[m]}<button data-act="picker" data-f="${f}" data-m="${m}" aria-label="Agregar">+</button></div>
        ${((S.plan[f] || {})[m] || []).map((e) => { const r = byId[e.rid]; if (!r) return ''; return `<div class="meal ${e.sobraDe ? 'sobra' : ''} ${e.batch ? 'batch' : ''}" draggable="true" data-drag-move="${f}|${m}|${e.id}" data-act="entrada" data-f="${f}" data-m="${m}" data-e="${e.id}"><span class="em">${r.emoji}</span><span class="nm">${e.sobraDe ? '♻️ ' : ''}${e.batch ? '🍱 ' : ''}${esc(r.nombre)}</span></div>`; }).join('')}
      </div>`).join('')}
      <div class="day-kcal"><span>🔥 ${t.kcal} kcal</span><span>${t.p} g P</span></div>
      <div class="bar ${pct > 110 ? 'over' : ''}"><i style="width:${pct}%"></i></div>
    </div>`;
  }).join('')}</div>
  <div class="tiny" style="margin-top:8px">🍱 = se cocina doble · ♻️ = sobras (no suma a la lista de compras) · kcal por persona.</div>`;
}
function activarDnD() {
  document.querySelectorAll('[data-drag-rid]').forEach((el) => el.addEventListener('dragstart', (ev) => ev.dataTransfer.setData('text/plain', 'rid:' + el.dataset.dragRid)));
  document.querySelectorAll('[data-drag-move]').forEach((el) => el.addEventListener('dragstart', (ev) => { ev.stopPropagation(); ev.dataTransfer.setData('text/plain', 'mv:' + el.dataset.dragMove); }));
  document.querySelectorAll('[data-drop]').forEach((el) => {
    el.addEventListener('dragover', (ev) => { ev.preventDefault(); el.classList.add('drag'); });
    el.addEventListener('dragleave', () => el.classList.remove('drag'));
    el.addEventListener('drop', (ev) => {
      ev.preventDefault(); el.classList.remove('drag');
      const [f, m] = el.dataset.drop.split('|'); const d = ev.dataTransfer.getData('text/plain');
      if (d.startsWith('rid:')) { agregarAlPlan(d.slice(4), f, m, S.perfil.familia, false); commit(); }
      if (d.startsWith('mv:')) {
        const [f0, m0, id] = d.slice(3).split('|'); const arr = (S.plan[f0] || {})[m0] || []; const ix = arr.findIndex((x) => x.id === id);
        if (ix < 0) return; const [e] = arr.splice(ix, 1);
        S.plan[f] = S.plan[f] || {}; (S.plan[f][m] = S.plan[f][m] || []).push(e); commit();
      }
    });
  });
}
function modalPicker(f, m) {
  const recs = todasRecetas().sort((a, b) => (b.tipo === m) - (a.tipo === m));
  abrirModal(`<div class="sheet-head"><h2 style="font-size:18px">${M.NOMBRE_COMIDA[m]} · ${f.slice(8)}/${f.slice(5, 7)}</h2><button class="icon-btn" data-act="cerrar">✕</button></div>
    <div class="sheet-body">${recs.map((r) => { const mm = M.macrosReceta(r); return `<button class="meal" style="padding:10px;font-size:14px;text-align:left" data-act="pick" data-id="${r.id}" data-f="${f}" data-m="${m}"><span class="em" style="font-size:24px">${r.emoji}</span><span class="nm">${esc(r.nombre)}<br><span class="tiny">${mm.kcal} kcal · ${mm.p} g prot · ${r.tiempo} min</span></span>${r.tipo === m ? '<span class="tag">Sugerida</span>' : ''}</button>`; }).join('')}</div>`);
}
function modalEntrada(f, m, eid) {
  const e = ((S.plan[f] || {})[m] || []).find((x) => x.id === eid); if (!e) return;
  const r = recetasPorId()[e.rid]; const mm = M.macrosReceta(r);
  abrirModal(`<div class="sheet-head"><h2 style="font-size:18px">${r.emoji} ${esc(r.nombre)}</h2><button class="icon-btn" data-act="cerrar">✕</button></div>
    <div class="sheet-body">
      <div class="muted">${M.NOMBRE_COMIDA[m]} · ${new Date(f + 'T12:00:00').toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric' })}${e.sobraDe ? ' · ♻️ sobras de ' + new Date(e.sobraDe + 'T12:00:00').toLocaleDateString('es-PE', { weekday: 'long' }) : ''}</div>
      ${macrosHTML(mm, e.factor || 1)}<div class="tiny">Por persona${e.factor && e.factor !== 1 ? ` (porción ajustada ×${e.factor} para tu meta)` : ''}.</div>
      <div class="row" style="justify-content:space-between"><b>Comensales</b><div class="stepper"><button data-act="entrada-porc" data-f="${f}" data-m="${m}" data-e="${eid}" data-n="-1">−</button><b>${e.porciones}</b><button data-act="entrada-porc" data-f="${f}" data-m="${m}" data-e="${eid}" data-n="1">+</button></div></div>
      ${e.sobraDe ? '<div class="swap">Estas son sobras: no se agregan ingredientes a la lista de compras.</div>' : `<label class="row" style="font-size:14px"><input type="checkbox" data-act="toggle-batch" data-f="${f}" data-m="${m}" data-e="${eid}" ${e.batch ? 'checked' : ''}> 🍱 Cocinar doble porción y guardar para mañana (batch cooking)</label>`}
      <div class="row"><button class="btn btn-ghost" style="flex:1" data-act="ver" data-id="${r.id}">Ver receta</button><button class="btn btn-danger" data-act="quitar-entrada" data-f="${f}" data-m="${m}" data-e="${eid}">Quitar</button></div>
    </div>`);
}
function modalGenerar() {
  const p = S.perfil;
  abrirModal(`<div class="sheet-head"><h2 style="font-size:20px">✨ Generar semana automáticamente</h2><button class="icon-btn" data-act="cerrar">✕</button></div>
    <div class="sheet-body">
      <div class="muted" style="font-size:14px">Rellena desayunos, almuerzos y cenas de la semana visible respetando tus metas. Puedes ajustar todo después con arrastrar y soltar.</div>
      <div class="grid2">
        <label class="field">Calorías diarias por persona<input class="input" type="number" id="g-kcal" value="${p.kcal}" step="50"></label>
        <label class="field">Personas en casa<input class="input" type="number" id="g-fam" value="${p.familia}" min="1"></label>
      </div>
      <div class="grid3">
        <label class="field">Proteína %<input class="input" type="number" id="g-p" value="${p.pctP}"></label>
        <label class="field">Carbos %<input class="input" type="number" id="g-c" value="${p.pctC}"></label>
        <label class="field">Grasas %<input class="input" type="number" id="g-g" value="${p.pctG}"></label>
      </div>
      <div class="grid2">
        <label class="field">Tiempo máx. de cocina (min)<input class="input" type="number" id="g-t" value="${p.tiempoMax}"></label>
        <label class="field">Presupuesto por porción (S/)<input class="input" type="number" id="g-b" value="${p.presupuestoPorcion}" step="0.5"></label>
      </div>
      <div><div class="tiny" style="font-weight:700;margin-bottom:6px">ALERGIAS / EXCLUSIONES</div><div class="row">${Object.entries(ALERGENOS).map(([k, n]) => `<label class="chip"><input type="checkbox" class="g-al" value="${k}" ${p.alergias.includes(k) ? 'checked' : ''}> ${n}</label>`).join('')}</div></div>
      <label class="row" style="font-size:14px"><input type="checkbox" id="g-batch" ${p.batch ? 'checked' : ''}> 🍱 Usar batch cooking (cenas dobles → almuerzo del día siguiente)</label>
      <label class="row" style="font-size:14px"><input type="checkbox" id="g-snack" ${p.snacks ? 'checked' : ''}> 🍏 Incluir snacks</label>
      <label class="row" style="font-size:14px"><input type="checkbox" id="g-veg" ${p.vegetariano ? 'checked' : ''}> 🥦 Solo vegetariano</label>
      <label class="row" style="font-size:14px"><input type="checkbox" id="g-sobre"> Reemplazar lo que ya planifiqué</label>
      <button class="btn btn-primary" data-act="generar">Generar mi semana</button>
    </div>`);
}

// ================= 3. MIS RECETAS =================
function vRecetas() {
  const propias = S.recetasPropias; const favs = todasRecetas().filter((r) => S.favoritos.includes(r.id));
  return `<div class="topbar"><h1>Mis Recetas</h1></div>
  <div class="card">
    <h2 style="font-size:17px">📥 Importador universal</h2>
    <p class="muted" style="font-size:14px;margin:6px 0 12px">Pega un enlace (blog, YouTube, TikTok, Instagram) o el texto de una receta. Extraemos título, ingredientes estandarizados, pasos, tiempo y macros.</p>
    <input class="input" id="imp-url" placeholder="https://… enlace de la receta" />
    <div class="tiny" style="margin:8px 0;text-align:center">— o pega el texto —</div>
    <textarea class="input" id="imp-txt" rows="7" placeholder="Pollo al horno con verduras&#10;4 porciones · 40 minutos&#10;Ingredientes&#10;600 g de pechuga de pollo&#10;2 zanahorias&#10;1 cda de aceite de oliva&#10;Preparación&#10;1. Precalienta el horno a 200 °C…"></textarea>
    <div class="row" style="margin-top:10px"><button class="btn btn-primary" data-act="importar">✨ Importar receta</button><span class="tiny">${S.perfil.iaUrl ? '🤖 IA conectada' : 'Modo local · enlaces de redes sociales requieren conectar la IA (Despensa › Perfil)'}</span></div>
    <div id="imp-msg"></div>
  </div>
  <div class="section-title"><h2>Creadas o importadas</h2><span class="tiny">${propias.length}</span></div>
  ${propias.length ? `<div class="recipe-grid">${propias.map(tarjeta).join('')}</div>` : '<div class="empty"><div class="big">📖</div>Aún no tienes recetas propias. Importa la primera arriba.</div>'}
  <div class="section-title"><h2>Favoritas</h2><span class="tiny">${favs.length}</span></div>
  ${favs.length ? `<div class="recipe-grid">${favs.map(tarjeta).join('')}</div>` : '<div class="empty">Toca 🤍 en cualquier receta para guardarla aquí.</div>'}`;
}
async function importar() {
  const url = $('#imp-url').value.trim(); const txt = $('#imp-txt').value.trim(); const msg = $('#imp-msg');
  msg.innerHTML = '<p class="muted">Procesando…</p>';
  try {
    let receta = null;
    if (url) {
      if (S.perfil.iaUrl) receta = await importarConIA({ url });
      if (!receta) {
        try { const res = await fetch(url); receta = M.desdeJsonLd(await res.text()); } catch (e) { /* CORS: el sitio no permite lectura directa */ }
      }
      if (!receta) throw new Error('No pude leer ese enlace desde el navegador (el sitio lo bloquea o es un video). Pega el texto de la receta, o conecta la IA en Despensa › Perfil para importar desde YouTube/TikTok/Instagram.');
    } else if (txt) {
      receta = S.perfil.iaUrl ? (await importarConIA({ texto: txt })) || M.importarTexto(txt) : M.importarTexto(txt);
    } else throw new Error('Pega un enlace o el texto de la receta.');
    receta.propia = true; receta.id = receta.id || 'u' + Date.now().toString(36);
    receta.color = receta.color || ['#E0E7FF', '#D1FAE5']; receta.emoji = receta.emoji || '🍽️';
    S.recetasPropias.push(receta); commit(); modalReceta(receta.id);
    toast('Receta importada: ' + receta.nombre);
  } catch (e) { msg.innerHTML = `<p style="color:var(--danger);font-size:14px">${esc(e.message)}</p>`; }
}
// Contrato con el Worker de IA (opcional): POST {modo, url|texto} → {respuesta: texto de receta o JSON}
async function llamarIA(modo, payload) {
  const res = await fetch(S.perfil.iaUrl.replace(/\/$/, ''), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ modo, ...payload }) });
  if (!res.ok) throw new Error('La IA respondió con error ' + res.status);
  return (await res.json()).respuesta;
}
async function importarConIA(payload) {
  try {
    const r = await llamarIA('nutriflow_importar', payload);
    if (!r) return null;
    if (typeof r === 'string') return M.importarTexto(r);
    if (r.ingredientes) return M.importarTexto([r.nombre, `${r.porciones || 2} porciones, ${r.tiempo || 30} minutos`, 'Ingredientes', ...r.ingredientes, 'Preparación', ...(r.pasos || [])].join('\n'));
    return null;
  } catch (e) { toast('IA no disponible, uso el importador local.'); return null; }
}

// ================= 4. LISTA DE COMPRAS =================
function rangoLista() { const f = fechasSemana(); return { desde: S.lista.desde || f[0], hasta: S.lista.hasta || f[6] }; }
function fechasEntre(a, b) { const out = []; let x = a; while (x <= b && out.length < 62) { out.push(x); x = M.sumarDias(x, 1); } return out; }
function listaActual() {
  const { desde, hasta } = rangoLista();
  return M.generarLista({ plan: S.plan, fechas: fechasEntre(desde, hasta), recetasPorId: recetasPorId(), despensa: S.despensa });
}
function vCompras() {
  if (S.compartida) return vComprasCompartida();
  const { desde, hasta } = rangoLista(); const items = listaActual(); const man = S.lista.manuales;
  const porComprar = items.filter((x) => !x.enCasa);
  const hechos = porComprar.filter((x) => S.lista.checks[x.clave]).length + man.filter((x) => x.ok).length;
  const total = porComprar.length + man.length;
  const costo = porComprar.reduce((a, b) => a + b.costo, 0);
  const ahorro = items.filter((x) => x.tengo > 0).length;
  const grupos = Object.entries(PASILLOS).sort((a, b) => a[1].orden - b[1].orden).map(([cat, p]) => {
    let its = items.filter((x) => x.cat === cat && (!S.lista.ocultarEnCasa || !x.enCasa));
    its.sort((a, b) => (a.enCasa - b.enCasa) || a.nombre.localeCompare(b.nombre));
    const mans = man.filter((x) => x.cat === cat);
    if (!its.length && !mans.length) return '';
    return `<div class="aisle"><div class="aisle-h">${p.icono} ${p.nombre}<span class="count">${its.length + mans.length}</span></div><div class="card" style="padding:0 4px">
      ${its.map((x) => { const ok = S.lista.checks[x.clave] || x.enCasa; return `<div class="item ${ok ? 'done' : ''}" data-act="check" data-k="${esc(x.clave)}"><span class="check">${ok ? '✓' : ''}</span>
        <span class="iname">${esc(x.nombre)}${UI.modoSuper ? '' : `<small>${x.enCasa ? '🏠 Ya tienes en casa' : x.parcial ? `🏠 Tienes ${M.textoCantidad(x.tengo, x.unidad)} · necesitas ${M.textoCantidad(x.total, x.unidad)}` : esc(x.recetas.slice(0, 2).join(' · ')) + (x.recetas.length > 2 ? ` +${x.recetas.length - 2}` : '')}</small>`}</span>
        <span class="iqty">${x.enCasa ? '—' : M.textoCantidad(x.comprar, x.unidad)}${!UI.modoSuper && x.costo ? `<br><span class="tiny">${soles(x.costo)}</span>` : ''}</span></div>`; }).join('')}
      ${mans.map((x) => `<div class="item ${x.ok ? 'done' : ''}" data-act="check-man" data-id="${x.id}"><span class="check">${x.ok ? '✓' : ''}</span><span class="iname">${esc(x.nombre)}<small>Agregado a mano</small></span><button class="x tiny" data-act="borrar-man" data-id="${x.id}">✕</button></div>`).join('')}
    </div></div>`;
  }).join('');
  return `<div class="topbar"><h1>Lista de compras</h1><button class="btn ${UI.modoSuper ? 'btn-primary' : 'btn-soft'} btn-sm" data-act="modo-super">🛒 Modo supermercado</button></div>
  ${UI.modoSuper ? '' : `<div class="card">
    <div class="grid2"><label class="field">Desde<input type="date" class="input" id="l-desde" value="${desde}" data-change="rango"></label><label class="field">Hasta<input type="date" class="input" id="l-hasta" value="${hasta}" data-change="rango"></label></div>
    <div class="row" style="margin-top:10px"><button class="btn btn-ghost btn-sm" data-act="lista-semana">Esta semana</button><button class="btn btn-ghost btn-sm" data-act="lista-prox">Próximos 3 días</button>
    <label class="row tiny" style="margin-left:auto"><input type="checkbox" data-act="ocultar-casa" ${S.lista.ocultarEnCasa ? 'checked' : ''}> Ocultar lo que ya tengo</label></div>
  </div>
  <div class="kpis" style="margin-top:12px">
    <div class="kpi"><span>Productos a comprar</span><b>${total}</b></div>
    <div class="kpi"><span>Costo estimado</span><b>${soles(costo)}</b></div>
    <div class="kpi"><span>Cubiertos por despensa</span><b>${ahorro}</b></div>
  </div>`}
  <div class="progress-top"><div class="row" style="justify-content:space-between;font-size:13px;font-weight:700;margin-bottom:6px"><span>${hechos} de ${total} en el carrito</span><span>${total ? Math.round((hechos / total) * 100) : 0}%</span></div><div class="bar"><i style="width:${total ? (hechos / total) * 100 : 0}%"></i></div></div>
  <div class="row" style="margin:10px 0 14px"><input class="input" id="man-txt" placeholder="Agregar ítem: papel toalla, detergente…" style="flex:1" data-enter="add-man"><button class="btn btn-primary" data-act="add-man">+</button></div>
  ${items.length || man.length ? `<div class="${UI.modoSuper ? 'market' : ''}">${grupos}</div>` : '<div class="empty"><div class="big">🧺</div>No hay comidas planificadas en este rango.<br><button class="btn btn-primary" style="margin-top:12px" data-act="ir" data-v="planificador">Ir al planificador</button></div>'}
  <div class="row" style="margin-top:8px">
    <button class="btn btn-primary" data-act="compartir-vivo">👨‍👩‍👧 Compartir en tiempo real</button>
    <button class="btn btn-soft" data-act="compartir-wsp">💬 Enviar por WhatsApp</button>
    <button class="btn btn-ghost" data-act="compartir-link">🔗 Enlace para compartir</button>
    <button class="btn btn-ghost" data-act="comprado-despensa">📦 Pasar comprados a despensa</button>
    <button class="btn btn-ghost" data-act="limpiar-checks">Desmarcar todo</button>
  </div>`;
}
function textoLista() {
  const items = listaActual().filter((x) => !x.enCasa && !S.lista.checks[x.clave]);
  const { desde, hasta } = rangoLista();
  let t = `🛒 *Lista NutriFlow* (${desde.slice(8)}/${desde.slice(5, 7)} al ${hasta.slice(8)}/${hasta.slice(5, 7)})\n`;
  Object.entries(PASILLOS).forEach(([cat, p]) => {
    const its = items.filter((x) => x.cat === cat); const mans = S.lista.manuales.filter((x) => x.cat === cat && !x.ok);
    if (!its.length && !mans.length) return;
    t += `\n${p.icono} *${p.nombre}*\n` + its.map((x) => `▫️ ${x.nombre} — ${M.textoCantidad(x.comprar, x.unidad)}`).join('\n') + (mans.length ? '\n' + mans.map((x) => `▫️ ${x.nombre}`).join('\n') : '') + '\n';
  });
  return t;
}
function enlaceCompartido() {
  const items = listaActual().filter((x) => !x.enCasa).map((x) => [x.nombre, M.textoCantidad(x.comprar, x.unidad), x.cat, S.lista.checks[x.clave] ? 1 : 0]);
  S.lista.manuales.forEach((x) => items.push([x.nombre, '', x.cat, x.ok ? 1 : 0]));
  const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(items)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return location.href.split('#')[0] + '#lista=' + b64;
}
function mostrarListaCompartida(b64) {
  let items; try { items = JSON.parse(decodeURIComponent(escape(atob(b64.replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return; }
  abrirModal(`<div class="sheet-head"><h2 style="font-size:20px">🛒 Lista compartida contigo</h2><button class="icon-btn" data-act="cerrar">✕</button></div>
    <div class="sheet-body market">${Object.entries(PASILLOS).map(([cat, p]) => { const its = items.filter((x) => x[2] === cat); return its.length ? `<div class="aisle-h">${p.icono} ${p.nombre}</div><div class="card" style="padding:0 4px">${its.map((x) => `<div class="item ${x[3] ? 'done' : ''}" data-act="toggle-local"><span class="check">${x[3] ? '✓' : ''}</span><span class="iname">${esc(x[0])}</span><span class="iqty">${esc(x[1])}</span></div>`).join('')}</div>` : ''; }).join('')}
    <button class="btn btn-primary" data-act="importar-compartida" data-b="${esc(b64)}">Agregar a mi lista</button></div>`);
}

// ================= 5. DESPENSA Y PERFIL =================
function vDespensa() {
  const t = UI.tabDespensa;
  return `<div class="topbar"><h1>Despensa y Perfil</h1></div>
  <div class="tabs"><button class="${t === 'despensa' ? 'on' : ''}" data-act="tab" data-v="despensa">🥫 Despensa</button><button class="${t === 'tengo' ? 'on' : ''}" data-act="tab" data-v="tengo">🧊 Cocinar con lo que tengo</button><button class="${t === 'perfil' ? 'on' : ''}" data-act="tab" data-v="perfil">👤 Perfil y metas</button></div>
  <div style="margin-top:16px">${t === 'despensa' ? tabDespensa() : t === 'tengo' ? tabTengo() : tabPerfil()}</div>`;
}
function opcionesIngredientes() { return Object.entries(INGREDIENTES).sort((a, b) => a[1].n.localeCompare(b[1].n)).map(([k, v]) => `<option value="${k}">${esc(v.n)}</option>`).join(''); }
function tabDespensa() {
  return `<div class="split"><div>
    ${Object.entries(LUGARES).map(([lk, l]) => { const its = S.despensa.filter((d) => d.lugar === lk); return `<div class="aisle-h" style="margin-top:8px">${l.i} ${l.n}<span class="count">${its.length}</span></div>
      <div class="card">${its.length ? its.map((d) => { const info = M.infoIng(d); return `<div class="pantry-item"><span class="place">${PASILLOS[info.cat]?.icono || '📦'}</span><span style="flex:1;font-weight:600">${esc(info.n)}</span>
        <input class="input" style="width:90px" type="number" value="${d.q}" data-change="desp-q" data-id="${d.id}"><span class="tiny" style="width:34px">${d.u}</span><button class="icon-btn" data-act="desp-borrar" data-id="${d.id}">🗑</button></div>`; }).join('') : '<div class="tiny">Vacío</div>'}</div>`; }).join('')}
  </div>
  <div class="card"><h3 style="font-size:16px;margin-bottom:10px">Agregar a la despensa</h3>
    <label class="field">Ingrediente<select class="input" id="d-k">${opcionesIngredientes()}</select></label>
    <div class="grid3" style="margin-top:10px">
      <label class="field">Cantidad<input class="input" type="number" id="d-q" value="1"></label>
      <label class="field">Unidad<select class="input" id="d-u"><option>unid</option><option>g</option><option>ml</option><option>kg</option><option>l</option></select></label>
      <label class="field">Lugar<select class="input" id="d-l">${Object.entries(LUGARES).map(([k, l]) => `<option value="${k}">${l.n}</option>`).join('')}</select></label>
    </div>
    <button class="btn btn-primary" style="width:100%;margin-top:12px" data-act="desp-add">Agregar</button>
    <p class="tiny" style="margin-top:10px">La lista de compras descuenta automáticamente lo que tienes aquí y lo marca como "Ya tienes en casa".</p>
  </div></div>`;
}
function tabTengo() {
  const sugeridos = [...new Set(S.despensa.map((d) => d.k).filter(Boolean))];
  const pool = [...new Set([...sugeridos, 'huevo', 'pollo', 'tomate', 'palta', 'espinaca', 'quinua', 'camote', 'atun', 'garbanzos', 'brocoli', 'yogur_griego', 'platano', 'avena', 'cebolla', 'zanahoria', 'pan_integral'])].filter((k) => INGREDIENTES[k] && !INGREDIENTES[k].basico);
  const res = UI.tengo.length ? M.cocinarConLoQueTengo(todasRecetas(), UI.tengo) : [];
  return `<div class="card"><b>Selecciona 3 o 4 ingredientes que tengas</b> <span class="tiny">(sal, aceite y especias se asumen en casa)</span>
    <div class="row" style="margin-top:10px">${pool.map((k) => `<button class="chip ${UI.tengo.includes(k) ? 'on' : ''}" data-act="tengo" data-k="${k}">${esc(INGREDIENTES[k].n)}</button>`).join('')}</div>
    <div class="row" style="margin-top:10px"><select class="input" id="tengo-extra" style="flex:1"><option value="">+ otro ingrediente…</option>${opcionesIngredientes()}</select><button class="btn btn-ghost" data-act="tengo-add">Añadir</button>${UI.tengo.length ? '<button class="btn btn-ghost" data-act="tengo-reset">Limpiar</button>' : ''}</div></div>
  ${UI.tengo.length ? `<div class="section-title"><h2>Puedes cocinar hoy</h2><span class="tiny">${res.length} recetas</span></div>
  <div class="recipe-grid">${res.map((x) => `<div>${tarjeta(x.r)}<div class="cover" style="margin:8px 4px"><div class="bar" style="flex:1"><i style="width:${Math.round(x.cobertura * 100)}%"></i></div>${Math.round(x.cobertura * 100)}%</div><div class="tiny" style="margin:0 4px">${x.faltan.length ? 'Te falta: ' + esc(x.faltan.join(', ')) : '✅ ¡Tienes todo!'}</div></div>`).join('')}</div>` : ''}`;
}
function tabPerfil() {
  const p = S.perfil;
  const kp = Math.round((p.kcal * p.pctP) / 400), kc = Math.round((p.kcal * p.pctC) / 400), kg = Math.round((p.kcal * p.pctG) / 900);
  return `<div class="split"><div class="card">
    <h3 style="font-size:16px;margin-bottom:12px">Familia y metas nutricionales</h3>
    <div class="grid2"><label class="field">Nombre de la familia<input class="input" data-perfil="nombreFamilia" value="${esc(p.nombreFamilia)}"></label><label class="field">Personas en casa<input class="input" type="number" min="1" data-perfil="familia" value="${p.familia}"></label></div>
    <label class="field" style="margin-top:10px">Calorías diarias por persona<input class="input" type="number" step="50" data-perfil="kcal" value="${p.kcal}"></label>
    <div class="grid3" style="margin-top:10px"><label class="field">Proteína %<input class="input" type="number" data-perfil="pctP" value="${p.pctP}"></label><label class="field">Carbos %<input class="input" type="number" data-perfil="pctC" value="${p.pctC}"></label><label class="field">Grasas %<input class="input" type="number" data-perfil="pctG" value="${p.pctG}"></label></div>
    ${p.pctP + p.pctC + p.pctG !== 100 ? `<div class="tag warn" style="margin-top:8px">Los % suman ${p.pctP + p.pctC + p.pctG}, deberían sumar 100</div>` : ''}
    <div style="margin-top:12px">${macrosHTML({ kcal: p.kcal, p: kp, c: kc, g: kg })}<div class="tiny" style="margin-top:6px">Meta diaria en gramos por persona.</div></div>
    <div class="grid2" style="margin-top:10px"><label class="field">Tiempo máx. de cocina (min)<input class="input" type="number" data-perfil="tiempoMax" value="${p.tiempoMax}"></label><label class="field">Presupuesto por porción (S/)<input class="input" type="number" step="0.5" data-perfil="presupuestoPorcion" value="${p.presupuestoPorcion}"></label></div>
    <div style="margin-top:12px"><div class="tiny" style="font-weight:700;margin-bottom:6px">ALERGIAS</div><div class="row">${Object.entries(ALERGENOS).map(([k, n]) => `<button class="chip ${p.alergias.includes(k) ? 'on' : ''}" data-act="alergia" data-k="${k}">${n}</button>`).join('')}</div></div>
  </div>
  <div class="card"><h3 style="font-size:16px;margin-bottom:8px">🤖 Conexión de IA (opcional)</h3>
    <p class="tiny">Para importar desde YouTube/TikTok/Instagram y pedir sugerencias más creativas. Usa la URL de tu Worker (la llave de Anthropic vive allí, nunca en el navegador).</p>
    <input class="input" data-perfil="iaUrl" placeholder="https://tu-worker.workers.dev/nutriflow" value="${esc(p.iaUrl)}" style="margin-top:8px">
    <h3 style="font-size:16px;margin:18px 0 8px">Datos</h3>
    <div class="row"><button class="btn btn-ghost btn-sm" data-act="exportar">⬇️ Exportar respaldo</button><label class="btn btn-ghost btn-sm">⬆️ Importar respaldo<input type="file" accept=".json" data-change="importar-respaldo" hidden></label><button class="btn btn-danger btn-sm" data-act="reset">Reiniciar app</button></div>
  </div></div>`;
}

// ---------------- Eventos ----------------
document.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act; const d = el.dataset;
  if (a === 'cerrar-fondo') { if (ev.target === el) cerrarModal(); return; }
  if (['fav', 'borrar-man', 'picker'].includes(a)) ev.stopPropagation();
  switch (a) {
    case 'ir': UI.vista = d.v; if (d.tab) UI.tabDespensa = d.tab; cerrarModal(); render(); window.scrollTo(0, 0); break;
    case 'cerrar': cerrarModal(); break;
    case 'ver': modalReceta(d.id); break;
    case 'fav': ev.preventDefault(); S.favoritos = S.favoritos.includes(d.id) ? S.favoritos.filter((x) => x !== d.id) : [...S.favoritos, d.id]; guardar(); render(); if ($('.sheet')) modalReceta(d.id); break;
    case 'porc': modalReceta(d.id, Number(d.n)); break;
    case 'filtro-tipo': UI.filtroTipo = d.v; render(); break;
    case 'filtro-tag': UI.filtroTag = UI.filtroTag === d.v ? null : d.v; render(); break;
    case 'agregar-plan': { const f = $('#add-dia').value, m = $('#add-comida').value, b = $('#add-batch').checked; agregarAlPlan(d.id, f, m, d.p, b); cerrarModal(); commit(); toast(b ? 'Agregada (doble) + sobras para mañana ♻️' : 'Agregada al planificador ✓'); break; }
    case 'saludable': modalSaludable(d.id); break;
    case 'guardar-saludable': { const h = M.hacerMasSaludable(recetasPorId()[d.id]); const n = { ...h.receta, id: 'u' + Date.now().toString(36), propia: true, etiquetas: [...new Set([...(h.receta.etiquetas || []), 'Baja en calorías'])] }; S.recetasPropias.push(n); commit(); modalReceta(n.id); toast('Versión saludable guardada en Mis Recetas'); break; }
    case 'ia-saludable': { const out = $('#ia-out'); out.innerHTML = '<p class="tiny">Consultando…</p>'; try { const r = recetasPorId()[d.id]; const txt = await llamarIA('nutriflow_saludable', { texto: r.nombre + '\n' + M.escalar(r, r.porciones).map((i) => M.formatearCantidad(i.q, i.u) + ' ' + i.info.n).join('\n') }); out.innerHTML = `<div class="swap" style="white-space:pre-wrap">${esc(typeof txt === 'string' ? txt : JSON.stringify(txt, null, 2))}</div>`; } catch (e) { out.innerHTML = `<p class="tiny" style="color:var(--danger)">${esc(e.message)}</p>`; } break; }
    case 'borrar-receta': if (confirm('¿Eliminar esta receta?')) { S.recetasPropias = S.recetasPropias.filter((r) => r.id !== d.id); Object.values(S.plan).forEach((dia) => M.COMIDAS.forEach((m) => { if (dia[m]) dia[m] = dia[m].filter((e) => e.rid !== d.id); })); cerrarModal(); commit(); } break;
    // Planificador
    case 'semana': S.semana = M.sumarDias(semanaActual(), Number(d.n)); S.lista.desde = S.lista.hasta = null; commit(); break;
    case 'tray-tipo': UI.trayTipo = d.v; render(); break;
    case 'sel': UI.seleccion = UI.seleccion === d.id ? null : d.id; render(); break;
    case 'desel': ev.preventDefault(); UI.seleccion = null; render(); break;
    case 'slot': if (UI.seleccion && !ev.target.closest('.meal')) { agregarAlPlan(UI.seleccion, d.f, d.m, S.perfil.familia, false); commit(); toast('Agregada ✓'); } break;
    case 'picker': modalPicker(d.f, d.m); break;
    case 'pick': agregarAlPlan(d.id, d.f, d.m, S.perfil.familia, false); cerrarModal(); commit(); break;
    case 'entrada': ev.stopPropagation(); if (UI.seleccion) { agregarAlPlan(UI.seleccion, d.f, d.m, S.perfil.familia, false); commit(); toast('Agregada ✓'); } else modalEntrada(d.f, d.m, d.e); break;
    case 'entrada-porc': { const e = S.plan[d.f][d.m].find((x) => x.id === d.e); e.porciones = Math.max(1, e.porciones + Number(d.n)); commit(); modalEntrada(d.f, d.m, d.e); break; }
    case 'toggle-batch': {
      const e = S.plan[d.f][d.m].find((x) => x.id === d.e); e.batch = el.checked;
      if (e.batch) { const s = crearSobra(e.rid, d.f, d.m, e.porciones, e.factor); toast(`Sobras programadas: ${M.NOMBRE_COMIDA[s.dc]} del día siguiente ♻️`); }
      else Object.values(S.plan).forEach((dia) => M.COMIDAS.forEach((m) => { if (dia[m]) dia[m] = dia[m].filter((x) => !(x.sobraDe === d.f && x.rid === e.rid)); }));
      commit(); modalEntrada(d.f, d.m, d.e); break;
    }
    case 'quitar-entrada': { const e = S.plan[d.f][d.m].find((x) => x.id === d.e); S.plan[d.f][d.m] = S.plan[d.f][d.m].filter((x) => x.id !== d.e); if (e && e.batch) Object.values(S.plan).forEach((dia) => M.COMIDAS.forEach((m) => { if (dia[m]) dia[m] = dia[m].filter((x) => !(x.sobraDe === d.f && x.rid === e.rid)); })); cerrarModal(); commit(); break; }
    case 'limpiar-semana': if (confirm('¿Vaciar el plan de esta semana?')) { fechasSemana().forEach((f) => delete S.plan[f]); commit(); } break;
    case 'generar-modal': modalGenerar(); break;
    case 'generar': {
      const p = S.perfil;
      Object.assign(p, { kcal: +$('#g-kcal').value, familia: +$('#g-fam').value || 1, pctP: +$('#g-p').value, pctC: +$('#g-c').value, pctG: +$('#g-g').value, tiempoMax: +$('#g-t').value, presupuestoPorcion: +$('#g-b').value, batch: $('#g-batch').checked, snacks: $('#g-snack').checked, vegetariano: $('#g-veg').checked, alergias: [...document.querySelectorAll('.g-al:checked')].map((x) => x.value) });
      const antes = Object.keys(S.plan).length;
      S.plan = M.generarSemana({ recetas: todasRecetas(), fechas: fechasSemana(), perfil: p, planActual: S.plan, sobrescribir: $('#g-sobre').checked });
      const vacios = fechasSemana().filter((f) => !((S.plan[f] || {}).cena || []).length).length;
      cerrarModal(); UI.vista = 'planificador'; commit();
      toast(vacios ? 'Algunas comidas quedaron vacías: relaja alergias, tiempo o presupuesto.' : '¡Semana generada! Ajusta lo que quieras ✨'); void antes; break;
    }
    // Compras
    case 'lista-semana': { const f = fechasSemana(); S.lista.desde = f[0]; S.lista.hasta = f[6]; UI.vista = 'compras'; commit(); break; }
    case 'lista-prox': S.lista.desde = hoy(); S.lista.hasta = M.sumarDias(hoy(), 2); commit(); break;
    case 'check': { const k = d.k; S.lista.checks[k] = !S.lista.checks[k]; commit(); break; }
    case 'check-man': { const x = S.lista.manuales.find((m) => m.id === d.id); x.ok = !x.ok; commit(); break; }
    case 'borrar-man': S.lista.manuales = S.lista.manuales.filter((m) => m.id !== d.id); commit(); break;
    case 'add-man': agregarManual(); break;
    case 'modo-super': UI.modoSuper = !UI.modoSuper; if (S.compartida) Sync.presencia({ enSuper: UI.modoSuper }); render(); break;
    case 'ocultar-casa': S.lista.ocultarEnCasa = el.checked; commit(); break;
    case 'limpiar-checks': if (S.compartida) { if (confirm('¿Desmarcar todo para toda la familia?')) Sync.reiniciar(); break; } S.lista.checks = {}; S.lista.manuales.forEach((m) => (m.ok = false)); commit(); break;
    case 'compartir-wsp': window.open('https://wa.me/?text=' + encodeURIComponent(textoLista()), '_blank'); break;
    case 'compartir-link': {
      const url = enlaceCompartido();
      if (navigator.share) { try { await navigator.share({ title: 'Lista de compras NutriFlow', text: 'Nuestra lista de compras de la semana', url }); } catch (e) { /* cancelado */ } }
      else { try { await navigator.clipboard.writeText(url); toast('Enlace copiado 📋'); } catch (e) { prompt('Copia este enlace:', url); } }
      break;
    }
    case 'importar-compartida': { let items = JSON.parse(decodeURIComponent(escape(atob(d.b.replace(/-/g, '+').replace(/_/g, '/'))))); items.forEach((x) => S.lista.manuales.push({ id: M.uid(), nombre: x[0] + (x[1] ? ' — ' + x[1] : ''), cat: x[2], ok: !!x[3] })); history.replaceState(null, '', location.pathname); cerrarModal(); UI.vista = 'compras'; commit(); break; }
    case 'toggle-local': el.classList.toggle('done'); el.querySelector('.check').textContent = el.classList.contains('done') ? '✓' : ''; break;
    case 'comprado-despensa': {
      const its = S.compartida ? comprasCompartidasMarcadas() : listaActual().filter((x) => S.lista.checks[x.clave] && !x.enCasa && !x.clave.startsWith('x:'));
      if (!its.length) { toast('Marca primero los productos comprados'); break; }
      its.forEach((x) => { const lugar = ['carnes', 'lacteos', 'frutas'].includes(x.cat) ? 'nevera' : x.cat === 'congelados' ? 'congelador' : 'alacena'; const ex = S.despensa.find((dd) => dd.k === x.clave && dd.u === x.unidad); if (ex) ex.q = Number(ex.q) + x.comprar; else S.despensa.push({ id: M.uid(), k: x.clave, q: x.comprar, u: x.unidad, lugar }); if (S.compartida) Sync.borrar(x.clave); else delete S.lista.checks[x.clave]; });
      commit(); toast(`${its.length} productos pasaron a la despensa 📦`); break;
    }
    // Lista compartida en tiempo real
    case 'r-check': { const it = Sync.lista?.items.find((x) => x.clave === d.k); if (it) Sync.marcar(it.clave, !it.ok); break; }
    case 'r-borrar': Sync.borrar(d.k); break;
    case 'compartir-vivo': modalCompartirVivo(); break;
    case 'crear-compartida': await crearCompartida(); break;
    case 'copiar-enlace': { const url = enlaceUnirse(); if (navigator.share) { try { await navigator.share({ title: 'Lista de compras NutriFlow', text: 'Únete a nuestra lista de compras en tiempo real', url }); } catch (e) { /* cancelado */ } } else { try { await navigator.clipboard.writeText(url); toast('Enlace copiado 📋'); } catch (e) { prompt('Copia este enlace:', url); } } break; }
    case 'wsp-enlace': window.open('https://wa.me/?text=' + encodeURIComponent('🛒 Únete a nuestra lista de compras de NutriFlow (se actualiza en tiempo real): ' + enlaceUnirse()), '_blank'); break;
    case 'dejar-compartir': if (confirm(S.compartida.dueño ? 'Dejarás de sincronizar en este equipo. La familia conserva la lista hasta que la vuelvas a activar. ¿Continuar?' : '¿Salir de la lista compartida?')) { Sync.salir(); S.compartida = null; cerrarModal(); commit(); } break;
    case 'unirse': await unirse(d.c); break;
    // Despensa
    case 'tab': UI.tabDespensa = d.v; render(); break;
    case 'desp-add': { const k = $('#d-k').value; let q = Number($('#d-q').value) || 1, u = $('#d-u').value; if (u === 'kg') { q *= 1000; u = 'g'; } if (u === 'l') { q *= 1000; u = 'ml'; } S.despensa.push({ id: M.uid(), k, q, u, lugar: $('#d-l').value }); commit(); toast('Agregado a la despensa'); break; }
    case 'desp-borrar': S.despensa = S.despensa.filter((x) => x.id !== d.id); commit(); break;
    case 'tengo': UI.tengo = UI.tengo.includes(d.k) ? UI.tengo.filter((x) => x !== d.k) : [...UI.tengo, d.k]; render(); break;
    case 'tengo-add': { const k = $('#tengo-extra').value; if (k && !UI.tengo.includes(k)) UI.tengo.push(k); render(); break; }
    case 'tengo-reset': UI.tengo = []; render(); break;
    case 'alergia': S.perfil.alergias = S.perfil.alergias.includes(d.k) ? S.perfil.alergias.filter((x) => x !== d.k) : [...S.perfil.alergias, d.k]; commit(); break;
    case 'exportar': { const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }); const aEl = document.createElement('a'); aEl.href = URL.createObjectURL(blob); aEl.download = `nutriflow-respaldo-${hoy()}.json`; aEl.click(); break; }
    case 'reset': if (confirm('Se borrarán tu plan, recetas propias, despensa y lista. ¿Continuar?')) { localStorage.removeItem(CLAVE_LS); S = ESTADO_INICIAL(); commit(); } break;
    case 'importar': importar(); break;
  }
});
function agregarManual() { const inp = $('#man-txt'); const n = inp.value.trim(); if (!n) return; if (S.compartida) { inp.value = ''; Sync.agregar(n, M.adivinarPasillo(n)); setTimeout(() => $('#man-txt')?.focus(), 0); return; } S.lista.manuales.push({ id: M.uid(), nombre: n, cat: M.adivinarPasillo(n), ok: false }); commit(); setTimeout(() => $('#man-txt')?.focus(), 0); }
document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.dataset.input === 'buscar') { UI.busqueda = el.value; const pos = el.selectionStart; render(); const n = $('#buscar'); n.focus(); n.setSelectionRange(pos, pos); }
});
document.addEventListener('change', (ev) => {
  const el = ev.target; const c = el.dataset.change;
  if (el.dataset.perfil) { const k = el.dataset.perfil; S.perfil[k] = el.type === 'number' ? Number(el.value) : el.value.trim(); commit(); return; }
  if (c === 'rango') { S.lista.desde = $('#l-desde').value; S.lista.hasta = $('#l-hasta').value; if (S.lista.hasta < S.lista.desde) S.lista.hasta = S.lista.desde; commit(); }
  if (c === 'desp-q') { const x = S.despensa.find((d) => d.id === el.dataset.id); x.q = Number(el.value) || 0; commit(); }
  if (c === 'importar-respaldo') { const f = el.files[0]; if (!f) return; f.text().then((t) => { try { S = { ...ESTADO_INICIAL(), ...JSON.parse(t) }; commit(); toast('Respaldo restaurado'); } catch (e) { toast('Archivo no válido'); } }); }
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') cerrarModal();
  if (ev.key === 'Enter' && ev.target.dataset.enter === 'add-man') agregarManual();
});

// ================= LISTA COMPARTIDA EN TIEMPO REAL =================
const Sync = window.NutriSync;
const CFG = window.NF_CONFIG || {};
function configSupabase() { return { url: S.perfil.sbUrl || CFG.supabaseUrl, key: S.perfil.sbKey || CFG.supabaseKey }; }
function yo() { return { id: localStorage.getItem(CLAVE_LS + ':disp') || (localStorage.setItem(CLAVE_LS + ':disp', M.uid() + M.uid()), localStorage.getItem(CLAVE_LS + ':disp')), nombre: S.perfil.miNombre || 'Alguien', enSuper: UI.modoSuper }; }
function enlaceUnirse() { return location.href.split('#')[0].split('?')[0] + '#unirse=' + S.compartida.codigo; }

let _pubTimer = null, _ultimaPub = '';
function payloadPublicacion() {
  return listaActual().filter((x) => !x.enCasa).map((x) => ({ clave: x.clave.slice(0, 80), nombre: x.nombre, cantidad: M.textoCantidad(x.comprar, x.unidad), cat: x.cat, costo: Math.round(x.costo * 100) / 100 }));
}
function programarPublicacion() {
  clearTimeout(_pubTimer);
  _pubTimer = setTimeout(() => { const p = payloadPublicacion(); const firma = JSON.stringify(p); if (firma === _ultimaPub) return; _ultimaPub = firma; Sync.publicar(p); }, 600);
}

function alCambiarSync(tipo) {
  renderNav();
  if (UI.vista !== 'compras' || !S.compartida || $('.overlay')) { if (tipo === 'presencia' && $('#presentes')) $('#presentes').innerHTML = presentesHTML(); return; }
  // Re-render conservando lo que el usuario está escribiendo
  const inp = $('#man-txt'); const val = inp?.value; const foco = document.activeElement === inp;
  render();
  if (val) $('#man-txt').value = val; if (foco) $('#man-txt').focus();
}

async function iniciarCompartida() {
  const motor = Sync.configurar(configSupabase());
  UI.motorSync = motor;
  const u = location.hash.match(/#unirse=([a-f0-9]{32})/);
  if (u) { history.replaceState(null, '', location.pathname); if (!S.compartida || S.compartida.codigo !== u[1]) return modalUnirse(u[1]); }
  if (S.compartida) { try { await Sync.conectar(S.compartida.codigo, yo(), alCambiarSync); if (S.compartida.dueño) programarPublicacion(); } catch (e) { toast('No se pudo abrir la lista compartida: ' + e.message); } }
}

async function crearCompartida() {
  const nombre = ($('#cv-nombre')?.value || '').trim();
  if (!nombre) { toast('Escribe tu nombre para que la familia sepa quién marcó cada cosa'); return; }
  S.perfil.miNombre = nombre;
  try {
    const codigo = await Sync.crear('Lista de ' + S.perfil.nombreFamilia);
    S.compartida = { codigo, nombre: 'Lista de ' + S.perfil.nombreFamilia, dueño: true };
    guardar();
    await Sync.conectar(codigo, yo(), alCambiarSync);
    _ultimaPub = ''; await Sync.publicar(payloadPublicacion());
    // Migrar lo que ya estaba marcado o agregado a mano en este equipo
    for (const [k, v] of Object.entries(S.lista.checks)) if (v) await Sync.marcar(k.slice(0, 80), true);
    for (const m of S.lista.manuales) await Sync.agregar(m.nombre, m.cat);
    S.lista.checks = {}; S.lista.manuales = [];
    commit(); modalCompartirVivo();
  } catch (e) { toast('No se pudo crear la lista: ' + e.message); }
}
function modalUnirse(codigo) {
  UI.vista = 'compras'; render();
  abrirModal(`<div class="sheet-head"><h2 style="font-size:20px">👨‍👩‍👧 Te invitaron a una lista</h2><button class="icon-btn" data-act="cerrar">✕</button></div>
    <div class="sheet-body"><p class="muted" style="margin:0">Únete para ver y marcar la lista de compras de la familia en tiempo real.</p>
      <label class="field">¿Cómo te llamas?<input class="input" id="cv-nombre" value="${esc(S.perfil.miNombre)}" placeholder="Ej. Mamá, Diego, Abuela"></label>
      <button class="btn btn-primary" data-act="unirse" data-c="${codigo}">Unirme a la lista</button></div>`);
  setTimeout(() => $('#cv-nombre')?.focus(), 50);
}
async function unirse(codigo) {
  const nombre = ($('#cv-nombre')?.value || '').trim(); if (!nombre) { toast('Escribe tu nombre'); return; }
  S.perfil.miNombre = nombre;
  try {
    await Sync.conectar(codigo, yo(), alCambiarSync);
    S.compartida = { codigo, nombre: Sync.lista.nombre, dueño: false };
    cerrarModal(); UI.vista = 'compras'; commit(); toast('¡Listo! Ya ves la lista de la familia 🛒');
  } catch (e) { toast(e.message); }
}
function presentesHTML() {
  const ps = Sync.presentes || [];
  if (!ps.length) return '<span class="tiny">Solo tú por ahora</span>';
  return ps.map((p) => `<span class="avatar" title="${esc(p.nombre)}${p.enSuper ? ' · en el súper' : ''}">${esc((p.nombre || '?').slice(0, 1).toUpperCase())}${p.enSuper ? '<i>🛒</i>' : ''}</span>`).join('') +
    `<span class="tiny" style="margin-left:6px">${ps.map((p) => esc(p.nombre) + (p.enSuper ? ' 🛒' : '')).join(', ')}</span>`;
}
function modalCompartirVivo() {
  if (!S.compartida) {
    abrirModal(`<div class="sheet-head"><h2 style="font-size:20px">👨‍👩‍👧 Lista en tiempo real</h2><button class="icon-btn" data-act="cerrar">✕</button></div>
      <div class="sheet-body">
        <p class="muted" style="margin:0">Todos ven la misma lista: si alguien marca "Palta" en el súper, desaparece de pendientes en los demás celulares al instante. Cuando cambias el plan semanal, la lista de la familia se actualiza sola.</p>
        <label class="field">Tu nombre<input class="input" id="cv-nombre" value="${esc(S.perfil.miNombre)}" placeholder="Ej. Brayan"></label>
        ${UI.motorSync === 'local' ? '<div class="tag warn" style="white-space:normal;padding:8px 10px">Modo demo: falta conectar el servidor (Supabase). Por ahora solo sincroniza pestañas de este mismo equipo.</div>' : ''}
        <button class="btn btn-primary" data-act="crear-compartida">Activar lista compartida</button>
      </div>`);
    return;
  }
  abrirModal(`<div class="sheet-head"><h2 style="font-size:20px">👨‍👩‍👧 ${esc(S.compartida.nombre)}</h2><button class="icon-btn" data-act="cerrar">✕</button></div>
    <div class="sheet-body">
      <div class="row" id="presentes">${presentesHTML()}</div>
      ${S.compartida.dueño ? `<p class="muted" style="margin:0">Envía este enlace a tu familia. Quien lo abra podrá ver y marcar la lista. Es privado: solo funciona con el código completo.</p>
      <input class="input" readonly value="${esc(enlaceUnirse())}" onclick="this.select()">
      <div class="row"><button class="btn btn-primary" style="flex:1" data-act="wsp-enlace">💬 Enviar por WhatsApp</button><button class="btn btn-ghost" data-act="copiar-enlace">🔗 Copiar</button></div>` : '<p class="muted" style="margin:0">Estás conectado a la lista de tu familia.</p>'}
      <button class="btn btn-danger" data-act="dejar-compartir">${S.compartida.dueño ? 'Dejar de sincronizar en este equipo' : 'Salir de la lista'}</button>
    </div>`);
}
function comprasCompartidasMarcadas() {
  return (Sync.lista?.items || []).filter((x) => x.ok && !x.manual && INGREDIENTES[x.clave]).map((x) => {
    const info = INGREDIENTES[x.clave]; const n = parseFloat(String(x.cantidad).replace(',', '.')) || 0;
    const mult = /kg|L$/.test(x.cantidad) ? 1000 : 1;
    return { clave: x.clave, cat: x.cat, unidad: info.unidad === 'unid' ? 'unid' : info.unidad, comprar: n * mult };
  });
}
function vComprasCompartida() {
  const l = Sync.lista; const items = l ? l.items : [];
  const hechos = items.filter((x) => x.ok).length; const total = items.length;
  const costo = items.filter((x) => !x.ok).reduce((a, b) => a + Number(b.costo || 0), 0);
  const est = { en_linea: ['🟢', 'En vivo'], conectando: ['🟡', 'Conectando…'], sin_conexion: ['🔴', 'Sin señal · tus cambios se enviarán al reconectar'], apagado: ['⚪', 'Desconectado'] }[Sync.estado];
  const pend = Sync.pendientes().length;
  const { desde, hasta } = rangoLista();
  const grupos = Object.entries(PASILLOS).sort((a, b) => a[1].orden - b[1].orden).map(([cat, p]) => {
    const its = items.filter((x) => x.cat === cat).sort((a, b) => (a.ok - b.ok) || a.nombre.localeCompare(b.nombre));
    if (!its.length) return '';
    return `<div class="aisle"><div class="aisle-h">${p.icono} ${p.nombre}<span class="count">${its.filter((x) => !x.ok).length} de ${its.length}</span></div><div class="card" style="padding:0 4px">
      ${its.map((x) => `<div class="item ${x.ok ? 'done' : ''}" data-act="r-check" data-k="${esc(x.clave)}"><span class="check">${x.ok ? '✓' : ''}</span>
        <span class="iname">${esc(x.nombre)}<small>${x.ok && x.por ? `✓ ${esc(x.por)}` : x.manual ? `Agregado por ${esc(x.por || 'alguien')}` : ''}</small></span>
        <span class="iqty">${esc(x.cantidad || '')}${!UI.modoSuper && x.costo > 0 ? `<br><span class="tiny">${soles(Number(x.costo))}</span>` : ''}</span>${x.manual ? `<button class="x tiny" data-act="r-borrar" data-k="${esc(x.clave)}">✕</button>` : ''}</div>`).join('')}
    </div></div>`;
  }).join('');
  return `<div class="topbar"><h1>Lista de compras</h1><button class="btn ${UI.modoSuper ? 'btn-primary' : 'btn-soft'} btn-sm" data-act="modo-super">🛒 Modo supermercado</button></div>
  <div class="live-bar" data-act="compartir-vivo"><span class="live-dot">${est[0]}</span><div style="flex:1"><b>${esc(S.compartida.nombre)}</b><div class="tiny">${est[1]}${pend ? ` · ${pend} cambio(s) por enviar` : ''}</div></div><div class="row" id="presentes" style="gap:2px">${presentesHTML()}</div></div>
  ${S.compartida.dueño && !UI.modoSuper ? `<div class="card" style="margin-top:12px">
    <div class="grid2"><label class="field">Desde<input type="date" class="input" id="l-desde" value="${desde}" data-change="rango"></label><label class="field">Hasta<input type="date" class="input" id="l-hasta" value="${hasta}" data-change="rango"></label></div>
    <div class="tiny" style="margin-top:8px">Eres quien planifica: al cambiar el plan o la despensa, la lista de toda la familia se actualiza sola.</div></div>` : ''}
  ${UI.modoSuper ? '' : `<div class="kpis" style="margin-top:12px"><div class="kpi"><span>Pendientes</span><b>${total - hechos}</b></div><div class="kpi"><span>Por gastar (estimado)</span><b>${soles(costo)}</b></div><div class="kpi"><span>Conectados</span><b>${(Sync.presentes || []).length || 1}</b></div></div>`}
  <div class="progress-top"><div class="row" style="justify-content:space-between;font-size:13px;font-weight:700;margin-bottom:6px"><span>${hechos} de ${total} en el carrito</span><span>${total ? Math.round((hechos / total) * 100) : 0}%</span></div><div class="bar"><i style="width:${total ? (hechos / total) * 100 : 0}%"></i></div></div>
  <div class="row" style="margin:10px 0 14px"><input class="input" id="man-txt" placeholder="Agregar ítem para todos: papel toalla…" style="flex:1" data-enter="add-man"><button class="btn btn-primary" data-act="add-man">+</button></div>
  ${!l ? '<div class="empty"><div class="big">⏳</div>Cargando la lista de la familia…</div>' : total ? `<div class="${UI.modoSuper ? 'market' : ''}">${grupos}</div>` : '<div class="empty"><div class="big">🧺</div>La lista está vacía.</div>'}
  <div class="row" style="margin-top:8px">
    <button class="btn btn-soft" data-act="compartir-vivo">👨‍👩‍👧 Invitar / ver familia</button>
    <button class="btn btn-ghost" data-act="comprado-despensa">📦 Pasar comprados a despensa</button>
    <button class="btn btn-ghost" data-act="limpiar-checks">Desmarcar todo</button>
  </div>`;
}

// ---------------- Inicio ----------------
(function iniciar() {
  // Primera vez: deja planificada la semana actual como demostración
  if (!localStorage.getItem(CLAVE_LS)) {
    S.plan = M.generarSemana({ recetas: todasRecetas(), fechas: fechasSemana(), perfil: S.perfil, planActual: {}, sobrescribir: true });
    guardar();
  }
  iniciarCompartida();
  render();
  const h = location.hash.match(/#lista=([\w-]+)/); if (h) mostrarListaCompartida(h[1]);
})();


// ============================================================
// NutriFlow — Motor (lógica pura, sin DOM)
// ============================================================
(function (root) {
  const DB = root.INGREDIENTES || (typeof INGREDIENTES !== 'undefined' ? INGREDIENTES : {});
  const COMIDAS = ['desayuno', 'almuerzo', 'cena', 'snack'];
  const NOMBRE_COMIDA = { desayuno: 'Desayuno', almuerzo: 'Almuerzo', cena: 'Cena', snack: 'Snacks' };

  const norm = (s) => (s || '').toString().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  const r1 = (x) => Math.round(x * 10) / 10;

  // ---------- Ingredientes ----------
  function infoIng(ing) {
    if (ing.k && DB[ing.k]) return DB[ing.k];
    return { n: ing.nombre || ing.k || 'Ingrediente', kcal: ing.kcal100 || 0, p: 0, c: 0, g: 0, cat: ing.cat || adivinarPasillo(ing.nombre || ''), unidad: ing.u || 'g', peso: ing.peso || 100 };
  }
  // Convierte cantidad a gramos (ml ≈ g para efectos nutricionales y de compra)
  function aGramos(ing) {
    const info = infoIng(ing);
    const u = ing.u;
    if (u === 'kg' || u === 'l') return ing.q * 1000;
    if (u === 'unid') return ing.q * (info.peso || (info.basico ? 2 : 100));
    return ing.q; // g, ml
  }
  // Ingredientes de receta como objetos {k, q, u, nombre?}
  function ingredientesDe(receta) {
    return (receta.i || []).map((x) => Array.isArray(x) ? { k: x[0], q: x[1], u: x[2] } : x);
  }

  // ---------- Nutrición ----------
  function macrosReceta(receta) {
    if (receta.macrosManual) return receta.macrosManual; // receta importada con macros dados
    const tot = { kcal: 0, p: 0, c: 0, g: 0 };
    ingredientesDe(receta).forEach((ing) => {
      const info = infoIng(ing); const gr = aGramos(ing) / 100;
      tot.kcal += info.kcal * gr; tot.p += info.p * gr; tot.c += info.c * gr; tot.g += info.g * gr;
    });
    const n = receta.porciones || 1;
    return { kcal: Math.round(tot.kcal / n), p: r1(tot.p / n), c: r1(tot.c / n), g: r1(tot.g / n) };
  }
  function costoPorcion(receta) {
    let tot = 0;
    ingredientesDe(receta).forEach((ing) => {
      const info = infoIng(ing); if (!info.precio || info.basico) return;
      tot += info.unidad === 'unid' ? (aGramos(ing) / (info.peso || 100)) * info.precio : (aGramos(ing) / 1000) * info.precio;
    });
    return tot / (receta.porciones || 1);
  }
  function alergenosReceta(receta) {
    const s = new Set();
    ingredientesDe(receta).forEach((ing) => (infoIng(ing).alerg || []).forEach((a) => s.add(a)));
    return [...s];
  }

  // ---------- Escalado ----------
  function formatearCantidad(q, u, info) {
    if (u === 'unid') {
      const v = q < 1 ? Math.round(q * 4) / 4 : Math.round(q * 2) / 2;
      const frac = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
      const ent = Math.floor(v), dec = r1(v - ent);
      const txt = (ent ? ent : '') + (frac[dec] || (dec ? dec : ''));
      return (txt || '¼') + ' unid';
    }
    if ((u === 'g' || u === 'ml') && q >= 1000) return r1(q / 1000) + (u === 'g' ? ' kg' : ' L');
    if (q < 10) return r1(q) + ' ' + u;
    return Math.round(q) + ' ' + u;
  }
  function escalar(receta, porciones) {
    const f = porciones / (receta.porciones || 1);
    return ingredientesDe(receta).map((ing) => ({ ...ing, q: ing.q * f, info: infoIng(ing) }));
  }

  // ---------- Fechas ----------
  function iso(d) { const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); }
  function lunesDe(d) { const x = new Date(d); x.setHours(12, 0, 0, 0); const w = (x.getDay() + 6) % 7; x.setDate(x.getDate() - w); return x; }
  function diasSemana(lunes) { return Array.from({ length: 7 }, (_, i) => { const d = new Date(lunes); d.setDate(d.getDate() + i); return iso(d); }); }
  function sumarDias(isoStr, n) { const d = new Date(isoStr + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); }

  // ---------- Plan: totales diarios ----------
  // entrada del plan: {id, rid, porciones, batch?, sobraDe?}
  function totalesDia(plan, fecha, recetasPorId) {
    const t = { kcal: 0, p: 0, c: 0, g: 0 };
    const dia = plan[fecha] || {};
    COMIDAS.forEach((m) => (dia[m] || []).forEach((e) => {
      const r = recetasPorId[e.rid]; if (!r) return;
      const mm = macrosReceta(r); const f = e.factor || 1; t.kcal += mm.kcal * f; t.p += mm.p * f; t.c += mm.c * f; t.g += mm.g * f;
    }));
    return { kcal: Math.round(t.kcal), p: Math.round(t.p), c: Math.round(t.c), g: Math.round(t.g) };
  }

  // ---------- Lista de compras: consolidación + cruce con despensa ----------
  function generarLista({ plan, fechas, recetasPorId, despensa }) {
    const acc = {}; // clave -> {k, nombre, cat, gramos, recetas:Set}
    fechas.forEach((f) => {
      const dia = plan[f] || {};
      COMIDAS.forEach((m) => (dia[m] || []).forEach((e) => {
        if (e.sobraDe) return; // las sobras no se compran: se cocinaron antes
        const r = recetasPorId[e.rid]; if (!r) return;
        const porc = (e.porciones || r.porciones) * (e.factor || 1) * (e.batch ? 2 : 1);
        escalar(r, porc).forEach((ing) => {
          const clave = ing.k && DB[ing.k] ? ing.k : 'x:' + norm(ing.nombre);
          const info = ing.info;
          if (!acc[clave]) acc[clave] = { clave, k: ing.k, nombre: info.n || ing.nombre, cat: info.cat, gramos: 0, recetas: new Set(), basico: !!info.basico };
          acc[clave].gramos += aGramos(ing);
          acc[clave].recetas.add(r.nombre);
        });
      }));
    });
    // Despensa indexada por clave (en gramos)
    const stock = {};
    (despensa || []).forEach((d) => {
      const clave = d.k && DB[d.k] ? d.k : 'x:' + norm(d.nombre);
      stock[clave] = (stock[clave] || 0) + aGramos({ k: d.k, q: Number(d.q) || 0, u: d.u, nombre: d.nombre });
    });
    return Object.values(acc).map((it) => {
      const info = DB[it.k] || { unidad: 'g', peso: 100 };
      const tengo = stock[it.clave] || 0;
      const faltaG = Math.max(0, it.gramos - tengo);
      const enCasa = tengo > 0 && faltaG <= it.gramos * 0.05;
      const unidad = info.unidad === 'ml' ? 'ml' : info.unidad === 'unid' ? 'unid' : 'g';
      const aUnidad = (g) => unidad === 'unid' ? Math.ceil(g / (info.peso || 100) - 0.05) : Math.ceil(g / 5) * 5;
      const precio = info.precio ? (unidad === 'unid' ? aUnidad(faltaG) * info.precio : (faltaG / 1000) * info.precio) : 0;
      return {
        clave: it.clave, nombre: it.nombre, cat: it.cat || 'granos', unidad,
        total: aUnidad(it.gramos), comprar: aUnidad(faltaG), tengo: tengo > 0 ? aUnidad(Math.min(tengo, it.gramos)) : 0,
        enCasa, parcial: tengo > 0 && !enCasa, basico: it.basico, recetas: [...it.recetas], costo: precio,
      };
    });
  }
  function textoCantidad(q, unidad) {
    if (unidad === 'unid') return q + (q === 1 ? ' unidad' : ' unidades');
    return formatearCantidad(q, unidad);
  }

  // ---------- Generador semanal (piloto automático) ----------
  // Heurística: por cada comida elige la receta cuyo aporte calórico se acerca
  // más a la cuota de esa comida, respetando alergias, tiempo y presupuesto,
  // y penalizando repetir la misma receta en días cercanos (variedad).
  const CUOTA = { desayuno: 0.25, almuerzo: 0.35, cena: 0.28, snack: 0.12 };
  const CUOTA_SIN_SNACK = { desayuno: 0.28, almuerzo: 0.40, cena: 0.32 };
  // Tamaño de porción por persona (0.75× a 2×, en pasos de 0.25) para acercarse a la meta
  function factorPorcion(kcalPorcion, meta) { if (!kcalPorcion) return 1; return Math.min(2, Math.max(0.75, Math.round((meta / kcalPorcion) * 4) / 4)); }
  function generarSemana({ recetas, fechas, perfil, planActual, sobrescribir }) {
    const plan = JSON.parse(JSON.stringify(planActual || {}));
    const alerg = new Set(perfil.alergias || []);
    const tiempoMax = Number(perfil.tiempoMax) || 999;
    const presupuesto = Number(perfil.presupuestoPorcion) || 999;
    const kcal = Number(perfil.kcal) || 2000;
    const objP = (kcal * (perfil.pctP || 30) / 100) / 4; // g proteína/día objetivo
    const familia = Number(perfil.familia) || 1;
    const usados = {}; // rid -> últimos índices de día
    const aptas = recetas.filter((r) => r.tiempo <= tiempoMax && costoPorcion(r) <= presupuesto && !alergenosReceta(r).some((a) => alerg.has(a)) && (!perfil.vegetariano || (r.etiquetas || []).includes('Vegetariana')));
    let pendienteSobra = null;
    fechas.forEach((f, di) => {
      plan[f] = plan[f] || {};
      ['desayuno', 'almuerzo', 'cena', 'snack'].forEach((m) => {
        if (!sobrescribir && (plan[f][m] || []).length) return;
        if (m === 'snack' && !perfil.snacks) return;
        // Si ayer se cocinó doble, el almuerzo de hoy son sobras de la cena
        if (m === 'almuerzo' && pendienteSobra && perfil.batch) {
          plan[f][m] = [{ id: uid(), rid: pendienteSobra.rid, porciones: familia, factor: pendienteSobra.factor, sobraDe: sumarDias(f, -1) }];
          pendienteSobra = null; return;
        }
        const cands = aptas.filter((r) => r.tipo === m);
        if (!cands.length) return;
        const meta = kcal * (perfil.snacks ? CUOTA[m] : CUOTA_SIN_SNACK[m]);
        const puntuadas = cands.map((r) => {
          const mm = macrosReceta(r);
          const fr = factorPorcion(mm.kcal, meta);
          let s = Math.abs(mm.kcal * fr - meta) / meta + Math.abs(fr - 1) * 0.6; // ajuste calórico (preferir porción natural)                 // ajuste calórico
          s += Math.max(0, (objP * CUOTA[m] - mm.p) / (objP * CUOTA[m])) * 0.5; // déficit proteico
          const hist = usados[r.id] || [];
          if (hist.length) s += 1.2 / (di - hist[hist.length - 1]); // variedad
          s += hist.length * 0.25;
          s += (costoPorcion(r) * fr / (presupuesto < 999 ? presupuesto : 10)) * 0.35; // costo (presupuesto familiar)
          s += Math.random() * 0.15;                               // un poco de azar
          return { r, s };
        }).sort((a, b) => a.s - b.s);
        const elegida = puntuadas[0].r;
        const factor = factorPorcion(macrosReceta(elegida).kcal, meta);
        const batch = perfil.batch && m === 'cena' && di < fechas.length - 1 && (elegida.etiquetas || []).includes('Batch cooking');
        plan[f][m] = [{ id: uid(), rid: elegida.id, porciones: familia, factor, batch }];
        if (batch) pendienteSobra = { rid: elegida.id, factor };
        (usados[elegida.id] = usados[elegida.id] || []).push(di);
      });
    });
    return plan;
  }

  // ---------- "Hacerlo más saludable" (motor de reglas) ----------
  const SUSTITUCIONES = [
    { de: 'crema_leche', a: 'yogur_griego', factor: 1, motivo: 'Misma cremosidad, 80% menos grasa y 5× más proteína.' },
    { de: 'mayonesa', a: 'yogur_griego', factor: 1, motivo: 'Aderezo cremoso con limón y mostaza: −90% kcal.' },
    { de: 'mantequilla', a: 'aceite_oliva', factor: 0.75, motivo: 'Grasa insaturada en vez de saturada; usa ¾ de la cantidad.' },
    { de: 'arroz_blanco', a: 'arroz_integral', factor: 1, motivo: 'Más fibra y menor índice glucémico.' },
    { de: 'pan_blanco', a: 'pan_integral', factor: 1, motivo: 'Más fibra y saciedad.' },
    { de: 'azucar', a: 'stevia', factor: 0.05, motivo: 'Endulza sin calorías (o usa fruta madura).' },
    { de: 'miel', a: 'miel', factor: 0.5, motivo: 'Reduce la miel a la mitad: la fruta ya aporta dulzor.' },
    { de: 'granola', a: 'avena', factor: 0.8, motivo: 'Avena tostada sin azúcar añadida en lugar de granola comercial.' },
    { de: 'pan_integral', a: 'pan_integral', factor: 0.5, motivo: 'Una sola tostada por porción: menos carbohidratos, misma saciedad con el huevo.' },
    { de: 'leche_entera', a: 'leche_desc', factor: 1, motivo: 'Misma proteína y calcio, 40% menos kcal.' },
    { de: 'aceite_oliva', a: 'aceite_oliva', factor: 0.5, motivo: 'Cocina en freidora de aire o con spray: reduce el aceite a la mitad.' },
    { de: 'papa', a: 'coliflor', factor: 1, motivo: 'Puré o trozos de coliflor: −65% kcal y menos carbohidratos.' },
    { de: 'queso_fresco', a: 'queso_fresco', factor: 0.6, motivo: 'Reduce el queso al 60%; mantén el sabor con hierbas.' },
  ];
  function hacerMasSaludable(receta) {
    const ings = ingredientesDe(receta);
    const cambios = [];
    const nuevos = ings.map((ing) => {
      const regla = SUSTITUCIONES.find((s) => s.de === ing.k);
      if (!regla) return ing;
      const kcalAntes = (infoIng(ing).kcal * aGramos(ing)) / 100;
      if (kcalAntes / (receta.porciones || 1) < 8 && regla.de === regla.a) return ing; // cambio irrelevante
      const nuevo = { ...ing, k: regla.a, q: ing.q * regla.factor };
      if (DB[regla.a].unidad === 'unid' && ing.u !== 'unid') { nuevo.u = 'unid'; nuevo.q = Math.max(0.5, Math.round((aGramos(ing) * regla.factor / DB[regla.a].peso) * 2) / 2); }
      if (DB[regla.a].unidad !== 'unid' && ing.u === 'unid') { nuevo.u = DB[regla.a].unidad; nuevo.q = aGramos(ing) * regla.factor; }
      const antes = (infoIng(ing).kcal * aGramos(ing)) / 100;
      const despues = (DB[regla.a].kcal * aGramos(nuevo)) / 100;
      cambios.push({ de: DB[ing.k].n, a: regla.a === ing.k ? DB[ing.k].n + ' (menos cantidad)' : DB[regla.a].n, motivo: regla.motivo, ahorro: Math.round((antes - despues) / (receta.porciones || 1)) });
      return nuevo;
    });
    if (!cambios.length) {
      // Sin sustituciones de la tabla: sugerencias generales de método de cocción
      cambios.push({ de: 'Método de cocción', a: 'Horno, plancha, vapor o freidora de aire', motivo: 'Esta receta ya es saludable. Mantén la sal moderada y suma una porción extra de verduras.', ahorro: 0 });
    }
    const nueva = { ...receta, i: nuevos.map((x) => [x.k, r1(x.q), x.u]), nombre: receta.nombre + ' (versión saludable)' };
    return { cambios, antes: macrosReceta(receta), despues: macrosReceta(nueva), receta: nueva };
  }

  // ---------- Importador de texto plano ----------
  function adivinarClave(txt) {
    const t = norm(txt);
    const claves = Object.keys(root.SINONIMOS || {}).sort((a, b) => b.length - a.length);
    for (const s of claves) if (t.includes(norm(s))) return root.SINONIMOS[s];
    return null;
  }
  function adivinarPasillo(nombre) {
    const k = adivinarClave(nombre);
    if (k && DB[k]) return DB[k].cat;
    const t = norm(nombre);
    if (/carne|res|cerdo|pescad|salmon|filete|camaron|lomo|pavo/.test(t)) return 'carnes';
    if (/leche|queso|yogur|huevo|crema/.test(t)) return 'lacteos';
    if (/congelad/.test(t)) return 'congelados';
    if (/sal|pimienta|oregano|salsa|vinagre|aceite|especia|paprika|curry/.test(t)) return 'condimentos';
    if (/fruta|verdura|cebolla|lechuga|hoja|naranja|uva|pera|mango|fresa|hierba/.test(t)) return 'frutas';
    return 'granos';
  }
  const UNIDADES = [
    [/^(kg|kilos?|kilogramos?)$/, 'kg'], [/^(g|gr|grs|gramos?)$/, 'g'], [/^(l|lt|litros?)$/, 'l'], [/^(ml|mililitros?)$/, 'ml'],
    [/^(taza|tazas)$/, 'taza'], [/^(cda|cdas|cucharadas?)$/, 'cda'], [/^(cdta|cdtas|cucharaditas?)$/, 'cdta'],
    [/^(unid|unidades?|u|piezas?|dientes?|rebanadas?|latas?)$/, 'unid'],
  ];
  const A_ML = { taza: 240, cda: 15, cdta: 5 };
  function parsearLineaIngrediente(linea) {
    let l = linea.replace(/^[-•*·•]\s*/, '').trim();
    l = l.replace(/½/g, '0.5').replace(/¼/g, '0.25').replace(/¾/g, '0.75');
    const m = l.match(/^(\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?)\s*([a-záéíóúñ.]+)?\s*(?:de\s+)?(.*)$/i);
    if (!m) return null;
    let q = m[1].includes('/') ? m[1].split('/').map(Number).reduce((a, b) => a / b) : Number(m[1].replace(',', '.'));
    let u = 'unid'; let resto = m[3] || '';
    const uTxt = norm((m[2] || '').replace('.', ''));
    const hit = UNIDADES.find(([re]) => re.test(uTxt));
    if (hit) u = hit[1]; else resto = ((m[2] || '') + ' ' + resto).trim();
    if (A_ML[u]) { q = q * A_ML[u]; u = 'ml'; }
    if (u === 'kg') { q *= 1000; u = 'g'; } if (u === 'l') { q *= 1000; u = 'ml'; }
    const nombre = resto.replace(/^de\s+/i, '').trim();
    const k = adivinarClave(nombre);
    if (k && DB[k] && DB[k].unidad === 'unid' && u !== 'unid') { /* mantener g */ }
    if (k && DB[k] && DB[k].unidad !== 'unid' && u === 'unid' && !DB[k].peso) { q = q * 100; u = 'g'; }
    return k ? { k, q, u } : { k: null, nombre, q, u, cat: adivinarPasillo(nombre) };
  }
  function importarTexto(texto) {
    const lineas = texto.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (!lineas.length) throw new Error('El texto está vacío.');
    const receta = { id: 'u' + Date.now().toString(36), nombre: lineas[0].replace(/^#+\s*/, '').slice(0, 80), tipo: 'almuerzo', emoji: '🍽️', color: ['#E0E7FF', '#D1FAE5'], tiempo: 30, porciones: 2, etiquetas: [], i: [], pasos: [], propia: true };
    let modo = null;
    lineas.slice(1).forEach((l) => {
      const n = norm(l);
      if (/^ingredientes?/.test(n)) { modo = 'ing'; return; }
      if (/^(preparacion|pasos|instrucciones|elaboracion|procedimiento)/.test(n)) { modo = 'pasos'; return; }
      const t = n.match(/(\d+)\s*(min|minutos)/); if (t && !modo) receta.tiempo = Number(t[1]);
      const p = n.match(/(\d+)\s*(porciones|personas|raciones)/); if (p) { receta.porciones = Number(p[1]); if (!modo) return; }
      if (modo === 'pasos' || /^(paso\s*)?\d+[.)-]\s+\D/.test(l)) { receta.pasos.push(l.replace(/^(paso\s*)?\d+[.)-]\s*/i, '')); return; }
      const ing = parsearLineaIngrediente(l);
      if (ing && (modo === 'ing' || ing.k)) { receta.i.push(ing); return; }
      if (modo === 'ing' && !ing) {
        const k = adivinarClave(l);
        if (k && DB[k] && DB[k].basico) receta.i.push({ k, q: 2, u: 'g' });
        else receta.i.push(k ? { k, q: 1, u: DB[k].unidad === 'unid' ? 'unid' : 'g', ...(DB[k].unidad === 'unid' ? {} : { q: 100 }) } : { k: null, nombre: l, q: 1, u: 'unid', cat: adivinarPasillo(l) });
        return;
      }
      if (l.length > 30) receta.pasos.push(l);
    });
    if (/desayun|avena|tostada|batido|pancake|panqueque/.test(norm(texto))) receta.tipo = 'desayuno';
    else if (/cena|sopa|crema de|ensalada/.test(norm(texto))) receta.tipo = 'cena';
    if (!receta.i.length) throw new Error('No encontré ingredientes. Usa una línea por ingrediente, p. ej. "200 g de pollo".');
    const mm = macrosReceta(receta);
    if (mm.p >= 20) receta.etiquetas.push('Alta en proteína');
    if (mm.kcal <= 400) receta.etiquetas.push('Baja en calorías');
    if (receta.tiempo <= 15) receta.etiquetas.push('Rápida');
    if (!alergenosReceta(receta).includes('gluten')) receta.etiquetas.push('Sin gluten');
    return receta;
  }
  // Extrae receta de JSON-LD schema.org/Recipe (blogs de cocina)
  function desdeJsonLd(html) {
    const bloques = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
    for (const b of bloques) {
      let data; try { data = JSON.parse(b.trim()); } catch (e) { continue; }
      const lista = [].concat(data['@graph'] || data);
      const rec = lista.find((x) => x && [].concat(x['@type']).includes('Recipe'));
      if (!rec) continue;
      const pasos = [].concat(rec.recipeInstructions || []).map((s) => typeof s === 'string' ? s : s.text).filter(Boolean);
      const texto = [rec.name, 'Ingredientes', ...(rec.recipeIngredient || []), 'Preparación', ...pasos].join('\n');
      const r = importarTexto(texto);
      const img = [].concat(rec.image || [])[0]; r.img = typeof img === 'string' ? img : img && img.url;
      const dur = (rec.totalTime || rec.cookTime || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?/);
      if (dur) r.tiempo = (Number(dur[1] || 0) * 60) + Number(dur[2] || 0) || r.tiempo;
      const y = String(rec.recipeYield || '').match(/\d+/); if (y) r.porciones = Number(y[0]);
      return r;
    }
    return null;
  }

  // ---------- Cocinar con lo que tengo ----------
  function cocinarConLoQueTengo(recetas, claves) {
    const tengo = new Set(claves);
    return recetas.map((r) => {
      const necesarios = ingredientesDe(r).filter((x) => !(DB[x.k] && DB[x.k].basico));
      const faltan = necesarios.filter((x) => !tengo.has(x.k));
      const usa = necesarios.length - faltan.length;
      return { r, cobertura: necesarios.length ? usa / necesarios.length : 0, usa, faltan: faltan.map((x) => infoIng(x).n) };
    }).filter((x) => x.usa > 0).sort((a, b) => b.cobertura - a.cobertura || a.faltan.length - b.faltan.length);
  }

  function uid() { return Math.random().toString(36).slice(2, 9); }

  root.Motor = {
    COMIDAS, NOMBRE_COMIDA, norm, uid, infoIng, aGramos, ingredientesDe, macrosReceta, costoPorcion, alergenosReceta,
    escalar, formatearCantidad, iso, lunesDe, diasSemana, sumarDias, totalesDia, generarLista, textoCantidad,
    generarSemana, factorPorcion, hacerMasSaludable, importarTexto, desdeJsonLd, parsearLineaIngrediente, cocinarConLoQueTengo, adivinarClave, adivinarPasillo,
  };
})(typeof window !== 'undefined' ? window : globalThis);

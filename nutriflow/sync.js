// ============================================================
// NutriFlow — Sincronización de la lista compartida en tiempo real
//
// Arquitectura:
//  · Persistencia: funciones RPC en Supabase (ver supabase/001_*.sql).
//  · Tiempo real:  canal Realtime "broadcast" nf:<código>. Cada cambio
//    avisa a los demás, que vuelven a leer la lista (fuente única de
//    verdad = base de datos, sin conflictos de fusión en el cliente).
//  · Presencia:    quién está conectado y quién está en el súper.
//  · Offline:      cambios optimistas + cola de pendientes que se envía
//    al recuperar señal. Respaldo: relectura cada 30 s.
//
// Si no hay Supabase configurado se usa el motor "local" (mismas
// funciones sobre localStorage + BroadcastChannel): sincroniza
// pestañas del mismo dispositivo. Sirve para demo y pruebas.
// ============================================================
(function (root) {
  const CLAVE_PEND = 'nutriflow:pendientes';

  // ---------- Motor Supabase ----------
  function motorSupabase(url, key) {
    const sb = root.supabase.createClient(url, key, { auth: { persistSession: false } });
    const rpc = async (fn, args) => { const { data, error } = await sb.rpc(fn, args); if (error) throw new Error(error.message); return data; };
    return {
      tipo: 'supabase',
      rpc,
      canal(codigo, { onAviso, onPresencia, onEstado }, yo) {
        const ch = sb.channel('nf:' + codigo, { config: { broadcast: { self: false }, presence: { key: yo.id } } });
        ch.on('broadcast', { event: 'cambio' }, ({ payload }) => onAviso(payload));
        ch.on('presence', { event: 'sync' }, () => onPresencia(Object.values(ch.presenceState()).map((x) => x[0])));
        ch.subscribe((st) => { onEstado(st === 'SUBSCRIBED' ? 'en_linea' : st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' ? 'sin_conexion' : 'conectando'); if (st === 'SUBSCRIBED') ch.track(yo); });
        return {
          avisar: (p) => ch.send({ type: 'broadcast', event: 'cambio', payload: p }),
          presencia: (p) => ch.track(p),
          cerrar: () => sb.removeChannel(ch),
        };
      },
    };
  }

  // ---------- Motor local (mismo dispositivo) ----------
  function motorLocal() {
    const k = (c) => 'nutriflow:srv:' + c;
    const leer = (c) => JSON.parse(localStorage.getItem(k(c)) || 'null');
    const escribir = (c, v) => localStorage.setItem(k(c), JSON.stringify(v));
    const ahora = () => new Date().toISOString();
    const fns = {
      nf_lista_get: ({ p_codigo }) => leer(p_codigo),
      nf_lista_crear: ({ p_codigo, p_nombre }) => { const l = leer(p_codigo) || { items: [] }; l.nombre = p_nombre; l.actualizada = ahora(); escribir(p_codigo, l); },
      nf_lista_publicar: ({ p_codigo, p_items }) => {
        const l = leer(p_codigo); if (!l) throw new Error('lista no existe');
        const prev = Object.fromEntries(l.items.map((i) => [i.clave, i]));
        const nuevos = p_items.map((x) => ({ ...x, ok: prev[x.clave]?.ok || false, por: prev[x.clave]?.por || null, manual: false, actualizado: prev[x.clave]?.cantidad === x.cantidad ? prev[x.clave].actualizado : ahora() }));
        l.items = [...nuevos, ...l.items.filter((i) => i.manual)]; l.actualizada = ahora(); escribir(p_codigo, l);
      },
      nf_item_set: ({ p_codigo, p_clave, p_ok, p_por }) => { const l = leer(p_codigo); const i = l?.items.find((x) => x.clave === p_clave); if (i) { i.ok = p_ok; i.por = p_ok ? p_por : null; i.actualizado = ahora(); escribir(p_codigo, l); } },
      nf_item_add: ({ p_codigo, p_clave, p_nombre, p_cat, p_por }) => { const l = leer(p_codigo); if (l && !l.items.some((x) => x.clave === p_clave)) { l.items.push({ clave: p_clave, nombre: p_nombre, cat: p_cat, cantidad: '', costo: 0, ok: false, manual: true, por: p_por, actualizado: ahora() }); escribir(p_codigo, l); } },
      nf_item_del: ({ p_codigo, p_clave }) => { const l = leer(p_codigo); if (l) { l.items = l.items.filter((x) => !(x.clave === p_clave && x.manual)); escribir(p_codigo, l); } },
      nf_lista_reiniciar: ({ p_codigo }) => { const l = leer(p_codigo); if (l) { l.items.forEach((i) => { i.ok = false; i.por = null; }); escribir(p_codigo, l); } },
    };
    return {
      tipo: 'local',
      rpc: async (fn, args) => { if (root.NF_SIMULAR_OFFLINE) throw new Error('sin conexión (simulado)'); return fns[fn](args); },
      canal(codigo, { onAviso, onPresencia, onEstado }, yo) {
        const bc = new BroadcastChannel('nf:' + codigo); const vivos = { [yo.id]: { ...yo, t: Date.now() } };
        const emitirPres = () => onPresencia(Object.values(vivos).filter((p) => Date.now() - p.t < 12000));
        bc.onmessage = ({ data }) => {
          if (data.t === 'cambio') onAviso(data.p);
          if (data.t === 'hola') { vivos[data.p.id] = { ...data.p, t: Date.now() }; emitirPres(); if (!data.resp) bc.postMessage({ t: 'hola', p: vivos[yo.id], resp: true }); }
          if (data.t === 'chau') { delete vivos[data.p]; emitirPres(); }
        };
        const latido = setInterval(() => { vivos[yo.id].t = Date.now(); bc.postMessage({ t: 'hola', p: vivos[yo.id], resp: true }); emitirPres(); }, 5000);
        setTimeout(() => { onEstado('en_linea'); bc.postMessage({ t: 'hola', p: vivos[yo.id] }); emitirPres(); }, 50);
        return {
          avisar: (p) => bc.postMessage({ t: 'cambio', p }),
          presencia: (p) => { Object.assign(vivos[yo.id], p, { t: Date.now() }); bc.postMessage({ t: 'hola', p: vivos[yo.id], resp: true }); emitirPres(); },
          cerrar: () => { clearInterval(latido); bc.postMessage({ t: 'chau', p: yo.id }); bc.close(); },
        };
      },
    };
  }

  // ---------- API pública ----------
  const Sync = {
    motor: null, canal: null, codigo: null, yo: null, lista: null, presentes: [], estado: 'apagado',
    onCambio: () => {}, _timer: null, _poll: null,

    configurar({ url, key }) {
      if (Sync.canal) Sync.salir();
      Sync.motor = url && key && root.supabase ? motorSupabase(url, key) : motorLocal();
      return Sync.motor.tipo;
    },
    nuevoCodigo() { const a = new Uint8Array(16); crypto.getRandomValues(a); return [...a].map((b) => b.toString(16).padStart(2, '0')).join(''); },

    async crear(nombre) { const codigo = Sync.nuevoCodigo(); await Sync.motor.rpc('nf_lista_crear', { p_codigo: codigo, p_nombre: nombre }); return codigo; },

    async conectar(codigo, yo, onCambio) {
      if (Sync.canal) Sync.canal.cerrar();
      Sync.codigo = codigo; Sync.yo = yo; Sync.onCambio = onCambio || Sync.onCambio;
      Sync._estado('conectando');
      Sync.canal = Sync.motor.canal(codigo, {
        onAviso: () => Sync._releerPronto(),
        onPresencia: (ps) => { Sync.presentes = ps; Sync.onCambio('presencia'); },
        onEstado: (e) => { Sync._estado(e); if (e === 'en_linea') Sync.vaciarCola(); },
      }, yo);
      clearInterval(Sync._poll); Sync._poll = setInterval(() => { if (!document.hidden) Sync.releer(); }, 30000);
      await Sync.releer();
      if (Sync.lista === null) throw new Error('Esa lista no existe o el enlace está incompleto.');
    },
    salir() { if (Sync.canal) Sync.canal.cerrar(); clearInterval(Sync._poll); Object.assign(Sync, { canal: null, codigo: null, lista: null, presentes: [] }); Sync._estado('apagado'); },

    async releer() {
      if (!Sync.codigo) return;
      try {
        const l = await Sync.motor.rpc('nf_lista_get', { p_codigo: Sync.codigo });
        Sync.lista = l; Sync._aplicarPendientesLocales(); Sync._estado(Sync.canal ? (Sync.estado === 'sin_conexion' ? 'en_linea' : Sync.estado) : Sync.estado);
        Sync.onCambio('lista');
      } catch (e) { Sync._estado('sin_conexion'); }
    },
    _releerPronto() { clearTimeout(Sync._timer); Sync._timer = setTimeout(Sync.releer, 250); },
    _estado(e) { if (Sync.estado !== e) { Sync.estado = e; Sync.onCambio('estado'); } },

    // ----- Operaciones (optimistas + cola offline) -----
    async _op(fn, args, aplicarLocal) {
      if (aplicarLocal && Sync.lista) { aplicarLocal(Sync.lista); Sync.onCambio('lista'); }
      const op = { fn, args: { p_codigo: Sync.codigo, ...args }, t: Date.now() };
      try { await Sync.motor.rpc(op.fn, op.args); Sync.canal?.avisar({ por: Sync.yo.nombre, fn }); if (Sync.estado === 'sin_conexion') Sync._estado('en_linea'); }
      catch (e) { Sync._encolar(op); Sync._estado('sin_conexion'); }
    },
    marcar(clave, ok) { return Sync._op('nf_item_set', { p_clave: clave, p_ok: ok, p_por: Sync.yo.nombre }, (l) => { const i = l.items.find((x) => x.clave === clave); if (i) { i.ok = ok; i.por = ok ? Sync.yo.nombre : null; } }); },
    agregar(nombre, cat) { const clave = 'm:' + Sync.nuevoCodigo().slice(0, 10); return Sync._op('nf_item_add', { p_clave: clave, p_nombre: nombre, p_cat: cat, p_por: Sync.yo.nombre }, (l) => l.items.push({ clave, nombre, cat, cantidad: '', costo: 0, ok: false, manual: true, por: Sync.yo.nombre })); },
    borrar(clave) { return Sync._op('nf_item_del', { p_clave: clave }, (l) => { l.items = l.items.filter((x) => x.clave !== clave); }); },
    reiniciar() { return Sync._op('nf_lista_reiniciar', {}, (l) => l.items.forEach((i) => { i.ok = false; i.por = null; })); },
    publicar(items) { return Sync._op('nf_lista_publicar', { p_items: items }, null).then(Sync.releer); },
    presencia(p) { Object.assign(Sync.yo, p); Sync.canal?.presencia(Sync.yo); },

    // ----- Cola offline -----
    pendientes() { try { return JSON.parse(localStorage.getItem(CLAVE_PEND) || '[]'); } catch (e) { return []; } },
    _encolar(op) {
      // Para marcar/desmarcar basta el último estado de cada ítem; publicar solo la última versión.
      let q = Sync.pendientes().filter((x) => !(x.fn === op.fn && x.args.p_codigo === op.args.p_codigo && (op.fn === 'nf_lista_publicar' || (op.fn === 'nf_item_set' && x.args.p_clave === op.args.p_clave))));
      q.push(op); localStorage.setItem(CLAVE_PEND, JSON.stringify(q));
    },
    _aplicarPendientesLocales() {
      // Mientras haya cambios sin enviar, la vista los muestra igual
      if (!Sync.lista) return;
      Sync.pendientes().filter((o) => o.args.p_codigo === Sync.codigo).forEach((o) => {
        if (o.fn === 'nf_item_set') { const i = Sync.lista.items.find((x) => x.clave === o.args.p_clave); if (i) { i.ok = o.args.p_ok; i.por = o.args.p_ok ? o.args.p_por : null; } }
        if (o.fn === 'nf_item_add' && !Sync.lista.items.some((x) => x.clave === o.args.p_clave)) Sync.lista.items.push({ clave: o.args.p_clave, nombre: o.args.p_nombre, cat: o.args.p_cat, cantidad: '', ok: false, manual: true, por: o.args.p_por });
        if (o.fn === 'nf_item_del') Sync.lista.items = Sync.lista.items.filter((x) => x.clave !== o.args.p_clave);
      });
    },
    async vaciarCola() {
      const q = Sync.pendientes(); if (!q.length || !Sync.motor) return 0;
      const resto = [];
      for (const op of q) { try { await Sync.motor.rpc(op.fn, op.args); } catch (e) { resto.push(op); } }
      localStorage.setItem(CLAVE_PEND, JSON.stringify(resto));
      if (resto.length < q.length) { Sync.canal?.avisar({ por: Sync.yo?.nombre, fn: 'cola' }); await Sync.releer(); }
      return q.length - resto.length;
    },
  };

  root.addEventListener?.('online', () => Sync.vaciarCola().then(Sync.releer));
  root.document?.addEventListener('visibilitychange', () => { if (!document.hidden) Sync.vaciarCola().then(Sync.releer); });
  root.NutriSync = Sync;
})(window);

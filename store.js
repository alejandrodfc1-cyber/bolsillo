// Datos: se guardan primero en el equipo (funciona sin internet) y luego se sincronizan.
const Store = (() => {
  const CFG = window.CFG || {};
  const NUBE = !!(CFG.url && CFG.key);
  const regs = new Map();
  let db, sesion = null, sincronizando = false, otraVez = false;
  let estado = NUBE ? 'sin-sesion' : 'local';
  let alCambiar = () => {};

  const nuevoId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  const pide = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tabla = (n, modo = 'readonly') => db.transaction(n, modo).objectStore(n);
  const kvGet = k => pide(tabla('kv').get(k));
  const kvSet = (k, v) => pide(tabla('kv', 'readwrite').put(v, k));

  async function abrir(cambio) {
    alCambiar = cambio;
    const r = indexedDB.open('bolsillo', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('reg', { keyPath: 'id' });
      r.result.createObjectStore('blobs', { keyPath: 'id' });
      r.result.createObjectStore('kv');
    };
    db = await pide(r);
    for (const x of await pide(tabla('reg').getAll())) regs.set(x.id, x);
    sesion = (await kvGet('sesion')) || null;
    if (NUBE && sesion) estado = 'pendiente';
    addEventListener('online', sync);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
    setInterval(() => { if (!document.hidden) sync(); }, 60000);
    sync();
  }

  const lista = col => [...regs.values()].filter(r => r.col === col && !r.del).map(r => ({ ...r.data, id: r.id }));
  const uno = id => { const r = regs.get(id); return r && !r.del ? { ...r.data, id } : null; };

  async function guardar(col, obj, borrado = false) {
    const id = obj.id || nuevoId();
    const data = { ...obj }; delete data.id;
    const r = { id, col, data, t: new Date().toISOString(), del: borrado, sucio: true };
    regs.set(id, r);
    await pide(tabla('reg', 'readwrite').put(r));
    alCambiar(); sync();
    return { ...data, id };
  }
  const borrar = id => { const r = regs.get(id); return r ? guardar(r.col, { ...r.data, id }, true) : null; };

  async function guardarArchivo(blob) {
    const id = nuevoId();
    await pide(tabla('blobs', 'readwrite').put({ id, blob, subido: false }));
    return { id, mime: blob.type };
  }
  async function archivo(id) {
    const local = await pide(tabla('blobs').get(id));
    if (local) return local.blob;
    if (!NUBE || !sesion) return null;
    try {
      const res = await api(`/storage/v1/object/authenticated/adjuntos/${sesion.uid}/${id}`);
      const blob = await res.blob();
      await pide(tabla('blobs', 'readwrite').put({ id, blob, subido: true }));
      return blob;
    } catch { return null; }
  }

  // ---------- nube ----------
  async function auth(ruta, cuerpo) {
    const res = await fetch(CFG.url + '/auth/v1/' + ruta, {
      method: 'POST', headers: { apikey: CFG.key, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo)
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(j.msg || j.error_description || 'No se pudo entrar'); e.status = res.status; throw e; }
    return j;
  }
  async function tomarSesion(j) {
    sesion = { token: j.access_token, refresh: j.refresh_token, vence: Date.now() + j.expires_in * 1000, uid: j.user.id, email: j.user.email };
    await kvSet('sesion', sesion);
  }
  async function entrar(email, password, nueva) {
    const j = await auth(nueva ? 'signup' : 'token?grant_type=password', { email, password });
    if (!j.access_token) return false;            // falta confirmar el correo
    const dueno = await kvGet('dueno');
    if (dueno && dueno !== j.user.id) await vaciar(); // datos de otra cuenta: no se mezclan
    await tomarSesion(j);
    await kvSet('dueno', sesion.uid);
    await kvSet('cursor', null);
    estado = 'pendiente'; alCambiar(); sync();
    return true;
  }
  async function salir() {
    await sync();
    if ([...regs.values()].some(r => r.sucio)) return false;
    await vaciar();
    sesion = null; await kvSet('sesion', null); await kvSet('dueno', null); await kvSet('cursor', null);
    estado = 'sin-sesion'; alCambiar();
    return true;
  }
  async function vaciar() {
    await pide(tabla('reg', 'readwrite').clear());
    await pide(tabla('blobs', 'readwrite').clear());
    regs.clear();
  }

  async function api(ruta, opt = {}) {
    if (Date.now() > sesion.vence - 60000) {
      try { await tomarSesion(await auth('token?grant_type=refresh_token', { refresh_token: sesion.refresh })); }
      catch (e) { if (e.status === 400 || e.status === 401) { sesion = null; await kvSet('sesion', null); } throw e; }
    }
    const res = await fetch(CFG.url + ruta, { ...opt, headers: { apikey: CFG.key, Authorization: 'Bearer ' + sesion.token, ...opt.headers } });
    if (!res.ok) throw new Error(await res.text());
    return res;
  }

  async function sync() {
    if (!NUBE || !sesion || !db) return;
    if (sincronizando) { otraVez = true; return; }
    sincronizando = true;
    try {
      // 1) archivos, 2) registros, 3) traer cambios de otros equipos
      for (const b of await pide(tabla('blobs').getAll())) {
        if (b.subido) continue;
        await api(`/storage/v1/object/adjuntos/${sesion.uid}/${b.id}`, {
          method: 'POST', headers: { 'Content-Type': b.blob.type || 'application/octet-stream', 'x-upsert': 'true' }, body: b.blob
        });
        await pide(tabla('blobs', 'readwrite').put({ ...b, subido: true }));
      }
      const sucios = [...regs.values()].filter(r => r.sucio);
      for (let i = 0; i < sucios.length; i += 200) {
        const lote = sucios.slice(i, i + 200);
        await api('/rest/v1/registros?on_conflict=user_id,id', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(lote.map(r => ({ id: r.id, user_id: sesion.uid, col: r.col, data: r.data, t: r.t, del: r.del })))
        });
        for (const r of lote) if (regs.get(r.id) === r) { r.sucio = false; await pide(tabla('reg', 'readwrite').put(r)); }
      }
      const cursor = await kvGet('cursor');
      const desde = cursor ? new Date(new Date(cursor) - 120000).toISOString() : '1970-01-01T00:00:00Z';
      let max = cursor, cambios = false;
      for (let off = 0; ; off += 1000) { // paginado: Supabase entrega 1000 filas como maximo
        const filas = await (await api(`/rest/v1/registros?select=id,col,data,t,del,server_t&server_t=gt.${encodeURIComponent(desde)}&order=server_t,id&limit=1000&offset=${off}`)).json();
        for (const f of filas) {
          const l = regs.get(f.id);
          if (!max || f.server_t > max) max = f.server_t;
          if (l && (l.sucio || Date.parse(l.t) >= Date.parse(f.t))) continue;
          const r = { id: f.id, col: f.col, data: f.data, t: f.t, del: f.del, sucio: false };
          regs.set(r.id, r); await pide(tabla('reg', 'readwrite').put(r)); cambios = true;
        }
        if (filas.length < 1000) break;
      }
      await kvSet('cursor', max);
      const antes = estado; estado = 'al-dia';
      if (cambios || antes !== estado) alCambiar();
    } catch (e) {
      console.warn('sync', e);
      estado = sesion ? (navigator.onLine ? 'error' : 'sin-internet') : 'sin-sesion';
      alCambiar();
    } finally {
      sincronizando = false;
      if (otraVez) { otraVez = false; sync(); }
    }
  }

  return { abrir, lista, uno, guardar, borrar, guardarArchivo, archivo, entrar, salir, sync, NUBE,
    get estado() { return estado; }, get email() { return sesion?.email; },
    get todos() { return [...regs.values()]; } };
})();

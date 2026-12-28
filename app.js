'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = new Intl.NumberFormat('es-CL', { style: 'currency', currency: window.CFG.moneda || 'CLP', maximumFractionDigits: 0 });
const fmt = n => (n < 0 ? '−' : '') + money.format(Math.abs(n || 0));
const num = s => Number(String(s).replace(/\D/g, '')) || 0;

// ---------- fechas (hora local) ----------
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fecha = s => new Date(s + 'T12:00:00');
const hoy = () => iso(new Date());
const mesDe = s => s.slice(0, 7);
const diasMes = m => new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
const sumaMes = (m, k) => iso(new Date(+m.slice(0, 4), +m.slice(5) - 1 + k, 1)).slice(0, 7);
const nombreMes = (m, largo) => fecha(m + '-01').toLocaleDateString('es-CL', largo ? { month: 'long', year: 'numeric' } : { month: 'short' });
const dia = s => s === hoy() ? 'Hoy' : fecha(s).toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' });

// ---------- categorias ----------
const BASE = [
  ['transporte', 'out', '🚌', 'Transporte'], ['bus', 'out', '🚍', 'Bus', 'transporte'], ['uber', 'out', '🚗', 'Uber', 'transporte'], ['didi', 'out', '🚕', 'Didi', 'transporte'], ['indriver', 'out', '🚙', 'InDriver', 'transporte'], ['transp_otros', 'out', '🛞', 'Otros', 'transporte'],
  ['comida', 'out', '🍽️', 'Comida'], ['super', 'out', '🛒', 'Supermercado', 'comida'], ['panaderia', 'out', '🥖', 'Panadería', 'comida'], ['feria', 'out', '🥬', 'Feria libre', 'comida'], ['carniceria', 'out', '🥩', 'Carnicería', 'comida'],
  ['servicios', 'out', '💡', 'Servicios'], ['esval', 'out', '🚰', 'Esval', 'servicios'], ['movistar', 'out', '📱', 'Movistar', 'servicios'], ['gas', 'out', '🔥', 'Gas', 'servicios'], ['serv_otros', 'out', '🧾', 'Otros', 'servicios'],
  ['familia', 'out', '👨‍👩‍👧', 'Familia'], ['fam1', 'out', '👤', 'Persona 1', 'familia'], ['fam2', 'out', '👤', 'Persona 2', 'familia'], ['fam3', 'out', '👤', 'Persona 3', 'familia'], ['fam_otros', 'out', '👥', 'Otros', 'familia'],
  ['salud', 'out', '💊', 'Salud'], ['medicamentos', 'out', '💊', 'Medicamentos', 'salud'], ['examenes', 'out', '🔬', 'Exámenes', 'salud'], ['salud_otros', 'out', '🩺', 'Otros', 'salud'],
  ['ocio', 'out', '🎉', 'Ocio'], ['ropa', 'out', '👕', 'Ropa'], ['otros', 'out', '📦', 'Otros'],
  ['sueldo', 'in', '💼', 'Sueldo'], ['renta', 'in', '🏘️', 'Renta fija'], ['otrosin', 'in', '➕', 'Otros']
].map(([id, tipo, emoji, nombre, padre]) => ({ id, tipo, emoji, nombre, padre })).concat(
  // categorias de la primera version: quedan guardadas por si se quieren recuperar
  [['casa', 'out', '🏠', 'Vivienda'], ['educacion', 'out', '📚', 'Educación'], ['deudas', 'out', '💳', 'Deudas'], ['negocio', 'in', '🏪', 'Negocio'], ['extra', 'in', '🎁', 'Extra / regalo'], ['venta', 'in', '🏷️', 'Venta'], ['prestamo', 'in', '🤝', 'Préstamo / cobro']]
    .map(([id, tipo, emoji, nombre]) => ({ id, tipo, emoji, nombre, oculta: true })),
  [{ id: 'divisas', tipo: 'out', emoji: '💱', nombre: 'Compra de divisas', oculta: true, especial: true }]);

// ---------- formas de pago ----------
const MEDIOS = [
  ['efectivo', 'efectivo', 'Efectivo'], ['deb_estado', 'debito', 'BancoEstado'], ['deb_falabella', 'debito', 'Falabella'], ['deb_otro', 'debito', 'Otro banco'],
  ['tc_falabella', 'credito', 'Falabella'], ['tc_lider', 'credito', 'Líder'], ['tc_otra', 'credito', 'Otra tarjeta']
].map(([id, clase, nombre]) => ({ id, clase, nombre }));
const todosMedios = () => {
  const m = new Map(MEDIOS.map(x => [x.id, x]));
  Store.lista('medio').forEach(x => m.set(x.id, { ...m.get(x.id), ...x }));
  return [...m.values()];
};
const medios = clase => todosMedios().filter(x => !x.oculta && (!clase || x.clase === clase));
const medio = id => todosMedios().find(x => x.id === id) || MEDIOS[0];
const nomMedio = m => m.clase === 'efectivo' ? '💵 Efectivo' : m.clase === 'debito' ? `🏧 Débito ${m.nombre}` : `💳 Crédito ${m.nombre}`;
const conCredito = x => x.tipo === 'out' && medio(x.medio).clase === 'credito';
// corte: desde esta fecha se mide el ahorro; antes de ella todo cuenta, para poder probar
const CORTE = '2027-01-01';
const enCorte = () => hoy() >= CORTE;
const vigentes = l => enCorte() ? l.filter(x => x.fecha >= CORTE) : l;
const cuentas = () => todosMedios().filter(x => x.clase !== 'credito');
const inicial = id => medio(id).saldo ?? (id === 'efectivo' ? cfg().saldoInicial || 0 : 0);
// lo que habia en cada cuenta al corte, mas todo lo que entro y menos lo que salio de ella
const saldoCta = (l, id) => vigentes(l).reduce((s, x) => {
  const de = x.medio || 'efectivo';
  if (x.tipo === 'in') return de === id ? s + x.monto : s;
  if (x.tipo === 'tras' && x.cat === id) s += x.monto;
  return de === id ? s - x.monto : s;
}, inicial(id));
// ahorro que traias: lo de las cuentas menos lo que ya debias en tarjetas
const ahorroAnterior = () => suma(cuentas(), c => inicial(c.id)) - suma(todosMedios().filter(x => x.clase === 'credito'), t => t.deuda || 0);
// comprar con tarjeta suma deuda; pagar la tarjeta la baja (no es un gasto nuevo)
const deuda = (l, id) => (medio(id).deuda || 0)
  + vigentes(l).filter(x => x.tipo === 'out' && x.medio === id).reduce((s, x) => s + x.monto, 0)
  - vigentes(l).filter(x => x.tipo === 'pago' && x.cat === id).reduce((s, x) => s + x.monto, 0);
// una compra en cuotas reparte su monto: la primera este mes y el resto en los meses siguientes
function cuotasFuturas(l, id) {
  const actual = mesDe(hoy());
  return vigentes(l).filter(x => x.tipo === 'out' && x.medio === id && x.cuotas > 1).reduce((s, x) => {
    const parte = Math.floor(x.monto / x.cuotas);
    for (let k = 0; k < x.cuotas; k++) if (sumaMes(mesDe(x.fecha), k) > actual) s += k === x.cuotas - 1 ? x.monto - parte * k : parte;
    return s;
  }, 0);
}
const delMesTarjeta = (l, id) => Math.max(0, deuda(l, id) - cuotasFuturas(l, id));
// borrar una categoria solo la oculta: lo ya anotado conserva su nombre
const todasCats = () => {
  const m = new Map(BASE.map(c => [c.id, c]));
  Store.lista('cat').forEach(c => m.set(c.id, { ...m.get(c.id), ...c }));
  return [...m.values()];
};
const cats = tipo => todasCats().filter(c => !c.oculta && !(c.padre && cat(c.padre).oculta) && (!tipo || c.tipo === tipo));
// un solo nivel: categoria principal y sus subcategorias
const principales = tipo => cats(tipo).filter(c => !c.padre);
const hijas = id => cats().filter(c => c.padre === id);
const raiz = id => cat(id).padre || id;
const enArbol = l => l.filter(c => !c.padre).flatMap(p => [p, ...l.filter(c => c.padre === p.id)]);
// en que subcategoria se fue lo gastado en una principal
function detalle(l, mes, id) {
  if (!hijas(id).length) return [];
  const o = delMes(l, mes, 'out').filter(x => raiz(x.cat) === id).reduce((a, x) => (a[x.cat] = (a[x.cat] || 0) + x.monto, a), {});
  const total = Object.values(o).reduce((a, b) => a + b, 0);
  return Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k === id ? 'Sin detalle' : `${cat(k).emoji} ${cat(k).nombre}`, v, pct: Math.round(v / total * 100) }));
}
const cat = id => {
  const c = todasCats().find(x => x.id === id);
  if (c) return c;
  const t = todosMedios().find(x => x.id === id); // los pagos de tarjeta guardan la tarjeta como categoria
  if (t) return t.clase === 'credito' ? { emoji: '💳', nombre: 'Pago ' + t.nombre } : { emoji: '🔁', nombre: 'Traspaso a ' + t.nombre };
  return { emoji: '📦', nombre: 'Sin categoría' };
};
const nomCat = id => `${cat(id).emoji} ${cat(id).nombre}`;
const CLASES = { out: [['variable', 'Variable'], ['fija', 'Fija']], in: [['fija', 'Fija'], ['fortuita', 'Fortuita'], ['otro', 'Otro concepto']] };
const claseDe = c => ['sueldo', 'renta', 'negocio'].includes(c) ? 'fija' : ['extra', 'venta'].includes(c) ? 'fortuita' : 'otro';
const FREQ = { mensual: 'Cada mes', semanal: 'Cada semana', quincenal: 'Cada 2 semanas', anual: 'Cada año' };

// ---------- calculos ----------
const movs = () => Store.lista('mov').sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.creado || 0) - (a.creado || 0));
const suma = (l, f) => l.reduce((s, x) => s + (f ? f(x) : x.monto), 0);
const cfg = () => Store.uno('cfg') || { id: 'cfg', saldoInicial: 0 };
const delMes = (l, m, tipo) => l.filter(x => mesDe(x.fecha) === m && x.tipo === tipo);

function ocurrencias(r, hasta) {
  const ini = fecha(r.inicio), res = [];
  for (let i = 0; i < 600 && !(r.cuotas && i >= r.cuotas); i++) {
    let d;
    if (r.freq === 'semanal' || r.freq === 'quincenal') d = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() + i * (r.freq === 'semanal' ? 7 : 14), 12);
    else {
      const k = r.freq === 'anual' ? i * 12 : i;
      const m = sumaMes(mesDe(r.inicio), k);
      d = fecha(`${m}-${String(Math.min(ini.getDate(), diasMes(m))).padStart(2, '0')}`);
    }
    const s = iso(d);
    if (s > hasta) break;
    res.push({ r, periodo: s, n: i + 1, id: `${r.id}_${s}` });
  }
  return res;
}
// cargos y entradas fijas que aun no se han confirmado (incluye atrasados)
function porPagar(hasta = `${mesDe(hoy())}-${diasMes(mesDe(hoy()))}`) {
  return Store.lista('rec').flatMap(r => ocurrencias(r, hasta))
    .filter(o => !Store.uno(o.id) && !(o.r.omitidos || []).includes(o.periodo))
    .filter(o => !(enCorte() && o.r.tipo === 'out' && o.periodo < CORTE))
    .sort((a, b) => a.periodo.localeCompare(b.periodo));
}
function presupuestos(mes) {
  const vig = {};
  Store.lista('ppto').filter(p => p.desde <= mes).sort((a, b) => a.desde.localeCompare(b.desde)).forEach(p => vig[p.cat] = p.monto);
  return Object.fromEntries(Object.entries(vig).filter(([k, v]) => v > 0 && !cat(k).oculta && !cat(k).padre));
}
const gastoPorCat = (l, mes) => delMes(l, mes, 'out').reduce((o, x) => (o[raiz(x.cat)] = (o[raiz(x.cat)] || 0) + x.monto, o), {});

function resumen() {
  const l = movs(), m = mesDe(hoy());
  const saldo = suma(cuentas(), c => saldoCta(l, c.id));
  const anterior = ahorroAnterior(), protegido = Math.max(0, anterior - suma(vigentes(l).filter(x => x.divisa && x.deAhorro), x => x.monto));
  const deudaTotal = suma(medios('credito'), t => delMesTarjeta(l, t.id));
  const metasDeAhorro = suma(Store.lista('meta'), x => Math.min(x.deAhorro || 0, x.ahorrado));
  const apartado = suma(Store.lista('meta'), x => x.ahorrado) - Math.min(metasDeAhorro, protegido);
  const pend = porPagar();
  const comprometido = suma(pend.filter(o => o.r.tipo === 'out'), o => o.r.monto);
  const quedan = diasMes(m) - new Date().getDate() + 1;
  // de una compra en cuotas solo pesa hoy la primera cuota
  const gastadoHoy = suma(l.filter(x => x.tipo === 'out' && x.fecha === hoy() && !x.recId), x => x.cuotas > 1 ? Math.floor(x.monto / x.cuotas) : x.monto);
  const libre = saldo - protegido - apartado - comprometido - deudaTotal;
  return { l, m, saldo, anterior, protegido, deudaTotal, apartado, comprometido, pend, libre, quedan, gastadoHoy, porDia: Math.max(0, (libre + gastadoHoy) / quedan - gastadoHoy) };
}

// consejos a partir de los datos reales
function consejos(R) {
  const c = [], { l, m } = R;
  const sal = delMes(l, m, 'out'), ent = delMes(l, m, 'in');
  const total = suma(sal), avance = new Date().getDate() / diasMes(m);
  if (!l.length) return [['💡', 'Empieza por 3 cosas: tu saldo actual (Ajustes), tus pagos fijos y un presupuesto (Plan). Desde ahí la app te avisa sola.']];
  if (R.libre < 0) c.push(['🚨', R.protegido ? `Estás gastando ${fmt(Math.min(-R.libre, R.protegido))} de tu ahorro anterior. Frena hasta que entre plata.` : `Te faltan ${fmt(-R.libre)} para cubrir pagos pendientes y tarjetas. Frena los gastos variables.`]);
  const pp = presupuestos(m), g = gastoPorCat(l, m);
  Object.entries(pp).forEach(([k, v]) => {
    const u = (g[k] || 0) / v;
    if (u > 1) c.push(['🔴', `${nomCat(k)}: pasaste el presupuesto por ${fmt(g[k] - v)}.`]);
    else if (u > avance + .2 && u > .5) c.push(['🟠', `${nomCat(k)}: llevas ${Math.round(u * 100)}% y el mes va en ${Math.round(avance * 100)}%.`]);
  });
  if (!Object.keys(pp).length && total) c.push(['🎯', 'Sin presupuesto no hay control. Ponle un tope a tus 3 categorías más caras (Plan).']);
  const chicos = sal.filter(x => x.monto <= 5000 && !x.recId);
  if (chicos.length >= 8) c.push(['🐜', `Gastos hormiga: ${chicos.length} compras chicas suman ${fmt(suma(chicos))} este mes.`]);
  const ant = gastoPorCat(l.filter(x => +x.fecha.slice(8) <= new Date().getDate()), sumaMes(m, -1));
  const sube = Object.entries(g).map(([k, v]) => [k, v - (ant[k] || 0), ant[k]]).filter(x => x[2] && x[1] > x[2] * .25).sort((a, b) => b[1] - a[1])[0];
  if (sube) c.push(['📈', `${nomCat(sube[0])} va ${fmt(sube[1])} más caro que a esta fecha del mes pasado.`]);
  const ing = suma(ent), fijos = suma(sal.filter(x => x.clase === 'fija'));
  if (ing && fijos / ing > .5) c.push(['⚖️', `Tus gastos fijos se llevan el ${Math.round(fijos / ing * 100)}% de lo que entró. Lo sano es menos de 50%.`]);
  if (ing > total && !R.apartado) c.push(['🐷', `Vas con ${fmt(ing - total)} a favor. Aparta una parte en una meta antes de gastarla.`]);
  if (!c.length) c.push(['✅', 'Vas en orden. Sigue anotando cada gasto en el momento.']);
  return c.slice(0, 3);
}

// ---------- colores ----------
const PALETAS = [['bosque', 'Bosque', '#1f4d3a'], ['oceano', 'Océano', '#1d4e73'], ['ciruela', 'Ciruela', '#5b4a7d'], ['arcilla', 'Arcilla', '#9a523a'], ['grafito', 'Grafito', '#34383d']];
const paletaActual = () => localStorage.getItem('paleta') || 'bosque';
const ponerPaleta = id => { localStorage.setItem('paleta', id); document.documentElement.dataset.paleta = id; document.querySelector('meta[name=theme-color]').content = PALETAS.find(p => p[0] === id)?.[2] || PALETAS[0][2]; };
ponerPaleta(paletaActual());

// ocultar montos a quien mire la pantalla; se recuerda en este equipo
const oculto = () => localStorage.getItem('oculto') === '1';
const aplicarOculto = () => document.body.classList.toggle('privado', oculto());
aplicarOculto();

// ---------- vistas ----------
let vista = 'inicio', mesVer = mesDe(hoy()), filtro = { tipo: '', q: '' };

function frecuentes() {
  const cuenta = {};
  movs().slice(0, 300).filter(x => x.tipo === 'out' && !x.recId).forEach(x => {
    const k = `${x.cat}|${x.monto}|${x.nota || ''}|${x.medio || ''}`;
    (cuenta[k] ||= { n: 0, x }).n++;
  });
  return Object.values(cuenta).filter(c => c.n >= 2).sort((a, b) => b.n - a.n).slice(0, 6).map(c => c.x);
}

const filaMov = x => `<button class="item" data-a="ver" data-v="${esc(x.id)}">
  <i>${cat(x.cat).emoji}</i><span><b>${esc(x.nota || cat(x.cat).nombre)}</b><small>${dia(x.fecha)}${x.tipo !== 'in' ? ' · ' + esc(medio(x.medio).nombre) : ''}${x.cuotas > 1 ? ` · ${x.cuotas} cuotas` : ''}${x.fotos?.length ? ' · 📷' : ''}${x.audio ? ' · 🎙️' : ''}</small></span>
  <strong class="${x.tipo === 'in' ? 'bien' : ''}">${x.tipo === 'in' ? '+' : x.tipo === 'pago' || x.tipo === 'tras' ? '↔ ' : '−'}${fmt(x.monto)}</strong></button>`;

const V = {
  inicio() {
    const R = resumen(), ent = suma(delMes(R.l, R.m, 'in')), sal = suma(delMes(R.l, R.m, 'out'));
    const frec = frecuentes();
    // los sueldos semanales ya ganados se juntan en una sola linea, para cobrar 1 o varios
    const porCobrar = Object.values(R.pend.filter(o => o.r.tipo === 'in' && o.r.freq === 'semanal' && o.periodo <= hoy()).reduce((a, o) => ((a[o.r.id] ||= []).push(o), a), {}));
    const cercanos = R.pend.filter(o => !(o.r.tipo === 'in' && o.r.freq === 'semanal')).slice(0, 6);
    const tarjetas = medios('credito').map(t => ({ ...t, debe: deuda(R.l, t.id), mes: delMesTarjeta(R.l, t.id) })).filter(t => t.debe);
    const patrimonio = R.saldo - suma(medios('credito'), t => deuda(R.l, t.id));
    const fila = (icono, titulo, sub, botones, mal) => `<div class="item"><i>${icono}</i><span><b>${titulo}</b><small class="${mal ? 'mal' : ''}">${sub}</small></span>${botones}</div>`;
    // todo lo que espera una accion, en una sola lista
    const tareas = [
      ...porCobrar.map(os => `<div class="bloque">${fila('💼', esc(os[0].r.nombre), `${os.length} ${os.length > 1 ? 'semanas' : 'semana'} por cobrar. ¿Cuántas te pagaron?`, '')}<div class="chips">${os.slice(0, 6).map((o, i) => `<button class="chip" data-a="cobrar" data-v="${esc(o.r.id)}|${i + 1}">${i + 1} · ${fmt((i + 1) * o.r.monto)}</button>`).join('')}</div></div>`),
      ...Store.lista('pend').sort((a, b) => b.creado - a.creado).map(p => fila('🎙️', esc(p.texto || 'Nota de voz'), `${dia(p.fecha)}${p.monto ? ' · ' + fmt(p.monto) : ''}`, `${p.audio ? `<button class="ico" data-a="oir" data-v="${esc(p.audio.id)}" aria-label="Escuchar">▶️</button>` : ''}<button class="btn mini" data-a="resolver" data-v="${esc(p.id)}">Anotar</button><button class="ico suave" data-a="quitar-pend" data-v="${esc(p.id)}" aria-label="Descartar">✕</button>`)),
      ...cercanos.map(o => fila(cat(o.r.cat).emoji, esc(o.r.nombre), `${o.periodo < hoy() ? 'Atrasado · ' : ''}${dia(o.periodo)}${o.r.cuotas ? ` · cuota ${o.n}/${o.r.cuotas}` : ''} · ${fmt(o.r.monto)}`, `<button class="ico suave" data-a="voz-fijo" data-v="${esc(o.id)}" title="No pude: dejar nota de voz" aria-label="Dejar nota de voz">🎙️</button><button class="btn mini" data-a="pagar" data-v="${esc(o.id)}">${o.r.tipo === 'in' ? 'Recibido' : 'Pagado'}</button>`, o.periodo < hoy())),
      ...tarjetas.map(t => fila('💳', esc(t.nombre), `Este mes ${fmt(t.mes)}${t.debe > t.mes ? ` · deuda total ${fmt(t.debe)}` : ''}`, `<button class="btn mini" data-a="pagar-tarjeta" data-v="${esc(t.id)}">Pagar</button>`))
    ];
    const ahorro = ent - sal, tope = Math.max(ent, sal, 1);
    const [ci, ct] = consejos(R)[0];
    // el arco muestra cuanto queda del cupo de hoy
    const cupo = Math.max(0, (R.libre + R.gastadoHoy) / R.quedan), parte = cupo ? Math.min(1, R.porDia / cupo) : 0;
    const fecha = new Date().toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric' }).replace(',', '');
    return `<div class="portada">${enCorte() ? '' : '<p class="aviso">Modo prueba · la cuenta real parte el 1 de enero</p>'}
    <div class="cabeza"><span>${fecha}</span><button data-a="ojo" aria-pressed="${oculto()}" aria-label="${oculto() ? 'Mostrar montos' : 'Ocultar montos'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.500-6 10-6 10 6 10 6-3.500 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.800"/>${oculto() ? '<path d="M4 4l16 16"/>' : ''}</svg></button></div>
    <section class="hero arco" data-a="cuenta" role="button" tabindex="0" aria-label="Ver cómo se calcula">
      <svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="90"/>${parte ? `<circle class="lleno" cx="100" cy="100" r="90" pathLength="100" stroke-dasharray="${(parte * 100).toFixed(1)} 100" transform="rotate(-90 100 100)"/>` : ''}</svg>
      <div><small>Te quedan hoy</small><div class="grande">${fmt(R.porDia)}</div><small>${cupo ? `de <span class="monto-privado">${fmt(cupo)}</span>` : 'sin margen por ahora'}</small></div>
    </section>
    <div class="dos"><span>En banco y efectivo<b class="monto-privado">${fmt(R.saldo)}</b></span><span>Por pagar<b class="monto-privado">${fmt(R.comprometido + R.deudaTotal)}</b></span></div>
    <div class="acciones"><button class="principal" data-a="nuevo" data-v="out">Anotar gasto</button>
      <p><button data-a="nuevo" data-v="in">Entró plata</button><i>·</i><button data-a="voz">Recordar con voz</button></p></div>
    <button class="desliza" data-a="ver-mas"><span>${tareas.length ? `${tareas.length} ${tareas.length > 1 ? 'cosas' : 'cosa'} por hacer` : 'Ver mi mes'}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></div>
    ${frec.length ? `<div class="chips fila-chips ancha">${frec.map(x => `<button class="chip" data-a="repetir" data-v="${esc(x.id)}">${cat(x.cat).emoji} ${esc(x.nota || cat(x.cat).nombre)} ${fmt(x.monto)}</button>`).join('')}</div>` : ''}
    ${tareas.length ? `<section><h2>Por hacer <span class="cuenta">${tareas.length}</span></h2>${tareas.slice(0, 3).join('')}${tareas.length > 3 ? `<details><summary>Ver ${tareas.length - 3} más</summary>${tareas.slice(3).join('')}</details>` : ''}</section>` : ''}
    <section><h2>${nombreMes(R.m, true)}</h2>
      <small>${ahorro < 0 ? 'Gastaste más de lo que entró' : 'Ahorro del mes'}</small><div class="medio-grande ${ahorro < 0 ? 'mal' : 'bien'}">${fmt(ahorro)}</div>
      <div class="fila"><span>Entró</span><span>${fmt(ent)}</span></div><div class="pista"><i class="ok" style="width:${ent / tope * 100}%"></i></div>
      <div class="fila"><span>Salió</span><span>${fmt(sal)}</span></div><div class="pista"><i class="sal" style="width:${sal / tope * 100}%"></i></div></section>
    <section><details class="saldos" data-k="saldos"><summary><span>Lo que tienes hoy</span><b>${fmt(patrimonio)}</b></summary><table>
      ${cuentas().map(c => [c, saldoCta(R.l, c.id)]).filter(([, v]) => v).map(([c, v]) => `<tr><td>${esc(c.nombre)}</td><td>${fmt(v)}</td></tr>`).join('')}
      ${misDivisas(R.l).map(([k, d]) => `<tr><td>${k}${d.conCambio ? ` (cambio promedio $${conDecimales(d.pesos / d.conCambio)})` : ''}</td><td>${conDecimales(d.cantidad)} ${k}</td></tr>`).join('')}
      ${Store.lista('deuda').filter(p => saldoDeuda(p) > 0).map(p => `<tr><td>Debes a ${esc(p.nombre)}</td><td>${conDecimales(saldoDeuda(p))} ${p.divisa}</td></tr>`).join('')}
      <tr><td>Deuda de tarjetas</td><td>${fmt(patrimonio - R.saldo)}</td></tr>
      <tr class="det"><td>Ahorro anterior (al 31-12)</td><td>${fmt(R.anterior)}</td></tr>
      <tr class="det"><td>Ahorrado desde entonces</td><td>${fmt(patrimonio + suma(misDivisas(R.l), ([, d]) => d.comprado) - R.anterior)}</td></tr></table></details></section>
    <p class="consejo ancha"><i>${ci}</i><span>${esc(ct)}</span></p>
    <section class="ancha"><h2>Últimos movimientos</h2>${R.l.slice(0, 5).map(filaMov).join('') || '<p class="vacio">Aún no hay movimientos. Toca “− Gasto” para anotar el primero.</p>'}${R.l.length > 5 ? '<button class="enlace" data-a="ir" data-v="movs">Ver todos</button>' : ''}</section>`;
  },

  movs() {
    return `<section class="ancha"><div class="filtros">${selMes()}
      <select id="f-tipo"><option value="">Todo</option><option value="out">Salidas</option><option value="in">Entradas</option><option value="pago">Pagos y traspasos</option></select>
      <input id="f-q" type="search" placeholder="Buscar…" value="${esc(filtro.q)}"></div><div id="resultados">${resultados()}</div></section>`;
  },

  plan() {
    const l = movs(), pp = presupuestos(mesVer), g = gastoPorCat(l, mesVer);
    const est = suma(Object.values(pp), v => v), eje = suma(Object.keys(pp), k => g[k] || 0);
    const metas = Store.lista('meta'), recs = Store.lista('rec');
    return `<section><h2>Presupuesto</h2>${selMes()}
      <div class="tres claro"><span><small>Estimado</small><b>${fmt(est)}</b></span><span><small>Ejecutado</small><b>${fmt(eje)}</b></span><span><small>${est - eje < 0 ? 'Excedido' : 'Disponible'}</small><b class="${est - eje < 0 ? 'mal' : 'bien'}">${fmt(Math.abs(est - eje))}</b></span></div>
      ${((filas) => { const con = filas.filter(c => pp[c.id] || g[c.id]), sin = filas.filter(c => !pp[c.id] && !g[c.id]); const pinta = c => {
        const v = pp[c.id], x = g[c.id] || 0, u = v ? x / v : 0;
        return `<button class="ppto" data-a="ppto" data-v="${esc(c.id)}"><div class="fila"><span>${c.emoji} ${esc(c.nombre)}</span><span>${v ? `<strong>${fmt(x)}</strong> de ${fmt(v)}` : `${x ? fmt(x) + ' · ' : ''}<u>poner tope</u>`}</span></div>
        ${v ? `<div class="pista"><i class="${u > 1 ? 'crit' : u > .8 ? 'avisa' : 'ok'}" style="width:${Math.min(100, u * 100)}%"></i></div><small>${u > 1 ? '🔴 Excedido' : u > .8 ? '🟠 Al límite' : '🟢 Bien'} · ${Math.round(u * 100)}%</small>` : ''}${detalle(l, mesVer, c.id).map(d => `<div class="fila sub"><span>${esc(d.label)}</span><span>${fmt(d.v)} · ${d.pct}%</span></div>`).join('')}</button>`;
      }; return con.sort((a, b) => !!pp[b.id] - !!pp[a.id]).map(pinta).join('') + (sin.length ? `<details><summary>Poner tope a otra categoría</summary>${sin.map(pinta).join('')}</details>` : ''); })(principales('out'))}</section>
    <section><h2>Pagos y entradas fijas</h2>${recs.map(r => `<button class="item" data-a="rec" data-v="${esc(r.id)}"><i>${cat(r.cat).emoji}</i><span><b>${esc(r.nombre)}</b><small>${FREQ[r.freq]} desde ${dia(r.inicio)}${r.cuotas ? ` · ${r.cuotas} cuotas` : ''}</small></span><strong class="${r.tipo === 'in' ? 'bien' : ''}">${fmt(r.monto)}</strong></button>`).join('') || '<p class="vacio">Arriendo, luz, cuotas, sueldo… cárgalos una vez y después solo tocas “Pagado”.</p>'}
      <button class="btn ancho" data-a="rec">＋ Agregar fijo</button></section>
    <section><h2>Metas de ahorro</h2>${metas.map(x => `<button class="ppto" data-a="meta" data-v="${esc(x.id)}"><div class="fila"><span>🐷 ${esc(x.nombre)}</span><span><strong>${fmt(x.ahorrado)}</strong> de ${fmt(x.objetivo)}</span></div><div class="pista"><i class="ok" style="width:${Math.min(100, x.ahorrado / (x.objetivo || 1) * 100)}%"></i></div><small>${x.ahorrado >= x.objetivo ? '🎉 Meta cumplida' : `Faltan ${fmt(x.objetivo - x.ahorrado)} · ${Math.floor(x.ahorrado / (x.objetivo || 1) * 100)}%`}</small></button>`).join('')}
      <button class="btn ancho" data-a="meta">＋ Nueva meta</button></section>
    <section><h2>Deudas en divisas</h2>${Store.lista('deuda').map(p => `<button class="item" data-a="deuda" data-v="${esc(p.id)}"><i>🤝</i><span><b>${esc(p.nombre)}</b><small>${saldoDeuda(p) > 0 ? 'Le debes' : 'Al día'}</small></span><strong>${conDecimales(saldoDeuda(p))} ${p.divisa}</strong></button>`).join('') || '<p class="vacio">Cuando alguien entregue divisas por ti, anótalo aquí.</p>'}
      <button class="btn ancho" data-a="deuda">＋ Nueva deuda</button></section>`;
  },

  graficos() {
    const l = movs(), g = gastoPorCat(l, mesVer), pp = presupuestos(mesVer);
    const seis = [-5, -4, -3, -2, -1, 0].map(k => { const m = sumaMes(mesVer, k); return { label: nombreMes(m), a: suma(delMes(l, m, 'in')), b: suma(delMes(l, m, 'out')) }; });
    const dias = diasMes(mesVer), ultimo = mesVer === mesDe(hoy()) ? new Date().getDate() : mesVer < mesDe(hoy()) ? dias : 0;
    let ac = 0;
    // con presupuesto se comparan solo las categorias que tienen tope
    const gastos = delMes(l, mesVer, 'out').filter(x => !Object.keys(pp).length || pp[x.cat]);
    const acum = Array.from({ length: ultimo }, (_, i) => ac += suma(gastos.filter(x => +x.fecha.slice(8) === i + 1)));
    const catsMes = Object.entries(g).map(([k, v]) => ({ label: esc(nomCat(k)), v, meta: pp[k], sub: detalle(l, mesVer, k).map(d => ({ ...d, label: esc(d.label) })) })).sort((a, b) => b.v - a.v);
    const clases = tipo => CLASES[tipo].map(([k, n]) => `<tr><td>${tipo === 'in' ? 'Entrada ' + n.toLowerCase() : k === 'fija' ? 'Gasto fijo' : 'Gasto variable'}</td><td>${fmt(suma(delMes(l, mesVer, tipo).filter(x => x.clase === k)))}</td></tr>`).join('');
    return `<section class="ancha">${selMes()}</section>
    <section><h2>En qué se va la plata</h2>${Charts.categorias(catsMes, fmt)}</section>
    <section><h2>Ritmo del mes</h2>${Charts.ritmo(acum, dias, suma(Object.values(pp), v => v), fmt)}</section>
    <section><h2>Entradas y salidas, 6 meses</h2>${Charts.meses(seis, fmt)}
      <details open><summary>Ahorro por mes</summary><table><tr><th>Mes</th><th>Entró</th><th>Gastó</th><th>Ahorro</th></tr>${seis.filter(d => d.a || d.b).map(d => `<tr><td>${d.label}</td><td>${fmt(d.a)}</td><td>${fmt(d.b)}</td><td>${fmt(d.a - d.b)}</td></tr>`).join('')}</table></details></section>
    <section><h2>Fijo contra variable</h2><table>${clases('in')}${clases('out')}</table></section>`;
  },

  docs() {
    const items = [
      ...movs().flatMap(x => (x.fotos || []).map(f => ({ f, cat: x.cat, titulo: x.nota || cat(x.cat).nombre, fecha: x.fecha, a: 'ver', id: x.id }))),
      ...Store.lista('doc').flatMap(x => (x.fotos || []).map(f => ({ f, cat: x.cat, titulo: x.titulo, fecha: x.fecha, a: 'doc', id: x.id })))
    ].sort((a, b) => b.fecha.localeCompare(a.fecha));
    const grupos = Object.groupBy(items, i => raiz(i.cat));
    return `<section class="ancha"><h2>Carpeta de documentos</h2><button class="btn ancho" data-a="doc">＋ Guardar documento</button>
      ${Object.entries(grupos).map(([k, l]) => `<details open><summary>📁 ${esc(nomCat(k))} (${l.length})</summary><div class="galeria">${l.map(i => `<button data-a="${i.a}" data-v="${esc(i.id)}">${miniatura(i.f)}<b>${esc(i.titulo)}</b><small>${dia(i.fecha)}</small></button>`).join('')}</div></details>`).join('') || '<p class="vacio">Las fotos de boletas y documentos aparecen aquí, ordenadas por categoría.</p>'}</section>`;
  },

  ajustes() {
    const cuenta = !Store.NUBE ? `<p>Los datos se guardan <b>solo en este equipo</b>. Para verlos en teléfono, PC y tablet hay que conectar la nube (ver README).</p>`
      : Store.email ? `<p>Conectado como <b>${esc(Store.email)}</b>.</p><button class="btn" data-a="sync">Sincronizar ahora</button> <button class="btn" data-a="salir">Cerrar sesión</button>`
      : `<form id="f-login"><p>Entra con la misma cuenta en todos tus equipos.</p><input name="email" type="email" placeholder="Correo" required autocomplete="username"><input name="clave" type="password" placeholder="Contraseña (mínimo 6)" required minlength="6" autocomplete="current-password"><button class="btn verde ancho">Entrar</button><button class="btn ancho" name="nueva" value="1">Crear cuenta</button></form>`;
    return `<section class="ancha"><h2>Colores</h2><div class="paletas">${PALETAS.map(([id, n, color]) => `<button data-a="paleta" data-v="${id}" class="${id === paletaActual() ? 'activo' : ''}"><i style="background:${color}"></i>${n}</button>`).join('')}</div></section>
    <section class="ancha"><details class="grupo" data-k="corte" ${enCorte() ? '' : 'open'}><summary>Saldos al 31-12-2026</summary><p>Lo que tienes en cada cuenta y lo que debes en cada tarjeta antes de empezar.</p><form id="f-corte">${cuentas().filter(c => !c.oculta).map(c => `<label>Saldo ${esc(nomMedio(c))}${campoMonto('s_' + c.id, inicial(c.id), '$0')}</label>`).join('')}${medios('credito').map(t => `<label>Deuda ${esc(nomMedio(t))}${campoMonto('d_' + t.id, t.deuda, '$0')}</label>`).join('')}<p>Divisas que ya tienes ahorradas (deja vacío lo que no tengas). El cambio es opcional.</p>${DIVISAS.map(([k, n]) => { const v = (cfg().divisas || {})[k] || {}; return `<label>${n} (${k}): cuánto tienes<input name="v_${k}" inputmode="decimal" value="${v.cantidad ? conDecimales(v.cantidad) : ''}" placeholder="0" autocomplete="off"></label><label>Cambio al que compraste ${k}<input name="c_${k}" inputmode="decimal" value="${v.cambio ? conDecimales(v.cambio) : ''}" placeholder="Opcional" autocomplete="off"></label>`; }).join('')}<button class="btn verde ancho">Guardar corte</button></form><p>Ahorro anterior: <b>${fmt(ahorroAnterior())}</b></p></details></section>
    <section class="ancha"><details class="grupo" data-k="medios"><summary>Formas de pago</summary>
      <details><summary>Ver o borrar</summary>${medios().filter(x => x.clase !== 'efectivo').map(x => `<div class="item"><span><b>${esc(nomMedio(x))}</b></span><button class="ico" data-a="borrar-medio" data-v="${esc(x.id)}" aria-label="Borrar">🗑️</button></div>`).join('')}</details>
      <form id="f-medio"><select name="clase"><option value="debito">Débito</option><option value="credito">Tarjeta de crédito</option></select><input name="nombre" placeholder="Banco o tienda" required maxlength="24"><button class="btn ancho">Agregar</button></form></details></section>
    <section class="ancha"><details class="grupo" data-k="cats"><summary>Categorías</summary>${[['out', 'De gasto'], ['in', 'De entrada']].map(([t, n]) => `<details><summary>${n}</summary>${enArbol(cats(t)).map(c => `<div class="item ${c.padre ? 'hija' : ''}"><i>${esc(c.emoji)}</i><span><b>${esc(c.nombre)}</b></span><button class="ico" data-a="borrar-cat" data-v="${esc(c.id)}" aria-label="Borrar ${esc(c.nombre)}">🗑️</button></div>`).join('')}</details>`).join('')}
      ${todasCats().some(c => c.oculta && !c.especial) ? `<details><summary>Borradas</summary>${todasCats().filter(c => c.oculta && !c.especial).map(c => `<div class="item"><i>${esc(c.emoji)}</i><span><b>${esc(c.nombre)}</b></span><button class="btn mini" data-a="volver-cat" data-v="${esc(c.id)}">Recuperar</button></div>`).join('')}</details>` : ''}
      <h2>Nueva categoría</h2><form id="f-cat"><select name="tipo"><option value="out">De gasto</option><option value="in">De entrada</option></select><select name="padre">${opcionesPadre('out')}</select><input name="emoji" placeholder="Emoji (ej: 🐶)" maxlength="4"><input name="nombre" placeholder="Nombre" required maxlength="24"><button class="btn ancho">Agregar</button></form></details></section>
    <section class="ancha"><details class="grupo" data-k="resp"><summary>Respaldo y limpieza</summary><p>El Excel incluye tus movimientos. El respaldo completo guarda también presupuestos y fijos (no las fotos ni audios).</p><button class="btn" data-a="csv">Exportar a Excel (CSV)</button> <button class="btn" data-a="de-cero">Borrar datos de prueba</button> <button class="btn" data-a="respaldo">Respaldo completo</button><label class="btn">Restaurar<input type="file" id="f-rest" accept=".json" hidden></label></details></section>
    <section class="ancha"><details class="grupo" data-k="nube"><summary>Cuenta y sincronización</summary>${cuenta}</details></section>`;
  }
};

const selMes = () => `<div class="selmes"><button class="ico" data-a="mes" data-v="-1" aria-label="Mes anterior">◀</button><b>${nombreMes(mesVer, true)}</b><button class="ico" data-a="mes" data-v="1" aria-label="Mes siguiente">▶</button></div>`;
function resultados() {
  const q = filtro.q.toLowerCase();
  const l = movs().filter(x => (q || mesDe(x.fecha) === mesVer) && (!filtro.tipo || x.tipo === filtro.tipo || (filtro.tipo === 'pago' && x.tipo === 'tras')) && (!q || `${x.nota || ''} ${cat(x.cat).nombre} ${cat(raiz(x.cat)).nombre} ${x.monto}`.toLowerCase().includes(q)));
  const neto = suma(l, x => x.tipo === 'in' ? x.monto : x.tipo === 'out' ? -x.monto : 0);
  return l.length ? `<p class="total">${l.length} movimientos · ${neto < 0 ? '−' : '+'}${fmt(Math.abs(neto))}</p>${l.map(filaMov).join('')}` : '<p class="vacio">No hay movimientos.</p>';
}

const opcionesPadre = tipo => '<option value="">Categoría principal</option>' + principales(tipo).map(c => `<option value="${esc(c.id)}">Subcategoría de ${esc(c.nombre)}</option>`).join('');
const miniatura = f => f.mime === 'application/pdf' ? `<span class="thumb pdf" data-a="abrir" data-v="${esc(f.id)}">📄 PDF</span>` : `<img class="thumb" data-blob="${esc(f.id)}" alt="Documento">`;
const urls = new Map();
async function url(id) {
  if (!urls.has(id)) { const b = await Store.archivo(id); if (!b) return null; urls.set(id, URL.createObjectURL(b)); }
  return urls.get(id);
}
function cargarImagenes(raiz) {
  raiz.querySelectorAll('img[data-blob]').forEach(async i => { const u = await url(i.dataset.blob); if (u) i.src = u; });
}

const ESTADOS = { local: '📱 Solo este equipo', 'sin-sesion': '🔒 Iniciar sesión', pendiente: '⏳ Sincronizando', 'al-dia': '☁️ Al día', 'sin-internet': '📴 Sin internet', error: '⚠️ Sin sincronizar' };
function pintar() {
  $('#estado').textContent = ESTADOS[Store.estado];
  document.querySelectorAll('nav [data-a="ir"]').forEach(b => b.classList.toggle('activo', b.dataset.v === vista));
  // no borrar lo que se esta escribiendo cuando llega una sincronizacion
  if (document.activeElement?.closest('#vista form, #f-q')) return;
  const abiertos = [...document.querySelectorAll('#vista details[data-k]')].map(d => [d.dataset.k, d.open]);
  $('#vista').innerHTML = V[vista]();
  abiertos.forEach(([k, o]) => { const d = $(`#vista details[data-k="${k}"]`); if (d) d.open = o; });
  $('#vista').dataset.vista = vista;
  $('#estado').hidden = Store.estado === 'local';
  if ($('#f-tipo')) $('#f-tipo').value = filtro.tipo;
  cargarImagenes($('#vista'));
}
const ir = v => { vista = v; document.activeElement?.blur(); pintar(); scrollTo(0, 0); };

// ---------- avisos ----------
let tToast;
function toast(texto, acciones = []) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(texto)}</span>`;
  acciones.forEach(([n, fn]) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { t.classList.remove('ver'); fn(); }; t.append(b); });
  ($('#hoja').open ? $('#hoja') : document.body).append(t);
  t.classList.add('ver');
  clearTimeout(tToast); tToast = setTimeout(() => t.classList.remove('ver'), 10000);
}

// ---------- hoja (ventana) ----------
function abrirHoja(html) {
  const h = $('#hoja');
  document.body.append($('#toast')); // que no se borre al redibujar la ventana
  h.className = ''; // cada ventana parte sin el traje de la anterior
  h.innerHTML = `<button class="cerrar" data-a="cerrar" aria-label="Cerrar">✕</button>${html}`;
  if (!h.open) h.showModal();
  cargarImagenes(h);
}
function cerrarHoja() { detenerVoz(false); const h = $('#hoja'); document.body.append($('#toast')); h.close(); borrador = null; }

// ---------- registro rapido ----------
let borrador = null;
function nuevo(tipo, ini = {}) {
  borrador = { tipo, monto: 0, fecha: hoy(), nota: '', fotos: [], clase: tipo === 'out' ? 'variable' : null, medio: ultimoMedio(tipo), ...ini };
  borrador.grupo = borrador.cat ? cat(borrador.cat).padre : null;
  dibujarNuevo();
}
// se propone la ultima forma de pago usada: casi siempre no hay que tocar nada
function ultimoMedio(tipo) {
  const x = movs().filter(m => m.tipo === tipo && !m.recId && m.medio).sort((a, b) => (b.creado || 0) - (a.creado || 0))[0];
  const defecto = tipo === 'out' ? 'efectivo' : 'deb_estado';
  const id = x && !medio(x.medio).oculta ? x.medio : defecto;
  return tipo !== 'out' && medio(id).clase === 'credito' ? 'deb_estado' : id;
}
const CLASES_PAGO = [['efectivo', 'Efectivo', 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z'], ['debito', 'Débito', 'M4 10h16L12 4zM6 10v8M10 10v8M14 10v8M18 10v8M4 20h16'], ['credito', 'Crédito', 'M3 6h18v12H3zM3 10h18M7 15h4']];
// una pregunta por pantalla: 1) cuanto, 2) como, 3) en que
const puntos = n => `<div class="puntos" aria-label="Paso ${n} de 3">${[1, 2, 3].map(k => `<i class="${k <= n ? 'on' : ''}"></i>`).join('')}</div>`;
const textoSeguir = b => b.monto ? 'Continuar' : 'Escribe el monto';
function dibujarNuevo() {
  const b = borrador;
  if (b.paso === 3) return dibujarCategorias();
  if (b.paso === 2) return dibujarForma();
  abrirHoja(`<div class="zona"><div class="seg"><button data-a="tipo" data-v="out" class="${b.tipo === 'out' ? 'rojo' : ''}">Gasto</button><button data-a="tipo" data-v="in" class="${b.tipo === 'in' ? 'verde' : ''}">Entrada</button><button data-a="tipo" data-v="pago" class="${b.tipo === 'pago' ? 'azul' : ''}">Pagar / Mover</button></div>
    <div class="visor"><small>${b.tipo === 'in' ? '¿Cuánto entró?' : b.tipo === 'pago' ? '¿Cuánto vas a mover?' : '¿Cuánto gastaste?'}</small><input id="monto" inputmode="none" autocomplete="off" placeholder="$0" value="${b.monto ? fmt(b.monto) : ''}" aria-label="Monto"></div>
    <div class="teclado">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', '⌫'].map(k => `<button data-a="tecla" data-v="${k}" aria-label="${k === '⌫' ? 'Borrar' : k}">${k === '⌫' ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11v14H9l-6-7zM12 9.500l5 5M17 9.500l-5 5"/></svg>' : k}</button>`).join('')}</div>
    <button class="continuar ${b.monto ? 'lista' : ''}" data-a="continuar">${textoSeguir(b)}</button></div>`);
  $('#hoja').className = `anotar ${b.tipo}`;
}
function dibujarForma() {
  const b = borrador, edit = !!b.editando;
  const extra = $('#hoja .mas-datos')?.open || edit || b.nota || b.fotos.length || b.fecha !== hoy();
  const l = movs(), lista = medios().filter(x => b.tipo === 'out' || x.clase !== 'credito');
  const sub = { out: ['En mano', 'Sale de tu cuenta', 'Lo pagas después'], in: ['Lo recibiste en mano', 'Llegó a tu cuenta'], pago: ['Plata en mano', 'Desde tu cuenta'] }[b.tipo];
  abrirHoja(`<button class="volver" data-a="paso-atras">‹ Volver</button>${puntos(2)}
    <div class="resumen-gasto"><b>${fmt(b.monto)}</b></div>
    <h3 class="pregunta">${b.tipo === 'in' ? '¿Dónde entró?' : b.tipo === 'pago' ? '¿De dónde sale?' : '¿Cómo pagaste?'}</h3>
    <div class="formas">${CLASES_PAGO.filter(([k]) => lista.some(x => x.clase === k)).map(([k, n, d], i) => {
      const abierta = b.clasePago === k && k !== 'efectivo';
      return `<div class="forma ${abierta ? 'abierta' : ''}"><button type="button" data-a="clase-pago" data-v="${k}"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></i><span><b>${n}</b><small>${sub[i]}</small></span><em>›</em></button>${abierta ? `<div class="bancos">${lista.filter(x => x.clase === k).map(x => `<button type="button" data-a="medio" data-v="${esc(x.id)}"><span>${esc(x.nombre)}</span><small>${k === 'debito' ? fmt(saldoCta(l, x.id)) : `debes ${fmt(delMesTarjeta(l, x.id))}`}</small></button>`).join('')}</div>` : ''}</div>`;
    }).join('')}</div>
    <details class="mas-datos" ${extra ? 'open' : ''}><summary>Detalle, fecha o foto</summary><div class="extras"><input id="nota" placeholder="Detalle (opcional)" value="${esc(b.nota)}" maxlength="80"><input id="fecha" type="date" value="${b.fecha}"></div>
    <div class="extras"><button class="btn" data-a="foto" data-v="cam">📷 Foto${b.fotos.length ? ` (${b.fotos.length})` : ''}</button><button class="btn" data-a="foto" data-v="arch">📎 Archivo</button>${edit ? '' : '<button class="btn" data-a="voz-aqui">🎙️ Después</button>'}</div></details>`);
  $('#hoja').className = `elegir forma-pago ${b.tipo}`;
}
// confirmacion al guardar: que se sienta cerrado y muestre el efecto
function celebrar(x, catId) {
  const R = resumen(), c = x.divisa ? `Compraste ${conDecimales(x.cantidad)} ${x.divisa}` : x.tipo === 'pago' || x.tipo === 'tras' ? medio(catId).nombre : cat(catId).nombre;
  const nota = x.divisa ? `Al cambio $${conDecimales(x.cambio)}` : x.tipo === 'in' ? 'Ya está sumado a tu plata' : x.tipo === 'out' && R.porDia > 0 ? `Hoy aún puedes gastar ${fmt(R.porDia)}` : 'Tus cuentas quedaron al día';
  const m = medio(x.medio);
  document.querySelector('.exito')?.remove();
  const d = document.createElement('div');
  d.className = `exito ${x.tipo}`;
  d.innerHTML = `<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l8 8 15-17"/></svg><b>${fmt(x.monto)}</b><span>${esc(c)}</span><span class="con">${x.tipo === 'in' ? 'Entró a' : x.tipo === 'out' ? 'Pagado con' : 'Salió de'} ${esc(m.clase === 'efectivo' ? m.nombre : (m.clase === 'debito' ? 'Débito ' : 'Crédito ') + m.nombre)}${x.cuotas > 1 ? ` en ${x.cuotas} cuotas` : ''}</span><small>${esc(nota)}</small><button type="button">Cerrar</button>`;
  d.onclick = () => d.remove();
  document.body.append(d);
  setTimeout(() => d.remove(), 10000);
}
function cuotasChips(b) {
  return `<div class="cuotas"><span>Cuotas</span>${[...new Set([1, 2, 3, 4, 5, 6, 10, 12, 18, 24, b.cuotas || 1])].sort((x, y) => x - y).map(n => `<button type="button" class="${n === (b.cuotas || 1) ? 'activo' : ''}" data-a="cuotas" data-v="${n}">${n}</button>`).join('')}</div>`;
}
function dibujarCategorias() {
  const b = borrador, m = medio(b.medio);
  abrirHoja(`<button class="volver" data-a="paso-atras">‹ Volver</button>
    ${puntos(3)}<div class="resumen-gasto"><b>${fmt(b.monto)}</b><small>${b.tipo === 'in' ? 'Entra a ' : b.tipo === 'pago' ? 'Sale de ' : ''}${esc(m.clase === 'efectivo' ? m.nombre : `${m.clase === 'debito' ? 'Débito' : 'Crédito'} ${m.nombre}`)}</small></div>
    ${m.clase === 'credito' ? cuotasChips(b) : ''}
    <p class="guia titulo">${b.grupo ? esc(cat(b.grupo).nombre) : b.tipo === 'in' ? '¿Qué entró?' : b.tipo === 'pago' ? '¿Qué pagaste o adónde fue?' : '¿En qué?'} <small>${b.editando ? 'toca para guardar los cambios' : 'al tocar se guarda'}</small></p>
    <div class="cats grandes">${grilla(b)}</div>`);
  $('#hoja').className = `elegir ${b.tipo}`;
}
// no se pasa a las categorias sin monto
function irCategorias() {
  if (borrador.monto) borrador.paso = 3; else toast('Escribe primero el monto');
}
function grilla(b) {
  const boton = (c, accion, texto = c.nombre, marcado = c.id === b.cat) => `<button data-a="${accion}" data-v="${esc(c.id)}" class="${marcado ? 'activo' : ''} ${accion === 'grupo' ? 'con-sub' : ''}"><i>${esc(c.emoji)}</i>${esc(texto)}</button>`;
  if (b.tipo === 'pago') { const l = movs(); return medios('credito').map(t => boton({ id: t.id, emoji: '💳', nombre: t.nombre }, 'guardar', `${t.nombre}\n${fmt(delMesTarjeta(l, t.id))}`)).join('') + medios().filter(c => c.clase !== 'credito' && c.id !== b.medio).map(c => boton({ id: c.id, emoji: '🔁', nombre: c.nombre }, 'guardar', `A ${c.nombre}`)).join(''); }
  if (b.grupo && hijas(b.grupo).length) {
    const p = cat(b.grupo);
    return (b.paso === 2 ? '' : `<button data-a="grupo" data-v=""><i>↩️</i>Volver</button>`) + hijas(p.id).map(c => boton(c, 'guardar')).join('') + boton(p, 'guardar', p.nombre + ' general');
  }
  const divisas = b.tipo === 'out' && !b.editando && medio(b.medio).clase !== 'credito' ? boton(cat('divisas'), 'divisa') : '';
  return principales(b.tipo).map(c => hijas(c.id).length ? boton(c, 'grupo', c.nombre, !!b.cat && raiz(b.cat) === c.id) : boton(c, 'guardar')).join('') + divisas;
}
// ---------- compra de divisas: salen pesos de una cuenta y entra otra moneda ----------
const DIVISAS = [['USD', 'Dólar'], ['EUR', 'Euro'], ['ARS', 'Peso argentino'], ['PEN', 'Sol peruano'], ['BRL', 'Real']];
const decimal = t => { t = String(t || '').trim(); if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); return parseFloat(t) || 0; };
const conDecimales = n => n.toLocaleString('es-CL', { maximumFractionDigits: 2 });
function misDivisas(l) {
  const o = {}, sumar = (k, cantidad, cambio, pesos) => { const d = o[k] ||= { cantidad: 0, pesos: 0, conCambio: 0, comprado: 0 }; d.cantidad += cantidad; if (cambio) { d.pesos += cantidad * cambio; d.conCambio += cantidad; } d.comprado += pesos; };
  Object.entries(cfg().divisas || {}).forEach(([k, v]) => v.cantidad && sumar(k, v.cantidad, v.cambio, 0));
  vigentes(l).filter(x => x.divisa).forEach(x => sumar(x.divisa, x.cantidad, x.cambio, x.monto));
  Store.lista('deuda').forEach(p => vigentes(p.movs).filter(m => m.mias).forEach(m => sumar(p.divisa, -m.mias, 0, 0)));
  return Object.entries(o);
}
// ---------- deudas en divisas con personas o instituciones ----------
// monto positivo: entrego dinero por mi (debo mas); negativo: le pague
const saldoDeuda = p => Math.round(p.movs.reduce((s, m) => s + m.monto, 0) * 100) / 100;
function formDeuda(id) {
  const p = Store.uno(id);
  abrirHoja(`<h2>${p ? esc(p.nombre) : 'Nueva deuda en divisas'}</h2>
    ${p ? `<p>Le debes <b>${conDecimales(saldoDeuda(p))} ${p.divisa}</b></p>` : ''}
    <form id="f-deuda" data-id="${p ? esc(id) : ''}">
      ${p ? '<label>¿Qué pasó?<select name="que"><option value="debo">Entregó plata por mí (debo más)</option><option value="pago">Le pagué (debo menos)</option></select></label>'
        : `<input name="nombre" placeholder="Persona o institución" required maxlength="40"><label>Moneda<select name="divisa">${DIVISAS.map(([k, n]) => `<option value="${k}">${n} (${k})</option>`).join('')}</select></label>`}
      <label>${p ? 'Cuánto' : 'Cuánto le debes hoy'}<input name="monto" inputmode="decimal" placeholder="0" autocomplete="off" required></label>
      ${p ? '<label>Si es un pago, ¿de dónde salió?<select name="origen"><option value="mias">De mis divisas guardadas</option><option value="otro">De otra parte (no descontar)</option></select></label>' : ''}
      <label>Detalle<input name="nota" placeholder="Opcional" maxlength="80"></label>
      <label>Fecha<input name="fecha" type="date" value="${hoy()}"></label>
      <button class="btn verde ancho">Guardar</button></form>
    ${p ? `<table class="historial">${[...p.movs].map((m, i) => [m, i]).reverse().map(([m, i]) => `<tr><td>${dia(m.fecha)}${m.nota ? '<br><small>' + esc(m.nota) + '</small>' : ''}</td><td>${m.monto > 0 ? 'Debo ' : 'Pagué '}${conDecimales(Math.abs(m.monto))}</td><td><button type="button" class="ico suave" data-a="quitar-mov-deuda" data-v="${esc(id)}|${i}" aria-label="Quitar">✕</button></td></tr>`).join('')}</table>
    <button type="button" class="btn ancho" data-a="borrar" data-v="${esc(id)}">Eliminar esta deuda</button>` : ''}`);
}
async function guardarDeuda(d, f) {
  const monto = Math.round(decimal(d.monto) * 100) / 100, previo = Store.uno(f.dataset.id);
  if (!(monto > 0)) return toast('Escribe cuánto');
  const pago = d.que === 'pago';
  const mov = { fecha: d.fecha || hoy(), monto: pago ? -monto : monto, nota: d.nota.trim(), mias: pago && d.origen === 'mias' ? monto : 0 };
  if (mov.mias) {
    const tengo = misDivisas(movs()).find(([k]) => k === previo.divisa)?.[1].cantidad || 0;
    if (monto > tengo) return toast(`Solo tienes ${conDecimales(tengo)} ${previo.divisa} guardados. Anota primero la compra o elige "De otra parte"`);
  }
  await Store.guardar('deuda', previo ? { ...previo, id: f.dataset.id, movs: [...previo.movs, mov] } : { nombre: d.nombre.trim(), divisa: d.divisa, movs: [mov] });
  cerrarHoja();
  toast(previo ? (pago ? 'Pago anotado' : 'Deuda anotada') : 'Deuda creada');
}
function formDivisa() {
  const b = borrador;
  abrirHoja(`<button class="volver" data-a="divisa-volver">‹ Volver</button>
    <h2>Compra de divisas</h2><p>Pagas <b>${fmt(b.monto)}</b> desde ${esc(nomMedio(medio(b.medio)))}</p>
    <form id="f-divisa">
      <label>Moneda<select name="divisa">${DIVISAS.map(([k, n]) => `<option value="${k}">${n} (${k})</option>`).join('')}</select></label>
      <label>Cambio al que compraste (pesos por 1)<input name="cambio" inputmode="decimal" placeholder="Ej: 950" autocomplete="off"></label>
      <label>Cuánto recibiste<input name="cantidad" inputmode="decimal" placeholder="Se calcula solo" autocomplete="off"></label>
      ${ahorroAnterior() > 0 ? '<label>¿Con qué plata?<select name="origen"><option value="mes">La del mes</option><option value="ahorro">Mi ahorro anterior</option></select></label>' : ''}
      <button class="btn verde ancho">Guardar compra</button></form>`);
  $('#hoja').className = 'elegir out';
}
async function guardarDivisa(d) {
  const b = borrador, cantidad = Math.round(decimal(d.cantidad) * 100) / 100;
  if (!cantidad) return toast('Escribe el cambio o cuánto recibiste');
  const cambio = Math.round(b.monto / cantidad * 100) / 100;
  const detalle = `${conDecimales(cantidad)} ${d.divisa} a $${conDecimales(cambio)}`;
  cerrarHoja();
  const x = await Store.guardar('mov', { tipo: 'tras', clase: 'tras', cat: 'divisas', divisa: d.divisa, cantidad, cambio, deAhorro: d.origen === 'ahorro', monto: b.monto, medio: b.medio, fecha: b.fecha, nota: b.nota ? `${detalle} · ${b.nota}` : detalle, fotos: b.fotos || [], creado: Date.now() });
  if (b.pendId) await Store.borrar(b.pendId);
  celebrar(x, 'divisas');
}
function leerCampos() {
  if (!borrador) return;
  if ($('#monto')) borrador.monto = num($('#monto').value);
  if ($('#nota')) { borrador.nota = $('#nota').value.trim(); borrador.fecha = $('#fecha').value || hoy(); }
}
async function registrar(catId) {
  leerCampos();
  if (!borrador.monto) return toast('Falta el monto');
  const b = borrador, { editando, pendId, grupo, paso, clasePago, ...d } = b;
  if (d.tipo === 'pago' || d.tipo === 'tras') {
    d.tipo = medio(catId).clase === 'credito' ? 'pago' : 'tras';
    if (catId === d.medio) return toast('Elige dos cuentas distintas');
  }
  const clase = d.tipo === 'in' ? (b.recId ? 'fija' : claseDe(catId)) : d.tipo === 'out' ? (b.clase || 'variable') : d.tipo;
  if (!(d.tipo === 'out' && medio(d.medio).clase === 'credito' && d.cuotas > 1)) delete d.cuotas;
  cerrarHoja();
  const x = await Store.guardar('mov', { ...d, cat: catId, clase, creado: b.creado || Date.now() });
  if (pendId) await Store.borrar(pendId);
  if (!editando) celebrar(x, catId);
  anotado(x, editando ? 'Cambios guardados' : `${{ in: 'Entrada', out: 'Gasto', pago: 'Pago', tras: 'Traspaso' }[x.tipo]} de ${fmt(x.monto)}${x.tipo === 'pago' || x.tipo === 'tras' ? ' a ' + medio(catId).nombre : ' en ' + cat(catId).nombre}`, !editando);
}
// el boton "Continuar" se enciende cuando ya hay monto
function marcarSeguir(n) {
  const c = $('#hoja .continuar');
  if (c) { c.classList.toggle('lista', !!n); c.textContent = textoSeguir({ monto: n }); }
}
document.addEventListener('input', e => { if (e.target.id === 'monto') marcarSeguir(num(e.target.value)); });
function anotado(x, texto, deshacer = true) {
  const acc = [];
  if (!x.fotos?.length) acc.push(['📷', () => pedirArchivo('cam', async f => Store.guardar('mov', { ...Store.uno(x.id), fotos: [f] }))]);
  if (deshacer) acc.push(['Deshacer', () => Store.borrar(x.id)]);
  toast(texto, acc);
}

// ---------- fotos ----------
let alElegir = null;
function pedirArchivo(tipo, fn) { alElegir = fn; $('#f-' + tipo).click(); }
async function reducir(file) {
  if (!file.type.startsWith('image/')) return file;
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', .8));
}
for (const id of ['#f-cam', '#f-arch']) $(id).addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file || !alElegir) return;
  if (file.size > 10e6 && !file.type.startsWith('image/')) return toast('El archivo pasa de 10 MB');
  try { await alElegir(await Store.guardarArchivo(await reducir(file))); toast('Archivo guardado'); }
  catch { toast('No se pudo leer ese archivo'); }
});

// ---------- notas de voz ----------
let grabando = null;
async function grabar(datos) {
  if (grabando) return;
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch { return formPend(datos, 'No hay acceso al micrófono. Escribe el recordatorio:'); }
  const rec = new MediaRecorder(stream), trozos = [];
  grabando = { rec, guardar: true };
  rec.ondataavailable = e => trozos.push(e.data);
  rec.onstop = async () => {
    stream.getTracks().forEach(t => t.stop());
    const { guardar } = grabando; grabando = null;
    if (!guardar) return;
    const audio = await Store.guardarArchivo(new Blob(trozos, { type: rec.mimeType }));
    await Store.guardar('pend', { ...datos, audio, fecha: hoy(), creado: Date.now() });
    cerrarHoja(); toast('Nota de voz guardada. Te la recordamos en Inicio.');
  };
  rec.start();
  abrirHoja(`<div class="grabando"><div class="pulso">🎙️</div><p>Grabando… di qué falta por hacer</p><button class="btn verde ancho" data-a="parar">Guardar nota</button></div>`);
}
function detenerVoz(guardar) { if (grabando?.rec.state === 'recording') { grabando.guardar = guardar; grabando.rec.stop(); } }
function formPend(datos, aviso) {
  abrirHoja(`<h2>Recordatorio</h2><p>${esc(aviso)}</p><form id="f-pend"><input name="texto" required maxlength="120" value="${esc(datos.texto || '')}"><button class="btn verde ancho">Guardar</button><button type="button" class="btn ancho" data-a="grabar-tel">🎙️ Grabar con el teléfono</button></form>`);
  $('#hoja').datos = datos;
}
// por wifi (http) el navegador no deja grabar: se usa la grabadora del telefono
$('#f-audio').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  if (file.size > 10e6) return toast('El audio pasa de 10 MB');
  const datos = $('#hoja').datos, texto = $('#f-pend input')?.value || datos.texto || '';
  await Store.guardar('pend', { ...datos, texto, audio: await Store.guardarArchivo(file), fecha: hoy(), creado: Date.now() });
  cerrarHoja(); toast('Nota de voz guardada. Te la recordamos en Inicio.');
});

// ---------- formularios de plan y documentos ----------
const opciones = (tipo, sel) => enArbol(todasCats().filter(c => (!tipo || c.tipo === tipo) && (!c.oculta || c.id === sel))).map(c => `<option value="${esc(c.id)}" ${c.id === sel ? 'selected' : ''}>${c.padre ? '— ' : ''}${esc(c.emoji)} ${esc(c.nombre)}</option>`).join('');
const campoMonto = (name, v, ph) => `<input name="${name}" inputmode="numeric" data-monto value="${v ? fmt(v) : ''}" placeholder="${ph}">`;

function formRec(id) {
  const r = Store.uno(id) || { tipo: 'out', freq: 'mensual', inicio: hoy() };
  abrirHoja(`<h2>${r.id ? 'Editar fijo' : 'Nuevo fijo'}</h2><form id="f-rec" data-id="${esc(r.id || '')}">
    <select name="tipo"><option value="out">Pago (sale)</option><option value="in" ${r.tipo === 'in' ? 'selected' : ''}>Entrada (llega)</option></select>
    <input name="nombre" placeholder="Nombre (Arriendo, Luz, Sueldo…)" value="${esc(r.nombre)}" required maxlength="40">
    ${campoMonto('monto', r.monto, 'Monto')}
    <select name="cat">${opciones(r.tipo, r.cat)}</select>
    <label>Cuenta o forma de pago<select name="medio">${medios().map(x => `<option value="${esc(x.id)}" ${x.id === (r.medio || 'deb_estado') ? 'selected' : ''}>${esc(nomMedio(x))}</option>`).join('')}</select></label>
    <select name="freq">${Object.entries(FREQ).map(([k, v]) => `<option value="${k}" ${k === r.freq ? 'selected' : ''}>${v}</option>`).join('')}</select>
    <label>Primer vencimiento<input name="inicio" type="date" value="${r.inicio}" required></label>
    <input name="cuotas" type="number" min="0" max="600" placeholder="N.º de cuotas (vacío = sin fin)" value="${r.cuotas || ''}">
    <button class="btn verde ancho">Guardar</button>${r.id ? `<button type="button" class="btn ancho" data-a="borrar" data-v="${esc(r.id)}">Eliminar</button>` : ''}</form>`);
}
function formPpto(catId) {
  const v = presupuestos(mesVer)[catId];
  abrirHoja(`<h2>${esc(nomCat(catId))}</h2><p>Tope mensual desde ${nombreMes(mesVer, true)}. Se repite cada mes hasta que lo cambies.</p><form id="f-ppto" data-id="${esc(catId)}">${campoMonto('monto', v, '$0 = sin tope')}<button class="btn verde ancho">Guardar</button></form>`);
  $('#f-ppto input').focus();
}
function formMeta(id) {
  const x = Store.uno(id) || {};
  abrirHoja(`<h2>${x.id ? esc(x.nombre) : 'Nueva meta'}</h2><form id="f-meta" data-id="${esc(x.id || '')}">
    <input name="nombre" placeholder="Nombre (Vacaciones, Emergencias…)" value="${esc(x.nombre)}" required maxlength="40">
    <label>Objetivo${campoMonto('objetivo', x.objetivo, '$0')}</label>
    <label>${x.id ? `Llevas ${fmt(x.ahorrado)}. Sumar ahora` : 'Ya tengo apartado'}${campoMonto('suma', 0, '$0')}</label>
    ${ahorroAnterior() > 0 ? '<label>¿Con qué plata?<select name="origen"><option value="mes">La del mes</option><option value="ahorro">Mi ahorro anterior</option></select></label>' : ''}
    <button class="btn verde ancho">Guardar</button>${x.id ? `<button type="button" class="btn ancho" data-a="retirar" data-v="${esc(x.id)}">Retirar todo</button><button type="button" class="btn ancho" data-a="borrar" data-v="${esc(x.id)}">Eliminar</button>` : ''}</form>`);
}
let docFotos = [];
function formDoc(id) {
  const d = Store.uno(id) || { fecha: hoy(), cat: 'otros' };
  docFotos = d.fotos || [];
  abrirHoja(`<h2>Documento</h2><form id="f-doc" data-id="${esc(d.id || '')}">
    <input name="titulo" placeholder="Título (Contrato, garantía…)" value="${esc(d.titulo)}" required maxlength="60">
    <select name="cat">${opciones(null, d.cat)}</select><input name="fecha" type="date" value="${d.fecha}">
    <div class="galeria" id="doc-fotos">${docFotos.map(miniatura).join('')}</div>
    <div class="extras"><button type="button" class="btn" data-a="doc-foto" data-v="cam">📷 Foto</button><button type="button" class="btn" data-a="doc-foto" data-v="arch">📎 Archivo</button></div>
    <button class="btn verde ancho">Guardar</button>${d.id ? `<button type="button" class="btn ancho" data-a="borrar" data-v="${esc(d.id)}">Eliminar</button>` : ''}</form>`);
}
function verMov(id) {
  const x = Store.uno(id); if (!x) return;
  abrirHoja(`<h2>${esc(nomCat(x.cat))}</h2><div class="grande">${x.tipo === 'in' ? '+' : x.tipo === 'pago' || x.tipo === 'tras' ? '↔ ' : '−'}${fmt(x.monto)}</div><p>${dia(x.fecha)} · ${esc(x.clase)}${x.tipo !== 'in' ? ' · ' + esc(nomMedio(medio(x.medio))) : ''}${x.cuotas > 1 ? ` · ${x.cuotas} cuotas` : ''}${x.nota ? ' · ' + esc(x.nota) : ''}</p>
    <div class="galeria">${(x.fotos || []).map(miniatura).join('')}</div>
    ${x.audio ? `<button class="btn ancho" data-a="oir" data-v="${esc(x.audio.id)}">▶️ Escuchar nota</button>` : ''}
    ${x.divisa ? '' : `<button class="btn verde ancho" data-a="editar" data-v="${esc(id)}">Editar</button>`}<button class="btn ancho" data-a="borrar" data-v="${esc(id)}">Eliminar</button>`);
}

// ---------- acciones ----------
const ocurrencia = id => porPagar().find(o => o.id === id);
const A = {
  ir: v => ir(v),
  nuevo: v => nuevo(v),
  cuenta: () => {
    if (oculto()) return toast('Montos ocultos: toca el ojo para verlos');
    const R = resumen(), base = R.libre + R.gastadoHoy, tope = Math.round(base / R.quedan);
    const fila = (n, v, cls = '') => `<tr class="${cls}"><td>${n}</td><td>${v}</td></tr>`;
    const detalleFila = (n, v) => fila(esc(n), fmt(v), 'det');
    abrirHoja(`<h2>De dónde sale la cifra</h2><table>
      ${fila('Saldo en cuentas', fmt(R.saldo))}
      ${R.protegido ? fila('− Ahorro anterior, que no se toca', fmt(R.protegido)) : ''}
      ${fila('− Pagos fijos por pagar', fmt(R.comprometido))}
      ${R.pend.filter(o => o.r.tipo === 'out').map(o => detalleFila(`${o.r.nombre} · ${dia(o.periodo)}`, o.r.monto)).join('')}
      ${fila('− Tarjetas este mes', fmt(R.deudaTotal))}
      ${medios('credito').map(t => [t.nombre, delMesTarjeta(R.l, t.id)]).filter(x => x[1]).map(x => detalleFila(...x)).join('')}
      ${fila('− Apartado en metas', fmt(R.apartado))}
      ${R.gastadoHoy ? fila('+ Gastado hoy (se descuenta abajo)', fmt(R.gastadoHoy)) : ''}
      ${fila('= Libre hasta fin de mes', fmt(base), 'total-fila')}
      ${fila('÷ Días que quedan, contando hoy', R.quedan)}
      ${fila('= Tope para hoy', fmt(tope))}
      ${fila('− Ya gastado hoy', fmt(R.gastadoHoy))}
      ${fila('= Hoy puedes gastar', fmt(R.porDia), 'total-fila')}
    </table>${tope - R.gastadoHoy < 0 ? '<p class="mal">No te alcanza: la cifra se muestra en $0.</p>' : ''}
    <p class="guia">No cuenta sueldos sin cobrar ni pagos del próximo mes.</p>`);
  },
  cerrar:() => cerrarHoja(),
  tipo: v => { leerCampos(); borrador.tipo = v; borrador.cat = null; borrador.grupo = null; borrador.clase = v === 'out' ? 'variable' : null; borrador.clasePago = null; borrador.paso = 1; borrador.medio = ultimoMedio(v); dibujarNuevo(); },
  medio: v => { leerCampos(); borrador.medio = v; irCategorias(); dibujarNuevo(); },
  'paso-atras': () => { leerCampos(); if (borrador.grupo) borrador.grupo = null; else borrador.paso -= 1; dibujarNuevo(); },
  continuar: () => { leerCampos(); if (!borrador.monto) return toast('Escribe primero el monto'); borrador.paso = 2; dibujarNuevo(); },
  'clase-pago': v => {
    leerCampos();
    const usado = movs().filter(x => x.medio && medio(x.medio).clase === v && !medio(x.medio).oculta).sort((a, b) => (b.creado || 0) - (a.creado || 0))[0];
    borrador.medio = usado ? usado.medio : medios(v)[0].id;
    borrador.clasePago = v;
    if (v === 'efectivo') irCategorias();
    dibujarNuevo();
  },
  cuotas: v => { leerCampos(); borrador.cuotas = +v; dibujarNuevo(); },
  tecla: k => { const i = $('#monto'), s = String(num(i.value) || ''); const n = num(k === '⌫' ? s.slice(0, -1) : (s + k).slice(0, 11)); i.value = n ? fmt(n) : ''; i.animate([{ transform: 'scale(1.07)' }, { transform: 'scale(1)' }], 140); navigator.vibrate?.(8); marcarSeguir(n); },
  guardar: v => registrar(v),
  grupo: v => { leerCampos(); borrador.grupo = v; dibujarNuevo(); },
  foto: v => { leerCampos(); pedirArchivo(v, async f => { borrador.fotos = [...borrador.fotos, f]; dibujarNuevo(); }); },
  'voz-aqui': () => { leerCampos(); const b = borrador; grabar({ tipo: b.tipo, monto: b.monto, texto: b.nota }); },
  voz: () => grabar({ tipo: 'out' }),
  'voz-fijo': id => { const o = ocurrencia(id); if (o) grabar({ tipo: o.r.tipo, monto: o.r.monto, texto: 'No pude: ' + o.r.nombre, cat: o.r.cat, recId: o.r.id, periodo: o.periodo }); },
  parar: () => detenerVoz(true),
  'grabar-tel': () => $('#f-audio').click(),
  oir: async id => { const u = await url(id); if (u) new Audio(u).play(); else toast('El audio no está disponible (sin audio o sin internet)'); },
  abrir: async id => { const u = await url(id); if (u) window.open(u); },
  resolver: id => {
    const p = Store.uno(id); if (!p) return;
    const fijo = p.recId ? { id: `${p.recId}_${p.periodo}`, recId: p.recId, periodo: p.periodo, clase: 'fija' } : {};
    nuevo(p.tipo || 'out', { ...fijo, monto: p.monto || 0, nota: (p.texto || '').replace(/^No pude: /, ''), cat: p.cat, audio: p.audio, pendId: id });
  },
  'quitar-pend': async id => { const p = Store.uno(id); await Store.borrar(id); toast('Recordatorio descartado', [['Deshacer', () => Store.guardar('pend', p)]]); },
  pagar: async id => {
    const o = ocurrencia(id); if (!o) return;
    const x = await Store.guardar('mov', { id, tipo: o.r.tipo, monto: o.r.monto, cat: o.r.cat, clase: 'fija', medio: o.r.medio || (o.r.tipo === 'in' ? ultimoMedio('in') : 'efectivo'), nota: o.r.nombre, fecha: hoy(), recId: o.r.id, periodo: o.periodo, creado: Date.now(), fotos: [] });
    for (const p of Store.lista('pend').filter(p => p.recId === o.r.id && p.periodo === o.periodo)) await Store.borrar(p.id);
    anotado(x, `${o.r.nombre}: ${fmt(x.monto)} ${o.r.tipo === 'in' ? 'recibido' : 'pagado'}`);
  },
  cobrar: async v => {
    const [recId, n] = v.split('|');
    const os = porPagar(hoy()).filter(o => o.r.id === recId).slice(0, +n), ids = [];
    for (const o of os) {
      await Store.guardar('mov', { id: o.id, tipo: 'in', monto: o.r.monto, cat: o.r.cat, clase: 'fija', medio: o.r.medio || ultimoMedio('in'), nota: o.r.nombre, fecha: hoy(), recId, periodo: o.periodo, creado: Date.now(), fotos: [] });
      ids.push(o.id);
    }
    toast(`Cobrado ${fmt(os.length * (os[0]?.r.monto || 0))}`, [['Deshacer', async () => { for (const id of ids) await Store.borrar(id); }]]);
  },
  'pagar-tarjeta': id => nuevo('pago', { monto: delMesTarjeta(movs(), id) || Math.max(0, deuda(movs(), id)), cat: id }),
  'borrar-medio': async id => {
    const m = medio(id);
    if (m.clase === 'credito' ? deuda(movs(), id) !== 0 : saldoCta(movs(), id) !== 0) return toast('Todavía tiene saldo o deuda');
    await Store.guardar('medio', { ...m, oculta: true });
    toast(`${m.nombre} borrada`, [['Deshacer', () => Store.guardar('medio', { ...m, oculta: false })]]);
  },
  'de-cero': async () => {
    if (!confirm('Se borran movimientos, fijos, metas, presupuestos, recordatorios, documentos y saldos de este equipo. Quedan tus categorías y formas de pago. ¿Borrar?')) return;
    for (const r of Store.todos.filter(r => !r.del && ['mov', 'rec', 'meta', 'ppto', 'pend', 'doc', 'cfg', 'deuda'].includes(r.col))) await Store.borrar(r.id);
    for (const m of Store.lista('medio')) await Store.guardar('medio', { ...m, saldo: 0, deuda: 0 });
    toast('Listo, empiezas de cero');
  },
  paleta: id => { ponerPaleta(id); pintar(); },
  ojo: () => { localStorage.setItem('oculto', oculto() ? '0' : '1'); aplicarOculto(); pintar(); },
  divisa: () => { leerCampos(); formDivisa(); },
  'divisa-volver': () => dibujarCategorias(),
  deuda: id => formDeuda(id),
  'quitar-mov-deuda': async v => { const [id, i] = v.split('|'), p = Store.uno(id); await Store.guardar('deuda', { ...p, id, movs: p.movs.filter((_, n) => n !== +i) }); formDeuda(id); },
  'ver-mas': () => $('.portada')?.nextElementSibling?.scrollIntoView({ behavior: 'smooth' }),
  repetir: async id => {
    const o = Store.uno(id); if (!o) return;
    const x = await Store.guardar('mov', { tipo: 'out', monto: o.monto, cat: o.cat, clase: o.clase, medio: o.medio || 'efectivo', cuotas: o.cuotas, nota: o.nota, fecha: hoy(), creado: Date.now(), fotos: [] });
    anotado(x, `Anotado ${fmt(x.monto)} en ${cat(x.cat).nombre}`);
  },
  ver: id => verMov(id),
  editar: id => { const x = Store.uno(id); nuevo(x.tipo === 'tras' ? 'pago' : x.tipo, { ...x, nota: x.nota || '', fotos: x.fotos || [], editando: true }); },
  borrar: async id => {
    const x = Store.uno(id), col = Store.todos.find(r => r.id === id)?.col; if (!x) return;
    // borrar un pago de un fijo lo deja otra vez como pendiente
    cerrarHoja(); await Store.borrar(id);
    toast('Eliminado', [['Deshacer', () => Store.guardar(col, x)]]);
  },
  'borrar-cat': async id => {
    const c = cat(id);
    if (!c.padre && principales(c.tipo).length < 2) return toast('Debe quedar al menos una categoría');
    await Store.guardar('cat', { ...c, oculta: true });
    toast(`Categoría ${c.nombre} borrada`, [['Deshacer', () => A['volver-cat'](id)]]);
  },
  'volver-cat': async id => { await Store.guardar('cat', { ...cat(id), oculta: false }); },
  rec: id => formRec(id),
  ppto: id => formPpto(id),
  meta: id => formMeta(id),
  retirar: async id => { await Store.guardar('meta', { ...Store.uno(id), ahorrado: 0, deAhorro: 0 }); cerrarHoja(); toast('La plata volvió a tu disponible'); },
  doc: id => formDoc(id),
  'doc-foto': v => pedirArchivo(v, async f => { docFotos = [...docFotos, f]; $('#doc-fotos').insertAdjacentHTML('beforeend', miniatura(f)); cargarImagenes($('#doc-fotos')); }),
  mes: v => { mesVer = sumaMes(mesVer, +v); pintar(); },
  sync: async () => { await Store.sync(); toast(ESTADOS[Store.estado]); },
  salir: async () => { if (!await Store.salir()) toast('Hay cambios sin subir. Conéctate a internet antes de cerrar sesión.'); },
  csv: () => {
    const celda = v => { const s = String(v ?? ''); return `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
    const filas = [['Fecha', 'Tipo', 'Clase', 'Categoría', 'Subcategoría', 'Forma de pago', 'Cuotas', 'Detalle', 'Monto'], ...movs().map(x => [x.fecha, x.tipo === 'in' ? 'Entrada' : x.tipo === 'pago' ? 'Pago tarjeta' : x.tipo === 'tras' ? 'Traspaso' : 'Salida', x.clase, cat(raiz(x.cat)).nombre, cat(x.cat).padre ? cat(x.cat).nombre : '', x.tipo === 'in' ? '' : nomMedio(medio(x.medio)).replace(/^\S+ /, ''), x.cuotas || '', x.nota, x.monto])];
    bajar(`bolsillo-${hoy()}.csv`, '\ufeff' + filas.map(f => f.map(celda).join(';')).join('\r\n'), 'text/csv');
  },
  respaldo: () => bajar(`bolsillo-respaldo-${hoy()}.json`, JSON.stringify(Store.todos.filter(r => !r.del).map(({ id, col, data }) => ({ id, col, data }))), 'application/json')
};
function bajar(nombre, texto, tipo) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const F = {
  'f-rec': async (d, f) => {
    if (!num(d.monto)) return toast('Falta el monto');
    const previo = Store.uno(f.dataset.id) || {};
    await Store.guardar('rec', { ...previo, id: f.dataset.id || undefined, tipo: d.tipo, nombre: d.nombre.trim(), monto: num(d.monto), cat: d.cat, medio: d.tipo === 'in' && medio(d.medio).clase === 'credito' ? 'deb_estado' : d.medio, freq: d.freq, inicio: d.inicio, cuotas: +d.cuotas || 0 });
    cerrarHoja();
  },
  'f-ppto': async (d, f) => { await Store.guardar('ppto', { id: `ppto_${f.dataset.id}_${mesVer}`, cat: f.dataset.id, desde: mesVer, monto: num(d.monto) }); cerrarHoja(); },
  'f-divisa': d => guardarDivisa(d),
  'f-deuda': (d, f) => guardarDeuda(d, f),
  'f-meta': async (d, f) => {
    const previo = Store.uno(f.dataset.id) || { ahorrado: 0 };
    await Store.guardar('meta', { ...previo, id: f.dataset.id || undefined, nombre: d.nombre.trim(), objetivo: num(d.objetivo), ahorrado: previo.ahorrado + num(d.suma), deAhorro: (previo.deAhorro || 0) + (d.origen === 'ahorro' ? num(d.suma) : 0) });
    cerrarHoja();
  },
  'f-doc': async (d, f) => { await Store.guardar('doc', { id: f.dataset.id || undefined, titulo: d.titulo.trim(), cat: d.cat, fecha: d.fecha || hoy(), fotos: docFotos }); cerrarHoja(); toast('Documento guardado'); },
  'f-pend': async d => { await Store.guardar('pend', { ...$('#hoja').datos, texto: d.texto, fecha: hoy(), creado: Date.now() }); cerrarHoja(); toast('Recordatorio guardado'); },
  'f-corte': async d => {
    document.activeElement?.blur();
    for (const c of todosMedios()) {
      const campo = c.clase === 'credito' ? 'deuda' : 'saldo', nombre = (c.clase === 'credito' ? 'd_' : 's_') + c.id;
      const antes = c.clase === 'credito' ? c.deuda || 0 : inicial(c.id);
      if (nombre in d && num(d[nombre]) !== antes) await Store.guardar('medio', { ...c, [campo]: num(d[nombre]) });
    }
    const divisas = Object.fromEntries(DIVISAS.map(([k]) => [k, { cantidad: decimal(d['v_' + k]), cambio: decimal(d['c_' + k]) }]).filter(([, v]) => v.cantidad));
    await Store.guardar('cfg', { ...cfg(), id: 'cfg', divisas });
    toast('Corte guardado');
  },
  'f-medio': async (d, f) => { f.reset(); document.activeElement?.blur(); await Store.guardar('medio', { clase: d.clase, nombre: d.nombre.trim() }); toast('Forma de pago agregada'); },
  'f-cat': async (d, f) => { f.reset(); document.activeElement?.blur(); await Store.guardar('cat', { padre: d.padre || undefined, tipo: d.tipo, emoji: d.emoji.trim() || '🏷️', nombre: d.nombre.trim() }); toast('Categoría agregada'); },
  'f-login': async (d, f, e) => {
    const nueva = e.submitter?.name === 'nueva';
    try {
      document.activeElement?.blur();
      if (await Store.entrar(d.email, d.clave, nueva)) ir('inicio');
      else toast('Revisa tu correo para confirmar la cuenta y luego toca Entrar');
    } catch (err) { toast(err.message); }
  }
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (el) A[el.dataset.a]?.(el.dataset.v);
});
document.addEventListener('submit', e => {
  e.preventDefault();
  F[e.target.id]?.(Object.fromEntries(new FormData(e.target)), e.target, e);
});
document.addEventListener('input', e => {
  if (e.target.matches('[data-monto], #monto')) { const n = num(e.target.value); e.target.value = n ? fmt(n) : ''; }
  if (e.target.form?.id === 'f-divisa') {
    const f = e.target.form, v = decimal(e.target.value);
    if (e.target.name === 'cambio') f.cantidad.value = v ? conDecimales(borrador.monto / v) : '';
    if (e.target.name === 'cantidad') f.cambio.value = v ? conDecimales(borrador.monto / v) : '';
  }
  if (e.target.id === 'f-q') { filtro.q = e.target.value; $('#resultados').innerHTML = resultados(); }
});
document.addEventListener('change', async e => {
  if (e.target.id === 'f-tipo') { filtro.tipo = e.target.value; $('#resultados').innerHTML = resultados(); }
  if (e.target.matches('#f-cat [name="tipo"]')) e.target.form.padre.innerHTML = opcionesPadre(e.target.value);
  if (e.target.matches('#f-rec [name="tipo"]')) e.target.form.cat.innerHTML = opciones(e.target.value);
  if (e.target.id === 'f-rest' && e.target.files[0]) {
    try {
      const l = JSON.parse(await e.target.files[0].text());
      for (const r of l) if (r.id && r.col && r.data) await Store.guardar(r.col, { ...r.data, id: r.id });
      toast(`Restaurados ${l.length} registros`);
    } catch { toast('Ese archivo no es un respaldo válido'); }
  }
});
// en PC: escribir numeros abre el registro; Enter guarda con la categoria elegida
document.addEventListener('keydown', e => {
  const enCampo = e.target.matches('input, select, textarea');
  if (!$('#hoja').open && !enCampo && /^[0-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey) {
    e.preventDefault(); nuevo('out', { monto: +e.key }); const i = $('#monto'); i.focus(); i.setSelectionRange(i.value.length, i.value.length);
  } else if (borrador && $('#hoja').open && e.key === 'Enter' && ['monto', 'nota'].includes(e.target.id)) {
    const c = borrador.cat || movs().find(x => x.tipo === borrador.tipo && !x.recId && !cat(x.cat).oculta)?.cat;
    if (c) registrar(c); else toast('Elige una categoría');
  }
});
$('#hoja').addEventListener('cancel', e => { e.preventDefault(); cerrarHoja(); });
const tip = e => {
  const el = e.target.closest?.('[data-tip]'), t = $('#tip');
  if (!el) return t.classList.remove('ver');
  t.textContent = el.dataset.tip; t.classList.add('ver');
  t.style.left = Math.max(8, Math.min(e.clientX - t.offsetWidth / 2, innerWidth - t.offsetWidth - 8)) + 'px';
  t.style.top = Math.max(8, e.clientY - t.offsetHeight - 14) + 'px';
};
document.addEventListener('pointermove', tip);
document.addEventListener('pointerdown', tip);

Store.abrir(pintar).then(() => {
  pintar();
  const q = new URLSearchParams(location.search).get('q');
  if (q === 'gasto' || q === 'entrada') nuevo(q === 'gasto' ? 'out' : 'in');
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

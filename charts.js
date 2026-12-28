// Graficos en SVG/HTML, sin librerias. Un solo eje, leyenda con 2 series, detalle al pasar el dedo.
const Charts = (() => {
  const corto = n => Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + ' M' : Math.abs(n) >= 1e3 ? Math.round(n / 1e3) + ' mil' : String(Math.round(n));
  const escala = max => {
    const p = Math.pow(10, Math.floor(Math.log10(max || 1)));
    return [1, 2, 2.5, 5, 10].map(k => k * p).find(v => v >= max) || 10 * p;
  };
  const rejilla = (top, W, H, ml, mb, mt) => [0, .5, 1].map(f => {
    const y = mt + (H - mt - mb) * (1 - f);
    return `<line x1="${ml}" x2="${W}" y1="${y}" y2="${y}" class="${f ? 'grid' : 'base'}"/><text x="${ml - 6}" y="${y + 4}" text-anchor="end">${corto(top * f)}</text>`;
  }).join('');
  const barra = (x, y, w, base, cls) => {
    const h = base - y; if (h <= 0) return '';
    const r = Math.min(4, h, w / 2);
    return `<path class="${cls}" d="M${x} ${base}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${base}Z"/>`;
  };

  // [{label, a, b}] : entradas (a) contra salidas (b)
  function meses(datos, fmt) {
    const W = 360, H = 190, ml = 46, mb = 20, mt = 8, base = H - mb;
    const top = escala(Math.max(...datos.flatMap(d => [d.a, d.b]), 1));
    const paso = (W - ml) / datos.length, an = Math.min(18, paso / 2 - 5);
    const y = v => base - (v / top) * (base - mt);
    return `<div class="leyenda"><span><b class="s1"></b>Entradas</span><span><b class="s2"></b>Salidas</span></div>
    <svg viewBox="0 0 ${W} ${H}" class="viz">${rejilla(top, W, H, ml, mb, mt)}${datos.map((d, i) => {
      const c = ml + paso * i + paso / 2;
      return barra(c - an - 1, y(d.a), an, base, 'f1') + barra(c + 1, y(d.b), an, base, 'f2') +
        `<text x="${c}" y="${H - 5}" text-anchor="middle">${d.label}</text>
         <rect class="hit" x="${c - paso / 2}" y="0" width="${paso}" height="${base}" data-tip="${d.label}: entró ${fmt(d.a)} · salió ${fmt(d.b)}"/>`;
    }).join('')}</svg>`;
  }

  // gasto acumulado del mes contra el ritmo del presupuesto
  function ritmo(acum, dias, meta, fmt) {
    const W = 360, H = 170, ml = 46, mb = 20, mt = 8, base = H - mb;
    const top = escala(Math.max(meta, ...acum, 1));
    const x = d => ml + ((W - ml - 6) * (d - 1)) / (dias - 1);
    const y = v => base - (v / top) * (base - mt);
    const pts = acum.map((v, i) => `${x(i + 1)},${y(v)}`).join(' ');
    return `${meta ? '<div class="leyenda"><span><b class="s1"></b>Gastado en categorías con tope</span><span><b class="raya"></b>Ritmo del presupuesto</span></div>' : ''}
    <svg viewBox="0 0 ${W} ${H}" class="viz">${rejilla(top, W, H, ml, mb, mt)}
      ${meta ? `<line class="ideal" x1="${x(1)}" y1="${y(meta / dias)}" x2="${x(dias)}" y2="${y(meta)}"/>` : ''}
      <polyline class="linea" points="${pts}"/>
      ${acum.length ? `<circle class="punto" cx="${x(acum.length)}" cy="${y(acum.at(-1))}" r="4"/>` : ''}
      ${[1, Math.ceil(dias / 2), dias].map(d => `<text x="${x(d)}" y="${H - 5}" text-anchor="middle">${d}</text>`).join('')}
      ${acum.map((v, i) => `<rect class="hit" x="${x(i + 1) - 5}" y="0" width="10" height="${base}" data-tip="Día ${i + 1}: ${fmt(v)}"/>`).join('')}
    </svg>`;
  }

  // barras horizontales ordenadas [{label, v, meta}]
  function categorias(datos, fmt) {
    if (!datos.length) return '<p class="vacio">Sin gastos en este mes.</p>';
    const top = Math.max(...datos.map(d => Math.max(d.v, d.meta || 0)));
    const total = datos.reduce((s, d) => s + d.v, 0) || 1;
    return datos.map(d => `<div class="hbar" data-tip="${d.label}: ${fmt(d.v)} (${Math.round(d.v / total * 100)}%)${d.meta ? ' · presupuesto ' + fmt(d.meta) : ''}">
      <div class="fila"><span>${d.label}</span><strong>${fmt(d.v)}</strong></div>
      <div class="pista"><i style="width:${d.v / top * 100}%"></i>${d.meta ? `<em style="left:calc(${d.meta / top * 100}% - 2px)"></em>` : ''}</div>
      ${(d.sub || []).map(s => `<div class="fila sub"><span>${s.label}</span><span>${fmt(s.v)} · ${s.pct}%</span></div>`).join('')}
      ${d.meta && d.v > d.meta ? `<small class="mal">▲ Pasado por ${fmt(d.v - d.meta)}</small>` : ''}</div>`).join('');
  }

  return { meses, ritmo, categorias };
})();

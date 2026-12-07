/* VISION — gráficos em SVG puro (funcionam offline). Especificação comum, usada pelo painel e pela IA:
   { tipo: 'barras' | 'barras-h' | 'pizza' | 'rosca' | 'linha' | 'empilhado', titulo, rotulos: [...], series: [{ nome, valores: [...], cor? }] } */
(function () {
  'use strict';
  var V = window.V, esc = V.esc;
  var PALETA = ['#164C72', '#B88A4A', '#2F8A5F', '#C2553A', '#7A4E9C', '#2C8C9E', '#D9A441', '#4F6E8F', '#A23E6C', '#5E7D2E'];
  var COR_OK = /^#[0-9a-fA-F]{3,8}$/; /* cor só em hexadecimal: a especificação pode vir da IA */
  function corOk(c, alt) { return COR_OK.test(String(c || '')) ? c : alt; }
  function cor(s, i) { return corOk(s.cor, PALETA[i % PALETA.length]); }
  function maxDe(spec) { var m = 0; spec.series.forEach(function (s) { s.valores.forEach(function (v) { m = Math.max(m, +v || 0); }); }); return m || 1; }
  function inteiros(spec) { return spec.series.every(function (s) { return s.valores.every(function (v) { return Math.round(+v || 0) === (+v || 0); }); }); }
  function escala(m, spec) { return inteiros(spec) && m <= 40 ? Math.max(4, Math.ceil(m / 4) * 4) : nice(m); }
  function nice(m) { var p = Math.pow(10, Math.floor(Math.log10(m))), n = m / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; }
  function fmt(v) { v = +v || 0; return Math.abs(v) >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace('.', ',') + 'k' : String(Math.round(v * 10) / 10).replace('.', ','); }
  function legenda(spec, porRotulo) {
    var itens = porRotulo ? spec.rotulos.map(function (r, i) { return { n: r, c: PALETA[i % PALETA.length] }; }) : spec.series.map(function (s, i) { return { n: s.nome, c: cor(s, i) }; });
    if (itens.length < 2 && !porRotulo) return '';
    return '<div class="legend">' + itens.map(function (x) { return '<span><i style="background:' + x.c + '"></i>' + esc(x.n) + '</span>'; }).join('') + '</div>';
  }

  function barras(spec) {
    var W = 640, H = 280, L = 40, B = 46, T = 14, R = 8, n = spec.rotulos.length, ns = spec.series.length, emp = spec.tipo === 'empilhado';
    var mx = emp ? Math.max.apply(null, spec.rotulos.map(function (_, i) { return spec.series.reduce(function (a, s) { return a + (+s.valores[i] || 0); }, 0); })) || 1 : maxDe(spec);
    mx = escala(mx, spec); var ch = H - B - T, cw = (W - L - R) / Math.max(1, n), bw = emp ? cw * .56 : Math.min(38, cw * .7 / ns);
    var g = '';
    for (var k = 0; k <= 4; k++) { var y = T + ch - ch * k / 4; g += '<line class="grid-l" x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (L - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + fmt(mx * k / 4) + '</text>'; }
    spec.rotulos.forEach(function (r, i) {
      var cx = L + cw * i + cw / 2, acc = 0;
      spec.series.forEach(function (s, j) {
        var v = +s.valores[i] || 0, h = ch * v / mx, x, y;
        if (emp) { x = cx - bw / 2; y = T + ch - acc - h; acc += h; } else { x = cx - (bw * ns) / 2 + j * bw; y = T + ch - h; }
        var link = spec.links && spec.links[j] && spec.links[j][i];
        var ret = '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (bw - (emp ? 0 : 3)).toFixed(1) + '" height="' + Math.max(0, h).toFixed(1) + '" rx="4" fill="' + cor(s, j) + '"' + (link ? ' class="seg-link"' : '') + '><title>' + esc(r + ' · ' + s.nome + ': ' + fmt(v) + (link ? ' — clique para ver as ações' : '')) + '</title></rect>';
        g += link && v ? '<a href="' + esc(link) + '">' + ret + '</a>' : ret;
        if (!emp && ns === 1 && v) g += '<text x="' + (x + bw / 2 - 1.5) + '" y="' + (y - 5) + '" text-anchor="middle" style="font-weight:700">' + fmt(v) + '</text>';
      });
      var lim = Math.max(6, Math.floor(cw / 6.6)), rot = String(r); if (rot.length > lim) rot = rot.slice(0, lim - 1) + '…';
      var lr = spec.linksRotulo && spec.linksRotulo[i], tx = '<text x="' + cx + '" y="' + (H - B + 18) + '" text-anchor="middle"' + (lr ? ' class="rot-link"' : '') + '>' + esc(rot) + '<title>' + esc(r) + '</title></text>';
      g += lr ? '<a href="' + esc(lr) + '">' + tx + '</a>' : tx;
    });
    g += '<line class="axis" x1="' + L + '" x2="' + (W - R) + '" y1="' + (T + ch) + '" y2="' + (T + ch) + '"/>';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(spec.titulo || 'Gráfico de barras') + '">' + g + '</svg>' + legenda(spec);
  }
  function barrasH(spec) {
    var n = spec.rotulos.length, lh = 30, W = 640, L = 170, R = 40, H = n * lh + 10, mx = nice(maxDe(spec)), s0 = spec.series[0];
    var g = '';
    spec.rotulos.forEach(function (r, i) {
      var y = 6 + i * lh, v = +s0.valores[i] || 0, w = (W - L - R) * v / mx, rot = String(r); if (rot.length > 24) rot = rot.slice(0, 23) + '…';
      g += '<text x="' + (L - 10) + '" y="' + (y + 15) + '" text-anchor="end">' + esc(rot) + '</text><rect x="' + L + '" y="' + (y + 3) + '" width="' + (W - L - R) + '" height="16" rx="5" fill="var(--surface-3)"/>' +
        '<rect x="' + L + '" y="' + (y + 3) + '" width="' + Math.max(2, w).toFixed(1) + '" height="16" rx="5" fill="' + (s0.cores ? corOk(s0.cores[i], cor(s0, 0)) : cor(s0, 0)) + '"><title>' + esc(r + ': ' + fmt(v)) + '</title></rect>' +
        '<text x="' + (L + w + 6) + '" y="' + (y + 15) + '" style="font-weight:700">' + fmt(v) + (spec.sufixo || '') + '</text>';
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(spec.titulo || 'Gráfico') + '">' + g + '</svg>';
  }
  function pizza(spec) {
    /* soma = total real (mostrado); tot = divisor seguro. Antes o centro mostrava "1" com zero itens. */
    var s0 = spec.series[0], vals = s0.valores.map(function (v) { return +v || 0; }), soma = vals.reduce(function (a, b) { return a + b; }, 0), tot = soma || 1;
    var R = 90, r = spec.tipo === 'pizza' ? 0 : 56, cx = 110, cy = 105, a0 = -Math.PI / 2, g = '';
    if (!soma) g += '<circle cx="' + cx + '" cy="' + cy + '" r="' + ((R + r) / 2) + '" fill="none" stroke="var(--line)" stroke-width="' + (R - r) + '" opacity=".5"><title>Nenhum item</title></circle>';
    var lk = function (i) { var h = spec.links && spec.links[i]; return typeof h === 'string' && /^#\/[\w\/?=&%.-]*$/.test(h) ? h : ''; };
    vals.forEach(function (v, i) {
      if (!v) return; var a1 = a0 + 2 * Math.PI * v / tot, large = a1 - a0 > Math.PI ? 1 : 0, c = corOk(s0.cores && s0.cores[i], PALETA[i % PALETA.length]);
      var ini = g.length;
      if (v === tot) { g += '<circle cx="' + cx + '" cy="' + cy + '" r="' + ((R + r) / 2) + '" fill="none" stroke="' + c + '" stroke-width="' + (R - r) + '"/>'; }
      else {
        var p = function (a, rr) { return (cx + rr * Math.cos(a)).toFixed(2) + ' ' + (cy + rr * Math.sin(a)).toFixed(2); };
        g += '<path d="M' + p(a0, R) + 'A' + R + ' ' + R + ' 0 ' + large + ' 1 ' + p(a1, R) + (r ? 'L' + p(a1, r) + 'A' + r + ' ' + r + ' 0 ' + large + ' 0 ' + p(a0, r) : 'L' + cx + ' ' + cy) + 'Z" fill="' + c + '" stroke="var(--surface)" stroke-width="2"><title>' + esc(spec.rotulos[i] + ': ' + fmt(v) + ' (' + Math.round(v * 100 / tot) + '%)') + '</title></path>';
      }
      if (lk(i)) g = g.slice(0, ini) + '<a href="' + esc(lk(i)) + '" class="pz-link"><title>' + esc(spec.rotulos[i] + ': ' + fmt(v) + ' — clique para ver') + '</title>' + g.slice(ini) + '</a>';
      a0 = a1;
    });
    if (r) g += '<text x="' + cx + '" y="' + (cy + 2) + '" text-anchor="middle" style="font:600 30px var(--serif);fill:var(--ink)">' + fmt(soma) + '</text><text x="' + cx + '" y="' + (cy + 22) + '" text-anchor="middle">' + esc(spec.centro || 'total') + '</text>';
    var leg = spec.rotulos.map(function (rot, i) { return '<' + (lk(i) ? 'a href="' + esc(lk(i)) + '" class="pz-leg" title="Ver as ações: ' + esc(rot) + '"' : 'div') + ' style="display:flex;align-items:center;gap:8px;font-size:13px;padding:3px 0' + (spec.alerta === i ? ';color:#E5534B;font-weight:700' : '') + '"><i style="width:10px;height:10px;border-radius:3px;background:' + corOk(s0.cores && s0.cores[i], PALETA[i % PALETA.length]) + '"></i><span style="flex:1">' + esc(rot) + '</span><b class="num">' + fmt(vals[i]) + '</b><span class="muted num" style="width:40px;text-align:right">' + Math.round(vals[i] * 100 / tot) + '%</span></' + (lk(i) ? 'a' : 'div') + '>'; }).join('');
    if (spec.vertical) return '<div class="pz-vert"><svg viewBox="0 0 220 210" role="img" aria-label="' + esc(spec.titulo || 'Gráfico de pizza') + '">' + g + '</svg><div class="pz-vert-leg">' + leg + '</div></div>';
    return '<div style="display:grid;grid-template-columns:minmax(150px,220px) 1fr;gap:16px;align-items:center"><svg viewBox="0 0 220 210" role="img" aria-label="' + esc(spec.titulo || 'Gráfico de pizza') + '">' + g + '</svg><div>' + leg + '</div></div>';
  }
  /* rosca 3D (destaque): anel inclinado com volume, fatias sobrepostas de ponta arredondada, total no centro
     e lista de números ao lado. spec.icones: nome do ícone por fatia; spec.alerta: fatia em vermelho; spec.links. */
  function tom(h, k) { h = String(h).replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return '#' + [0, 2, 4].map(function (i) { return Math.round(parseInt(h.substr(i, 2), 16) * k).toString(16).padStart(2, '0'); }).join(''); }
  function rosca3d(spec) {
    var s0 = spec.series[0], vals = s0.valores.map(function (v) { return +v || 0; }), tot = vals.reduce(function (a, b) { return a + b; }, 0);
    var lk = function (i) { var h = spec.links && spec.links[i]; return typeof h === 'string' && /^#\/[\w\/?=&%.-]*$/.test(h) ? h : ''; };
    var cores = vals.map(function (v, i) { return corOk(s0.cores && s0.cores[i], PALETA[i % PALETA.length]); });
    var cx = 110, cy = 110, R = 82, W = 28, cap = (W / 2) / R, a = -Math.PI / 2, ord = [];
    vals.forEach(function (v, i) { if (!v) return; var an = v / (tot || 1) * 2 * Math.PI; ord.push([i, a, a + an]); a += an; });
    var arco = function (r, s, e) { var big = e - s > Math.PI ? 1 : 0; return 'M' + (cx + r * Math.cos(s)).toFixed(2) + ' ' + (cy + r * Math.sin(s)).toFixed(2) + 'A' + r + ' ' + r + ' 0 ' + big + ' 1 ' + (cx + r * Math.cos(e)).toFixed(2) + ' ' + (cy + r * Math.sin(e)).toFixed(2); };
    var trecho = function (n, s, e) { var ss = n === 0 ? s + cap : s - cap * 0.2, ee = Math.max(e - cap, ss + 0.001); return [ss, ee]; };
    var N = 12, camadas = '';
    for (var k = N; k >= 0; k--) {
      var topo = k === 0, f = 0.6 - (k / N) * 0.12, p = '';
      if (!tot) p = '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="none" stroke="' + (topo ? '#DFE6EE' : '#B9C4CE') + '" stroke-width="' + W + '"/>';
      else if (ord.length === 1) { var i1 = ord[0][0], c1 = cores[i1], g1 = '<g class="r3d-seg" data-j="' + i1 + '"><circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="none" stroke="' + (topo ? c1 : tom(c1, f)) + '" stroke-width="' + W + '"/></g>'; p = topo && lk(i1) ? '<a href="' + esc(lk(i1)) + '"><title>' + esc(spec.rotulos[i1] + ': ' + fmt(vals[i1]) + ' — clique para ver') + '</title>' + g1 + '</a>' : g1; }
      else ord.forEach(function (o, n) {
        var t = trecho(n, o[1], o[2]), d = arco(R, t[0], t[1]), i = o[0], seg = '';
        if (topo) seg += '<path d="' + d + '" fill="none" stroke="rgba(0,0,0,.2)" stroke-width="' + (W + 4) + '" stroke-linecap="round"/>';
        seg += '<path d="' + d + '" fill="none" stroke="' + (topo ? cores[i] : tom(cores[i], f)) + '" stroke-width="' + W + '" stroke-linecap="round"/>';
        if (topo) seg += '<path d="' + arco(R + W / 2 - 5, t[0], t[1]) + '" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="3" stroke-linecap="round"/>';
        seg = '<g class="r3d-seg" data-j="' + i + '">' + seg + '</g>';
        if (topo && lk(i)) seg = '<a href="' + esc(lk(i)) + '"><title>' + esc(spec.rotulos[i] + ': ' + fmt(vals[i]) + ' — clique para ver') + '</title>' + seg + '</a>';
        p += seg;
      });
      camadas += '<svg class="r3d-ly' + (topo ? ' r3d-topo' : '') + '" viewBox="0 0 220 220" style="transform:translateZ(' + (-k * 1.3).toFixed(1) + 'px)"' + (topo ? '' : ' aria-hidden="true"') + '>' + p + '</svg>';
    }
    var sombra = '<svg class="r3d-ly" viewBox="0 0 220 220" style="transform:translateZ(' + (-N * 1.3 - 4) + 'px)" aria-hidden="true"><circle cx="110" cy="110" r="' + (R + W / 2 + 6) + '" fill="rgba(0,0,0,.10)"/><circle cx="110" cy="110" r="' + (R - W / 2 - 6) + '" fill="var(--surface)"/></svg>';
    var aria = spec.rotulos.map(function (r, i) { return r + ' ' + fmt(vals[i]); }).join(', ');
    var leg = spec.rotulos.map(function (rot, i) {
      var al = spec.alerta === i && vals[i] > 0, tag = lk(i) ? 'a' : 'div';
      return '<' + tag + (lk(i) ? ' href="' + esc(lk(i)) + '" title="Ver as ações: ' + esc(rot) + '"' : '') + ' class="r3d-it' + (al ? ' r3d-al' : '') + '" data-j="' + i + '"><span class="r3d-ico" style="background:' + cores[i] + '22;color:' + cores[i] + '">' + (spec.icones && spec.icones[i] && V.ic ? V.ic(spec.icones[i]) : '') + '</span>' +
        '<span class="r3d-tx"><small>' + esc(rot) + '</small><b class="num">' + fmt(vals[i]) + '</b></span><span class="r3d-pc num">' + (tot ? Math.round(vals[i] * 100 / tot) : 0) + '%</span></' + tag + '>';
    }).join('');
    return '<div class="r3d"><div class="r3d-stage" role="img" aria-label="' + esc(aria) + '"><div class="r3d-tilt">' + sombra + camadas + '</div><div class="r3d-ctr"><b class="num">' + fmt(tot) + '</b><small>' + esc(spec.centro || 'total') + '</small></div></div><div class="r3d-leg">' + leg + '</div></div>';
  }
  /* destaque da fatia ao passar o mouse no item da lista ou na própria fatia */
  document.addEventListener('mouseover', function (e) {
    var it = e.target.closest && e.target.closest('.r3d-it, .r3d-seg'), box = it && it.closest('.r3d');
    V.$$('.r3d-tilt.dim').forEach(function (t) { if (!box || !box.contains(t)) { t.classList.remove('dim'); V.$$('.on', t).forEach(function (x) { x.classList.remove('on'); }); } });
    if (!box) return; var t = box.querySelector('.r3d-tilt'), j = it.dataset.j;
    V.$$('.r3d-seg.on', t).forEach(function (x) { x.classList.remove('on'); }); t.classList.add('dim');
    V.$$('.r3d-seg[data-j="' + j + '"]', t).forEach(function (x) { x.classList.add('on'); });
  });
  /* linha: aceita valores negativos (linha do zero), sufixo (ex.: '%'), linhas de meta e detalhes ao passar o mouse.
     spec.sufixo, spec.metas: [{ nome, valor, cor }], spec.detalhes: [texto por rótulo] */
  function linha(spec) {
    var W = 640, H = 260, L = 44, B = 40, T = 14, R = 12, n = spec.rotulos.length, ch = H - B - T, step = (W - L - R) / Math.max(1, n - 1), g = '', suf = spec.sufixo || '';
    var vals = []; spec.series.forEach(function (s) { s.valores.forEach(function (v) { if (v != null && v !== '' && isFinite(+v)) vals.push(+v); }); });
    (spec.metas || []).forEach(function (m) { if (isFinite(+m.valor)) vals.push(+m.valor); });
    var vmax = Math.max.apply(null, vals.concat([0])), vmin = Math.min.apply(null, vals.concat([0]));
    var top = vmax > 0 ? escala(vmax, spec) : 0, bot = vmin < 0 ? -escala(-vmin, spec) : 0; if (top === bot) top = 1;
    var Y = function (v) { return T + ch - ch * ((+v || 0) - bot) / (top - bot); }, f = function (v) { return fmt(v) + suf; };
    for (var k = 0; k <= 4; k++) { var vv = bot + (top - bot) * k / 4, y = Y(vv); g += '<line class="grid-l" x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (L - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + f(vv) + '</text>'; }
    if (bot < 0) g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(0) + '" y2="' + Y(0) + '" stroke="var(--ink-3, #8A99A6)" stroke-width="1.2"/><text x="' + (W - R) + '" y="' + (Y(0) - 4) + '" text-anchor="end" font-size="10.5">zero</text>';
    (spec.metas || []).forEach(function (m) { if (!isFinite(+m.valor)) return; var y = Y(m.valor); g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="' + corOk(m.cor, '#B88A4A') + '" stroke-width="1.4" stroke-dasharray="6 4" opacity=".9"/><text x="' + (L + 4) + '" y="' + (y - 4) + '" font-size="10.5" fill="' + corOk(m.cor, '#B88A4A') + '">' + esc(m.nome + ': ' + f(m.valor)) + '</text>'; });
    spec.series.forEach(function (s, j) {
      var pts = s.valores.map(function (v, i) { return [L + step * i, Y(v)]; }), c = cor(s, j);
      if (spec.series.length === 1 && bot === 0) g += '<path d="M' + pts[0][0] + ' ' + (T + ch) + pts.map(function (p) { return 'L' + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('') + 'L' + pts[pts.length - 1][0] + ' ' + (T + ch) + 'Z" fill="' + c + '" opacity=".12"/>';
      g += '<path d="' + pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('') + '" fill="none" stroke="' + c + '" stroke-width="2.5" stroke-linejoin="round"/>';
      pts.forEach(function (p, i) { g += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.5" fill="var(--surface)" stroke="' + c + '" stroke-width="2"/>'; });
      var u = pts[pts.length - 1]; if (u) g += '<text x="' + (u[0] - 6) + '" y="' + (u[1] - 8) + '" text-anchor="end" font-size="11" font-weight="700" fill="' + c + '">' + esc(f(s.valores[s.valores.length - 1])) + '</text>';
    });
    var passo = Math.ceil(n / 10);
    spec.rotulos.forEach(function (r, i) { if (i % passo === 0) g += '<text x="' + (L + step * i) + '" y="' + (H - B + 18) + '" text-anchor="middle">' + esc(r) + '</text>'; });
    /* faixas invisíveis por mês: guia vertical + caixa de detalhes */
    spec.rotulos.forEach(function (r, i) {
      var linhas = spec.series.map(function (s, j) {
        var v = s.valores[i], a = i ? s.valores[i - 1] : null, d = (v != null && a != null) ? (+v - +a) : null;
        return '<span><i style="background:' + cor(s, j) + '"></i>' + esc(s.nome) + ': <b>' + esc(v == null ? '—' : f(v)) + '</b>' + (d != null ? ' <small>(' + (d > 0 ? '+' : '') + esc(fmt(d)) + (suf === '%' ? ' p.p.' : '') + ' vs mês anterior)</small>' : '') + '</span>';
      }).join('') + (spec.metas || []).map(function (m) { return '<span class="ct-meta">' + esc(m.nome) + ': ' + esc(f(m.valor)) + '</span>'; }).join('') + (spec.detalhes && spec.detalhes[i] ? '<span class="ct-det">' + esc(spec.detalhes[i]).replace(/\n/g, '<br>') + '</span>' : '');
      var x0 = Math.max(L, L + step * i - step / 2), x1 = Math.min(W - R, L + step * i + step / 2);
      g += '<g class="ch-hov" data-tip="' + esc('<b>' + esc(r) + '</b>' + linhas) + '"><rect x="' + x0.toFixed(1) + '" y="' + T + '" width="' + Math.max(1, x1 - x0).toFixed(1) + '" height="' + ch + '" fill="transparent"/><line x1="' + (L + step * i) + '" x2="' + (L + step * i) + '" y1="' + T + '" y2="' + (T + ch) + '" class="ch-guia"/></g>';
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(spec.titulo || 'Gráfico de linha') + '">' + g + '</svg>' + legenda(spec);
  }
  /* caixa de detalhes que segue o mouse (vale para todos os gráficos de linha) */
  (function () {
    var tip = null;
    function caixa() { if (!tip) { tip = document.createElement('div'); tip.className = 'chart-tip'; tip.hidden = true; document.body.appendChild(tip); } return tip; }
    document.addEventListener('mousemove', function (e) {
      var h = e.target.closest && e.target.closest('.ch-hov, [data-dica]'), t = caixa();
      V.$$('.ch-hov.on').forEach(function (x) { if (x !== h) x.classList.remove('on'); });
      if (!h) { t.hidden = true; return; }
      var chave = h.dataset.tip || h.dataset.dica;
      if (t.dataset.de !== chave) { if (h.dataset.tip) { h.classList.add('on'); t.innerHTML = h.dataset.tip; } else t.textContent = h.dataset.dica; t.dataset.de = chave; }
      if (h.dataset.tip) h.classList.add('on');
      t.hidden = false; var w = t.offsetWidth, hh = t.offsetHeight, x = e.clientX + 16, y = e.clientY + 14;
      if (x + w > innerWidth - 8) x = e.clientX - w - 16; if (y + hh > innerHeight - 8) y = e.clientY - hh - 14;
      t.style.left = Math.max(8, x) + 'px'; t.style.top = Math.max(8, y) + 'px';
    });
    document.addEventListener('scroll', function () { if (tip) tip.hidden = true; }, true);
  })();

  V.grafico = function (spec) {
    try {
      if (!spec || !spec.rotulos || !spec.series || !spec.series.length) return '<div class="empty">Sem dados para o gráfico.</div>';
      var t = spec.tipo || 'barras';
      /* barras/linhas tudo zero: eixo inventado (0-4, 0,3...) sem dado nenhum. Mostra aviso honesto. */
      if (t !== 'pizza' && t !== 'rosca' && t !== 'rosca3d' && !spec.series.some(function (s) { return (s.valores || []).some(function (v) { return +v; }); })) return '<div class="empty">' + esc(spec.vazio || 'Nada a mostrar ainda: todos os valores estão zerados.') + '</div>';
      var svg =t === 'rosca3d' ? rosca3d(spec) : t === 'pizza' || t === 'rosca' ? pizza(spec) : t === 'linha' ? linha(spec) : t === 'barras-h' ? barrasH(spec) : barras(spec);
      return '<div class="chart">' + svg + (spec.nota ? '<p class="muted ch-nota">' + esc(spec.nota) + '</p>' : '') + '</div>';
    } catch (e) { return '<div class="notice bad">Gráfico inválido: ' + esc(e.message) + '</div>'; }
  };
  /* SVG isolado (para baixar como imagem ou levar ao PDF), com cores fixas */
  V.graficoSvgArquivo = function (spec) {
    if (spec && spec.tipo === 'rosca3d') spec = Object.assign({}, spec, { tipo: 'rosca' });
    var html = V.grafico(spec), m = html.match(/<svg[\s\S]*?<\/svg>/); if (!m) return '';
    return m[0].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" style="font-family:Segoe UI,sans-serif;background:#fff" ')
      .replace(/var\(--surface-3\)/g, '#EEF2F7').replace(/var\(--surface\)/g, '#fff').replace(/var\(--ink\)/g, '#10324B').replace(/var\(--serif\)/g, 'Georgia')
      .replace(/<text /g, '<text fill="#4A5E6E" font-size="11.5" ').replace(/class="grid-l"/g, 'stroke="#DFE6EE" stroke-dasharray="3 4"').replace(/class="axis"/g, 'stroke="#C6D3DF"');
  };
})();

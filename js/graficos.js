/* VISION — gráficos em SVG puro (funcionam offline). Especificação comum, usada pelo painel e pela IA:
   { tipo: 'barras' | 'barras-h' | 'pizza' | 'rosca' | 'linha' | 'empilhado', titulo, rotulos: [...], series: [{ nome, valores: [...], cor? }] } */
(function () {
  'use strict';
  var V = window.V, esc = V.esc;
  var PALETA = ['#164C72', '#B88A4A', '#2F8A5F', '#C2553A', '#7A4E9C', '#2C8C9E', '#D9A441', '#4F6E8F', '#A23E6C', '#5E7D2E'];
  function cor(s, i) { return s.cor || PALETA[i % PALETA.length]; }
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
        '<rect x="' + L + '" y="' + (y + 3) + '" width="' + Math.max(2, w).toFixed(1) + '" height="16" rx="5" fill="' + (s0.cores ? s0.cores[i] : cor(s0, 0)) + '"><title>' + esc(r + ': ' + fmt(v)) + '</title></rect>' +
        '<text x="' + (L + w + 6) + '" y="' + (y + 15) + '" style="font-weight:700">' + fmt(v) + (spec.sufixo || '') + '</text>';
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(spec.titulo || 'Gráfico') + '">' + g + '</svg>';
  }
  function pizza(spec) {
    var s0 = spec.series[0], vals = s0.valores.map(function (v) { return +v || 0; }), tot = vals.reduce(function (a, b) { return a + b; }, 0) || 1;
    var R = 90, r = spec.tipo === 'pizza' ? 0 : 56, cx = 110, cy = 105, a0 = -Math.PI / 2, g = '';
    vals.forEach(function (v, i) {
      if (!v) return; var a1 = a0 + 2 * Math.PI * v / tot, large = a1 - a0 > Math.PI ? 1 : 0, c = (s0.cores && s0.cores[i]) || PALETA[i % PALETA.length];
      if (v === tot) { g += '<circle cx="' + cx + '" cy="' + cy + '" r="' + ((R + r) / 2) + '" fill="none" stroke="' + c + '" stroke-width="' + (R - r) + '"/>'; }
      else {
        var p = function (a, rr) { return (cx + rr * Math.cos(a)).toFixed(2) + ' ' + (cy + rr * Math.sin(a)).toFixed(2); };
        g += '<path d="M' + p(a0, R) + 'A' + R + ' ' + R + ' 0 ' + large + ' 1 ' + p(a1, R) + (r ? 'L' + p(a1, r) + 'A' + r + ' ' + r + ' 0 ' + large + ' 0 ' + p(a0, r) : 'L' + cx + ' ' + cy) + 'Z" fill="' + c + '" stroke="var(--surface)" stroke-width="2"><title>' + esc(spec.rotulos[i] + ': ' + fmt(v) + ' (' + Math.round(v * 100 / tot) + '%)') + '</title></path>';
      }
      a0 = a1;
    });
    if (r) g += '<text x="' + cx + '" y="' + (cy + 2) + '" text-anchor="middle" style="font:600 30px var(--serif);fill:var(--ink)">' + fmt(tot) + '</text><text x="' + cx + '" y="' + (cy + 22) + '" text-anchor="middle">' + esc(spec.centro || 'total') + '</text>';
    var leg = spec.rotulos.map(function (rot, i) { return '<div style="display:flex;align-items:center;gap:8px;font-size:13px;padding:3px 0"><i style="width:10px;height:10px;border-radius:3px;background:' + ((s0.cores && s0.cores[i]) || PALETA[i % PALETA.length]) + '"></i><span style="flex:1">' + esc(rot) + '</span><b class="num">' + fmt(vals[i]) + '</b><span class="muted num" style="width:40px;text-align:right">' + Math.round(vals[i] * 100 / tot) + '%</span></div>'; }).join('');
    return '<div style="display:grid;grid-template-columns:minmax(150px,220px) 1fr;gap:16px;align-items:center"><svg viewBox="0 0 220 210" role="img" aria-label="' + esc(spec.titulo || 'Gráfico de pizza') + '">' + g + '</svg><div>' + leg + '</div></div>';
  }
  function linha(spec) {
    var W = 640, H = 260, L = 40, B = 40, T = 14, R = 12, n = spec.rotulos.length, mx = escala(maxDe(spec), spec), ch = H - B - T, step = (W - L - R) / Math.max(1, n - 1), g = '';
    for (var k = 0; k <= 4; k++) { var y = T + ch - ch * k / 4; g += '<line class="grid-l" x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (L - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + fmt(mx * k / 4) + '</text>'; }
    spec.series.forEach(function (s, j) {
      var pts = s.valores.map(function (v, i) { return [L + step * i, T + ch - ch * (+v || 0) / mx]; }), c = cor(s, j);
      if (spec.series.length === 1) g += '<path d="M' + pts[0][0] + ' ' + (T + ch) + pts.map(function (p) { return 'L' + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('') + 'L' + pts[pts.length - 1][0] + ' ' + (T + ch) + 'Z" fill="' + c + '" opacity=".12"/>';
      g += '<path d="' + pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('') + '" fill="none" stroke="' + c + '" stroke-width="2.5" stroke-linejoin="round"/>';
      pts.forEach(function (p, i) { g += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.5" fill="var(--surface)" stroke="' + c + '" stroke-width="2"><title>' + esc(spec.rotulos[i] + ' · ' + s.nome + ': ' + fmt(s.valores[i])) + '</title></circle>'; });
    });
    var passo = Math.ceil(n / 10);
    spec.rotulos.forEach(function (r, i) { if (i % passo === 0) g += '<text x="' + (L + step * i) + '" y="' + (H - B + 18) + '" text-anchor="middle">' + esc(r) + '</text>'; });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(spec.titulo || 'Gráfico de linha') + '">' + g + '</svg>' + legenda(spec);
  }

  V.grafico = function (spec) {
    try {
      if (!spec || !spec.rotulos || !spec.series || !spec.series.length) return '<div class="empty">Sem dados para o gráfico.</div>';
      var t = spec.tipo || 'barras', svg = t === 'pizza' || t === 'rosca' ? pizza(spec) : t === 'linha' ? linha(spec) : t === 'barras-h' ? barrasH(spec) : barras(spec);
      return '<div class="chart">' + svg + '</div>';
    } catch (e) { return '<div class="notice bad">Gráfico inválido: ' + esc(e.message) + '</div>'; }
  };
  /* SVG isolado (para baixar como imagem ou levar ao PDF), com cores fixas */
  V.graficoSvgArquivo = function (spec) {
    var html = V.grafico(spec), m = html.match(/<svg[\s\S]*?<\/svg>/); if (!m) return '';
    return m[0].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" style="font-family:Segoe UI,sans-serif;background:#fff" ')
      .replace(/var\(--surface-3\)/g, '#EEF2F7').replace(/var\(--surface\)/g, '#fff').replace(/var\(--ink\)/g, '#10324B').replace(/var\(--serif\)/g, 'Georgia')
      .replace(/<text /g, '<text fill="#4A5E6E" font-size="11.5" ').replace(/class="grid-l"/g, 'stroke="#DFE6EE" stroke-dasharray="3 4"').replace(/class="axis"/g, 'stroke="#C6D3DF"');
  };
})();

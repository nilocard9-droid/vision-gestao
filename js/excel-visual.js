/* VISION — Excel visual (ExcelJS): faixa de título com a marca, cabeçalho azul-marinho com filete dourado,
   linhas zebradas, cores por situação/prioridade/farol, barras de progresso, datas de verdade, filtros,
   painéis congelados e impressão em paisagem. Substitui X.excel (mesma assinatura) e serve ao Planejamento. */
(function () {
  'use strict';
  var V = window.V, X = V.X, XV = X.XV = {};
  var EXCELJS = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';
  var C = XV.C = { marinho: 'FF10324B', azul: 'FF164C72', ouro: 'FFB88A4A', ouroClaro: 'FFF6EDDC', zebra: 'FFF5F8FB', linha: 'FFD9E1E8', tinta: 'FF10324B', cinza: 'FF6E7C88', branco: 'FFFFFFFF' };
  XV.argb = function (hex) { return 'FF' + String(hex || '#164C72').replace('#', '').toUpperCase(); };
  XV.carregar = function () { return V.carregarScript(EXCELJS).then(function () { if (!window.ExcelJS) throw new Error('sem ExcelJS'); return window.ExcelJS; }); };
  var fino = function (cor) { return { style: 'thin', color: { argb: cor || C.linha } }; };
  XV.bordas = function (cor) { var b = fino(cor); return { top: b, left: b, bottom: b, right: b }; };
  XV.preencher = function (cel, argb) { cel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb } }; };

  /* cores por texto: situação, status, prioridade, farol */
  var TONS = [
    [/desfavor|atrasad|fora da meta|cr[ií]tica|recusad|vencid|sem alinhamento|bloquead/i, 'FFFDE4E1', 'FF9B1C1C'],
    [/aten[cç][aã]o|vence|perto|alta|aguard|pendente|sem atualiza|parad/i, 'FFFFF1D2', 'FF8A5A00'],
    [/conclu|no alvo|no prazo|em dia|aprovad|baixa|^ok$|^alinhado|favor[aá]vel|no or[cç]amento/i, 'FFE2F3E9', 'FF1F6B45'],
    [/andamento|m[eé]dia|ativo|a fazer/i, 'FFE3EEF7', 'FF164C72'],
    [/cancel|sem medi|sem meta|sem data|—/i, 'FFEEF1F4', 'FF5B6B7A']
  ];
  XV.tom = function (txt) { var s = String(txt == null ? '' : txt).trim(); if (!s) return null; for (var i = 0; i < TONS.length; i++) if (TONS[i][0].test(s)) return { fundo: TONS[i][1], tinta: TONS[i][2] }; return null; };

  /* faixa de título (linhas 1–2) com a marca VISION */
  XV.faixa = function (wb, ws, ncols, titulo, subtitulo) {
    ncols = Math.max(ncols, 4);
    ws.mergeCells(1, 1, 1, ncols); ws.mergeCells(2, 1, 2, ncols);
    var t = ws.getCell(1, 1); t.value = titulo; t.font = { bold: true, size: 16, color: { argb: C.branco } }; t.alignment = { vertical: 'middle', indent: 5 };
    var s = ws.getCell(2, 1); s.value = subtitulo || ''; s.font = { size: 10, color: { argb: 'FFE6D3B1' } }; s.alignment = { vertical: 'middle', indent: 7 };
    for (var c = 1; c <= ncols; c++) { XV.preencher(ws.getCell(1, c), C.marinho); XV.preencher(ws.getCell(2, c), C.marinho); ws.getCell(2, c).border = { bottom: { style: 'medium', color: { argb: C.ouro } } }; }
    ws.getRow(1).height = 34; ws.getRow(2).height = 20; ws.getRow(3).height = 8;
    try { if (window.V_MARCA && window.V_MARCA.jpg) { var id = wb.addImage({ base64: window.V_MARCA.jpg, extension: 'jpeg' }); ws.addImage(id, { tl: { col: 0.15, row: 0.15 }, ext: { width: 44, height: 44 } }); } } catch (e) { /* sem marca */ }
  };
  var subPadrao = function () { return (V.S.org.nome || 'VISION') + ' · gerado em ' + V.dataHora(new Date().toISOString()) + (V.eu ? ' por ' + V.eu.nome : '') + ' · VISION Gestão Estratégica'; };
  XV.sub = subPadrao;

  /* tabela estilizada. cab = cabeçalhos; linhas = dados. o = { titulo, subtitulo, modelo (sem faixa: cabeçalho na linha 1), cor (aba), larguras } */
  XV.tabela = function (wb, nome, cab, linhas, o) {
    o = o || {};
    var ws = wb.addWorksheet(String(nome || 'Planilha').replace(/[\\/?*[\]:]/g, ' ').slice(0, 31), { properties: { tabColor: { argb: o.cor || C.azul } }, views: [{ showGridLines: false }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } } });
    var h0 = o.modelo ? 1 : 4, n = cab.length;
    if (!o.modelo) XV.faixa(wb, ws, n, o.titulo || nome, o.subtitulo || subPadrao());
    var ehPct = cab.map(function (c) { return /progresso|atingimento|%/i.test(c); }), ehData = cab.map(function (c) { return /prazo|in[ií]cio|data|t[eé]rmino|fim\b|limite/i.test(c); }), ehTom = cab.map(function (c) { return /status|situa|farol|prioridade|urg[eê]ncia|alinhamento/i.test(c); });
    var hr = ws.getRow(h0); hr.values = cab; hr.height = 30;
    hr.eachCell(function (cel) { cel.font = { bold: true, color: { argb: C.branco }, size: 10.5 }; XV.preencher(cel, C.azul); cel.alignment = { vertical: 'middle', wrapText: true, indent: 1 }; cel.border = { bottom: { style: 'medium', color: { argb: C.ouro } }, left: fino('FF2A5F84'), right: fino('FF2A5F84') }; });
    linhas.forEach(function (l, i) {
      var r = ws.getRow(h0 + 1 + i);
      l.forEach(function (v, c) {
        var cel = r.getCell(c + 1), x = v;
        if (ehData[c] && typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)) { var p = x.split('-'); x = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); cel.numFmt = 'dd/mm/yyyy'; }
        else if (ehPct[c] && x !== '' && x != null && isFinite(+x)) { x = +x > 1 || /\(%\)/.test(cab[c]) ? +x / 100 : +x; cel.numFmt = '0%'; }
        cel.value = x == null ? '' : x;
        cel.alignment = { vertical: 'middle', wrapText: String(v == null ? '' : v).length > 40, indent: 1, horizontal: ehPct[c] || typeof x === 'number' ? 'right' : undefined };
        cel.border = { bottom: fino(), left: fino('FFE7ECF0'), right: fino('FFE7ECF0') };
        cel.font = { size: 10, color: { argb: C.tinta }, bold: c === 0 };
        if (i % 2) XV.preencher(cel, C.zebra);
        if (ehTom[c]) { var t = XV.tom(v); if (t) { XV.preencher(cel, t.fundo); cel.font = { size: 10, bold: true, color: { argb: t.tinta } }; cel.alignment = { vertical: 'middle', horizontal: 'center' }; } }
      });
      r.height = l.some(function (v) { return String(v == null ? '' : v).length > 40; }) ? 32 : 20;
    });
    /* larguras pelo conteúdo */
    ws.columns.forEach(function (col, c) { if (c >= n) return; var m = String(cab[c]).length; linhas.forEach(function (l) { m = Math.max(m, String(l[c] == null ? '' : l[c]).length); }); col.width = (o.larguras && o.larguras[c]) || Math.min(52, Math.max(ehData[c] ? 13 : 11, String(cab[c]).length + 5, m * 0.95 + 3)); });
    var fim = h0 + Math.max(1, linhas.length);
    ws.views = [{ state: 'frozen', ySplit: h0, xSplit: 1, showGridLines: false }];
    if (linhas.length) ws.autoFilter = { from: { row: h0, column: 1 }, to: { row: h0, column: n } };
    ehPct.forEach(function (p, c) { if (!p || !linhas.length) return; var col = ws.getColumn(c + 1).letter; ws.addConditionalFormatting({ ref: col + (h0 + 1) + ':' + col + fim, rules: [{ type: 'dataBar', priority: 1, minLength: 0, maxLength: 100, gradient: true, cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: 1 }], color: { argb: 'FF2F8A5F' } }] }); });
    ws.headerFooter = { oddFooter: '&L&8' + (V.S.org.nome || 'VISION') + '&C&8&A&R&8Página &P de &N' };
    return ws;
  };

  /* capa: título, quadro de números e lista de abas */
  XV.capa = function (wb, o) {
    var ws = wb.addWorksheet('Capa', { properties: { tabColor: { argb: C.ouro } }, views: [{ showGridLines: false }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 1, paperSize: 9 } });
    ws.columns = [{ width: 3 }, { width: 24 }, { width: 24 }, { width: 24 }, { width: 24 }, { width: 24 }, { width: 3 }];
    for (var r = 1; r <= 7; r++) for (var c = 1; c <= 7; c++) XV.preencher(ws.getCell(r, c), C.marinho);
    ws.mergeCells(2, 3, 3, 6); var t = ws.getCell(2, 3); t.value = o.titulo; t.font = { bold: true, size: 24, color: { argb: C.branco } }; t.alignment = { vertical: 'middle' };
    ws.mergeCells(4, 3, 4, 6); var s = ws.getCell(4, 3); s.value = o.subtitulo || ''; s.font = { size: 12, color: { argb: 'FFE6D3B1' } };
    ws.mergeCells(5, 3, 5, 6); var g = ws.getCell(5, 3); g.value = subPadrao(); g.font = { size: 9.5, italic: true, color: { argb: 'FFB9C7D3' } };
    for (var c2 = 1; c2 <= 7; c2++) ws.getCell(7, c2).border = { bottom: { style: 'thick', color: { argb: C.ouro } } };
    [1, 2, 3, 4, 5, 6, 7].forEach(function (rr) { ws.getRow(rr).height = rr === 2 || rr === 3 ? 26 : 18; });
    try { if (window.V_MARCA && window.V_MARCA.jpg) { var id = wb.addImage({ base64: window.V_MARCA.jpg, extension: 'jpeg' }); ws.addImage(id, { tl: { col: 1.15, row: 1.0 }, ext: { width: 86, height: 86 } }); } } catch (e) { /* ok */ }
    var lin = 9;
    (o.textos || []).forEach(function (tx) {
      ws.mergeCells(lin, 2, lin, 6); var cel = ws.getCell(lin, 2); cel.value = { richText: [{ text: tx[0] + '  ', font: { bold: true, color: { argb: C.ouro }, size: 11 } }, { text: tx[1] || '—', font: { size: 11, color: { argb: C.tinta } } }] };
      cel.alignment = { wrapText: true, vertical: 'top' }; ws.getRow(lin).height = Math.max(20, Math.ceil(String(tx[1] || '').length / 105) * 16); lin++;
    });
    if ((o.cartoes || []).length) {
      lin++;
      o.cartoes.slice(0, 10).forEach(function (k, i) {
        var col = 2 + (i % 5), r0 = lin + Math.floor(i / 5) * 3;
        var a = ws.getCell(r0, col), b = ws.getCell(r0 + 1, col);
        a.value = k.valor; a.font = { bold: true, size: 22, color: { argb: k.tinta || C.branco } }; a.alignment = { horizontal: 'center', vertical: 'middle' };
        b.value = k.rotulo; b.font = { size: 9.5, bold: true, color: { argb: k.tinta || C.branco } }; b.alignment = { horizontal: 'center', vertical: 'top', wrapText: true };
        [a, b].forEach(function (x) { XV.preencher(x, k.cor || C.azul); x.border = { left: { style: 'thick', color: { argb: C.branco } }, right: { style: 'thick', color: { argb: C.branco } } }; });
        ws.getRow(r0).height = 40; ws.getRow(r0 + 1).height = 30;
      });
      lin += Math.ceil(Math.min(10, o.cartoes.length) / 5) * 3;
    }
    if ((o.abas || []).length) {
      lin++; var h = ws.getCell(lin, 2); h.value = 'CONTEÚDO DESTE ARQUIVO'; h.font = { bold: true, size: 10, color: { argb: C.ouro } }; lin++;
      o.abas.forEach(function (ab) {
        var c1 = ws.getCell(lin, 2); c1.value = { text: '▸ ' + ab[0], hyperlink: "#'" + ab[0] + "'!A1" }; c1.font = { bold: true, color: { argb: C.azul }, underline: true };
        ws.mergeCells(lin, 3, lin, 6); var c3 = ws.getCell(lin, 3); c3.value = ab[1] || ''; c3.font = { size: 10, color: { argb: C.cinza } }; lin++;
      });
    }
    return ws;
  };
  XV.salvar = function (wb, nome) {
    return wb.xlsx.writeBuffer().then(function (buf) { V.baixar(nome.replace(/\.xlsx?$/i, '') + '.xlsx', new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); });
  };

  /* X.excel visual (mesma assinatura). opts.modelo = planilha para preencher e importar (cabeçalho na linha 1) */
  var simples = X.excel;
  X.excelSimples = simples;
  X.excel = function (nomeArquivo, abas, opts) {
    opts = opts || {};
    return XV.carregar().then(function (ExcelJS) {
      var wb = new ExcelJS.Workbook(); wb.creator = 'VISION'; wb.created = new Date();
      abas.forEach(function (a, i) { var ls = a.linhas || []; XV.tabela(wb, a.nome || 'Planilha ' + (i + 1), (ls[0] || []).map(String), ls.slice(1), { modelo: opts.modelo, titulo: a.titulo || (abas.length > 1 ? a.nome : nomeArquivo.replace(/^VISION\s*-\s*/i, '')), cor: [C.azul, 'FFB88A4A', 'FF2F8A5F', 'FF7A4FB3'][i % 4] }); });
      return XV.salvar(wb, nomeArquivo);
    }).then(function () { V.toast('Planilha gerada.'); })
      .catch(function (e) { console.warn('Excel visual indisponível, usando o simples:', e); return simples(nomeArquivo, abas); });
  };
})();

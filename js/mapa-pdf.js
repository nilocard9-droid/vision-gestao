/* VISION — mapa da reunião em PDF (A4 paisagem, desenhado com jsPDF: texto pesquisável, baixa direto, sem janela de impressão). */
(function () {
  'use strict';
  var V = window.V, M = V.MAPA_PDF = {};
  var JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  var AZUL = [22, 76, 114], OURO = [184, 138, 74], TINTA = [16, 50, 75], CINZA = [120, 135, 147], VERDE = [31, 122, 77], BRONZE = [150, 104, 40];
  var W = 297, H = 210, MX = 12, BASE = H - 14, VAO = 6, LIN = 4.15;
  function limpar(t) { return String(t == null ? '' : t).replace(/[→←➜]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, '...').replace(/ /g, ' ').replace(/[^\x20-\xFF•–—]/g, '').trim(); }
  function nomeArq(t) { return limpar(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'reuniao'; }
  function rgb(hex) { var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || '')); return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : AZUL; }

  /* transforma o tópico em linhas já quebradas na largura do cartão */
  function linhasDe(doc, t, larg) {
    var out = [], lista = function (rot, cor, itens) {
      itens = (Array.isArray(itens) ? itens : []).map(limpar).filter(Boolean); if (!itens.length) return;
      out.push({ tipo: 'rot', texto: rot, cor: cor, alt: 5.2 });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.8);
      itens.forEach(function (x) { doc.splitTextToSize(x, larg - 11).forEach(function (l, i) { out.push({ tipo: 'item', texto: l, marca: i === 0, cor: cor, alt: LIN }); }); });
    };
    lista('DISCUSSÃO', CINZA, t.pontos); lista('DECISÕES', VERDE, t.decisoes); lista('AÇÕES', BRONZE, t.acoes);
    return out;
  }
  function titulo(doc, txt, larg) { doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); return doc.splitTextToSize(txt, larg - 8); }
  function altura(tit, ls) { return 5 + tit.length * 4.8 + ls.reduce(function (a, l) { return a + l.alt; }, 0) + 3; }

  function cabecalho(doc, r, primeira) {
    try { doc.addImage(window.V_MARCA.jpg, 'JPEG', MX, 8, 14, 14); } catch (e) { /* sem marca */ }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor.apply(doc, OURO); doc.text('VISION · MAPA DA REUNIÃO' + (primeira ? '' : ' (continuação)'), MX + 18, 12);
    doc.setFontSize(14); doc.setTextColor.apply(doc, TINTA); doc.text(doc.splitTextToSize(limpar(r.titulo), 240)[0] || '', MX + 18, 18);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.8); doc.setTextColor.apply(doc, CINZA);
    doc.text(doc.splitTextToSize(limpar([V.S.org.nome, V.dataHora(r.data), r.local, r.projetoId ? 'Projeto: ' + ((V.projeto(r.projetoId) || {}).nome || '') : ''].filter(Boolean).join(' · ')), 250)[0] || '', MX + 18, 22.6);
    doc.setDrawColor.apply(doc, OURO); doc.setLineWidth(0.7); doc.line(MX, 25.5, W - MX, 25.5);
  }
  function raiz(doc, r) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
    var ls = doc.splitTextToSize(limpar(r.titulo), 120).slice(0, 2), l = Math.min(140, Math.max(60, Math.max.apply(null, ls.map(function (x) { return doc.getTextWidth(x); })) + 16)), a = 6 + ls.length * 5;
    doc.setFillColor.apply(doc, AZUL); doc.roundedRect((W - l) / 2, 29, l, a, a / 2, a / 2, 'F'); doc.setTextColor(255, 255, 255);
    ls.forEach(function (x, i) { doc.text(x, W / 2, 34.6 + i * 5, { align: 'center' }); });
    return 29 + a;
  }
  function cartao(doc, x, y, larg, tit, ls, cor, deCima) {
    var h = altura(tit, ls), yy;
    if (deCima) { doc.setDrawColor.apply(doc, OURO); doc.setLineWidth(0.5); doc.line(x + larg / 2, y - deCima, x + larg / 2, y); }
    doc.setFillColor(250, 252, 254); doc.setDrawColor(198, 211, 223); doc.setLineWidth(0.25); doc.roundedRect(x, y, larg, h, 2, 2, 'FD');
    doc.setFillColor.apply(doc, cor); doc.rect(x, y, larg, 1.4, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor.apply(doc, TINTA);
    yy = y + 6.4; tit.forEach(function (t) { doc.text(t, x + 4, yy); yy += 4.8; });
    ls.forEach(function (l) {
      if (l.tipo === 'rot') { doc.setFont('helvetica', 'bold'); doc.setFontSize(7.4); doc.setTextColor.apply(doc, l.cor); doc.text(l.texto, x + 4, yy + 1); }
      else {
        if (l.marca) { doc.setFillColor.apply(doc, l.cor); doc.circle(x + 5.4, yy - 1.1, 0.6, 'F'); }
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8.8); doc.setTextColor.apply(doc, TINTA); doc.text(l.texto, x + 7.6, yy);
      }
      yy += l.alt;
    });
    return h;
  }

  M.gerar = function (r) {
    return V.carregarScript(JSPDF).then(function () {
      var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
      var mapa = (r.mapa || []).filter(function (t) { return t && limpar(t.topico); }), n = Math.min(3, Math.max(1, mapa.length)), larg = (W - 2 * MX - VAO * (n - 1)) / n, cols, topo;
      function pagina(primeira) {
        if (!primeira) doc.addPage();
        cabecalho(doc, r, primeira); topo = 33;
        if (primeira) {
          var f = raiz(doc, r); doc.setDrawColor.apply(doc, OURO); doc.setLineWidth(0.5); doc.line(W / 2, f, W / 2, f + 5);
          if (n > 1) doc.line(MX + larg / 2, f + 5, W - MX - larg / 2, f + 5); topo = f + 9;
        }
        cols = []; for (var i = 0; i < n; i++) cols.push({ y: topo, vazia: true, primeira: primeira });
      }
      pagina(true);
      mapa.forEach(function (t, k) {
        var cor = rgb(V.cores[k % V.cores.length]), ls = linhasDe(doc, t, larg), cont = false;
        do {
          var tit = titulo(doc, (k + 1) + '. ' + limpar(t.topico) + (cont ? ' (continuação)' : ''), larg);
          var i = cols.reduce(function (m, c, j) { return c.y < cols[m].y - 0.01 ? j : m; }, 0), c = cols[i], livre = BASE - c.y, total = altura(tit, ls), cabe;
          if (total > livre && !c.vazia && (total <= BASE - 33 || livre < 45)) { pagina(false); i = 0; c = cols[0]; livre = BASE - c.y; }
          cabe = ls.length;
          if (total > livre) { // cartão maior que o espaço: divide e continua
            var acum = altura(tit, []); cabe = 0;
            while (cabe < ls.length && acum + ls[cabe].alt <= livre) { acum += ls[cabe].alt; cabe++; }
            if (cabe > 0 && cabe < ls.length && ls[cabe - 1].tipo === 'rot') cabe--;
            if (cabe < 1) { if (c.vazia) cabe = 1; else { pagina(false); continue; } }
          }
          var parte = ls.slice(0, cabe); ls = ls.slice(cabe);
          var h = cartao(doc, MX + i * (larg + VAO), c.y, larg, tit, parte, cor, c.vazia ? (c.primeira ? 4 : 0) : 4);
          c.y += h + 4; c.vazia = false; cont = true;
        } while (ls.length);
      });
      var tot = doc.getNumberOfPages();
      for (var p = 1; p <= tot; p++) {
        doc.setPage(p); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.8); doc.setTextColor.apply(doc, CINZA);
        doc.text(limpar((V.S.org.nome || '') + ' · VISION — Gestão Estratégica · emitido em ' + V.dataHora(new Date().toISOString()) + (V.eu ? ' por ' + V.eu.nome : '')), MX, H - 6);
        doc.text(p + '/' + tot, W - MX, H - 6, { align: 'right' });
      }
      return V.X.pdfPronto(doc, 'Mapa ' + r.titulo, tot);
    });
  };
  M.baixar = function (r) {
    if (!r.mapa || !r.mapa.length) { V.toast('Esta reunião ainda não tem mapa. Gere a ATA com IA.'); return Promise.resolve(); }
    V.toast('Gerando o PDF do mapa…');
    return M.gerar(r).then(function (d) { V.baixar(d.nome, d.blob); V.registrar('Mapa da reunião em PDF', r.titulo); V.toast('Mapa em PDF baixado.'); }).catch(function (e) { V.toast('Não consegui gerar o PDF: ' + e.message); });
  };
})();

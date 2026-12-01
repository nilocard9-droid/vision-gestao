/* VISION — PDF e e-mail de tudo que é gerado.
   X.docPdf transforma o HTML dos relatórios (títulos, textos, listas, tabelas, imagens) em um PDF de verdade, que baixa direto e pode ir anexado.
   X.saida(el, o) liga os botões "PDF" e "E-mail" de qualquer conteúdo. */
(function () {
  'use strict';
  var V = window.V, X = V.X, esc = V.esc, ic = V.ic;
  var JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  var AUTOTABLE = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js';
  var AZUL = [22, 76, 114], OURO = [184, 138, 74], TINTA = [16, 50, 75], CINZA = [120, 135, 147];
  var TROCAS = [[/🟢|🟩/g, '[verde]'], [/🟡|🟨|🟠/g, '[amarelo]'], [/🔴|🟥/g, '[vermelho]'], [/✅|✔️?|☑️?/g, '[ok] '], [/❌|✖️?/g, '[x] '], [/⚠️?/g, '[atenção] '], [/☐/g, '[ ] '], [/[→➜➔⇒]/g, '->'], [/←/g, '<-'], [/≥/g, '>='], [/≤/g, '<='], [/≠/g, '<>'], [/[“”„]/g, '"'], [/[‘’]/g, "'"], [/…/g, '...'], [/[‐-‒−]/g, '-'], [/[▪●◦‣∙]/g, '•'], [/[   ]/g, ' ']];
  function limpar(t) { t = String(t == null ? '' : t); TROCAS.forEach(function (x) { t = t.replace(x[0], x[1]); }); return t.replace(/[^\n\x20-\x7E\xA1-\xFF•–—]/g, ''); }
  function nomeArq(t) { return limpar(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'VISION'; }
  function carregar() { return V.carregarScript(JSPDF).then(function () { return V.carregarScript(AUTOTABLE); }); }

  /* svg → PNG (dataURL), para gráficos e fluxogramas entrarem no PDF */
  X.svgDataUrl = function (svg) {
    return new Promise(function (ok, erro) {
      if (!svg) { erro(new Error('sem imagem')); return; }
      svg = String(svg); if (svg.indexOf('xmlns=') < 0) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
      var vb = /viewBox="\s*[-\d.]+[ ,]+[-\d.]+[ ,]+([\d.]+)[ ,]+([\d.]+)"/.exec(svg), w = vb ? +vb[1] : 900, h = vb ? +vb[2] : 500, img = new Image();
      svg = svg.replace(/<svg([^>]*)>/, function (m, a) { return '<svg' + a.replace(/\s(width|height)="[^"]*"/g, '') + ' width="' + w + '" height="' + h + '">'; });
      img.onerror = function () { erro(new Error('não consegui desenhar a imagem')); };
      img.onload = function () {
        try {
          var k = Math.min(2.2, 1700 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
          var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.9));
        } catch (e) { erro(e); }
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  };
  function logoInstituicao() {
    return new Promise(function (ok) {
      var img = new Image(), fim = function (v) { ok(v); };
      img.onerror = function () { fim(null); };
      img.onload = function () { try { var h = 120, w = Math.round(img.width / img.height * h), c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h); fim({ url: c.toDataURL('image/jpeg', 0.9), p: w / h }); } catch (e) { fim(null); } };
      img.src = V.S.org.logo || 'img/logo-uhsf.png'; setTimeout(function () { fim(null); }, 2500);
    });
  }

  X.docPdf = function (titulo, subtitulo, html, opts) {
    opts = opts || {};
    return Promise.all([carregar(), logoInstituicao(), Promise.resolve(typeof html === 'function' ? html() : html)]).then(function (pr) {
      var logo = pr[1], dom = new DOMParser().parseFromString('<body>' + pr[2] + '</body>', 'text/html').body;
      var largo = opts.paisagem || Array.prototype.some.call(dom.querySelectorAll('table'), function (t) { return t.rows[0] && t.rows[0].cells.length > 6; });
      var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: largo ? 'landscape' : 'portrait' }), W = largo ? 297 : 210, H = largo ? 210 : 297, MX = 14, LARG = W - 2 * MX, FUNDO = H - 16, y;
      function cab() {
        try { doc.addImage(window.V_MARCA.jpg, 'JPEG', MX, 9, 16, 16); } catch (e) { /* sem marca */ }
        var dir = 0; if (logo) { var lh = 13, lw = Math.min(42, lh * logo.p); lh = lw / logo.p; try { doc.addImage(logo.url, 'JPEG', W - MX - lw, 10 + (13 - lh) / 2, lw, lh); dir = lw + 4; } catch (e) { dir = 0; } }
        doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor.apply(doc, TINTA);
        var tl = doc.splitTextToSize(limpar(titulo), LARG - 20 - dir).slice(0, 2); if (tl.length > 1) doc.setFontSize(12.5), tl = doc.splitTextToSize(limpar(titulo), LARG - 20 - dir).slice(0, 2);
        var ty = tl.length > 1 ? 13 : 16; tl.forEach(function (l, i) { doc.text(l, MX + 20, ty + i * 5.4); });
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor.apply(doc, CINZA); doc.text(doc.splitTextToSize(limpar(subtitulo || V.S.org.nome || ''), LARG - 20 - dir)[0] || '', MX + 20, 23.5);
        doc.setDrawColor.apply(doc, OURO); doc.setLineWidth(0.7); doc.line(MX, 28, W - MX, 28); doc.setLineWidth(0.25); doc.line(MX, 29.3, W - MX, 29.3); y = 37;
      }
      if (opts.capa) {
        try { doc.addImage(window.V_MARCA.jpg, 'JPEG', W / 2 - 20, H * 0.2, 40, 40); } catch (e) { /* sem marca */ }
        doc.setFont('helvetica', 'bold'); doc.setFontSize(24); doc.setTextColor.apply(doc, TINTA); var lc = doc.splitTextToSize(limpar(titulo), LARG - 20), yc = H * 0.2 + 62; lc.forEach(function (l, i) { doc.text(l, W / 2, yc + i * 10, { align: 'center' }); }); yc += lc.length * 10;
        doc.setDrawColor.apply(doc, OURO); doc.setLineWidth(0.8); doc.line(W / 2 - 25, yc, W / 2 + 25, yc); doc.setFont('helvetica', 'normal'); doc.setFontSize(12); doc.setTextColor.apply(doc, CINZA); doc.splitTextToSize(limpar(subtitulo || ''), LARG - 30).forEach(function (l, i) { doc.text(l, W / 2, yc + 10 + i * 6, { align: 'center' }); });
        if (logo) { var lw2 = Math.min(60, 20 * logo.p), lh2 = lw2 / logo.p; try { doc.addImage(logo.url, 'JPEG', W / 2 - lw2 / 2, H - 60, lw2, lh2); } catch (e) { /* ok */ } } doc.setFontSize(10); doc.text(limpar((V.S.org.nome || '') + ' · ' + V.data(V.iso())), W / 2, H - 28, { align: 'center' }); doc.addPage();
      }
      cab();
      function espaco(h) { if (y + h > FUNDO) { doc.addPage(); y = 18; } }
      /* texto com negrito e itálico, quebrado por palavra */
      function trechos(no, est, out) {
        Array.prototype.forEach.call(no.childNodes, function (n) {
          if (n.nodeType === 3) out.push({ t: limpar(n.nodeValue.replace(/\s+/g, ' ')), b: est.b, i: est.i });
          else if (n.nodeType === 1) {
            var tg = n.tagName.toLowerCase(); if (tg === 'br') { out.push({ t: '\n' }); return; }
            if (/^(ul|ol|table|pre|img)$/.test(tg)) return;
            trechos(n, { b: est.b || /^(b|strong|th)$/.test(tg), i: est.i || /^(i|em)$/.test(tg) }, out);
          }
        });
        return out;
      }
      function rico(runs, x, larg, tam, alt, cor) {
        var palavras = [], linha = [], wl = 0;
        runs.forEach(function (r) { r.t.split(/(\n|\s+)/).forEach(function (p) { if (p === '') return; palavras.push({ t: /^\s+$/.test(p) && p !== '\n' ? ' ' : p, b: r.b, i: r.i }); }); });
        function fonte(p) { doc.setFont('helvetica', p.b ? (p.i ? 'bolditalic' : 'bold') : p.i ? 'italic' : 'normal'); doc.setFontSize(tam); }
        function descarrega() {
          while (linha.length && linha[linha.length - 1].t === ' ') linha.pop();
          espaco(alt); doc.setTextColor.apply(doc, cor); var cx = x; linha.forEach(function (p) { fonte(p); doc.text(p.t, cx, y); cx += p.w; }); y += alt; linha = []; wl = 0;
        }
        palavras.forEach(function (p) {
          if (p.t === '\n') { descarrega(); return; }
          fonte(p); p.w = doc.getTextWidth(p.t);
          if (p.t === ' ' && !linha.length) return;
          if (wl + p.w > larg && linha.length) { descarrega(); if (p.t === ' ') return; }
          while (p.w > larg) { var n = p.t.length; fonte(p); while (n > 1 && doc.getTextWidth(p.t.slice(0, n)) > larg) n--; linha.push({ t: p.t.slice(0, n), b: p.b, i: p.i, w: doc.getTextWidth(p.t.slice(0, n)) }); descarrega(); p = { t: p.t.slice(n), b: p.b, i: p.i }; fonte(p); p.w = doc.getTextWidth(p.t); }
          if (p.t) { linha.push(p); wl += p.w; }
        });
        if (linha.length) descarrega();
      }
      function lista(no, nivel) {
        var n = 0, num = no.tagName === 'OL', x = MX + nivel * 6;
        Array.prototype.forEach.call(no.children, function (li) {
          if (li.tagName !== 'LI') return; n++; espaco(5); doc.setFont('helvetica', num ? 'bold' : 'normal'); doc.setFontSize(10); doc.setTextColor.apply(doc, OURO); doc.text(num ? n + '.' : '•', x + 1, y);
          rico(trechos(li, {}, []), x + 7, LARG - nivel * 6 - 7, 10, 4.9, TINTA);
          Array.prototype.forEach.call(li.children, function (f) { if (/^(UL|OL)$/.test(f.tagName)) lista(f, nivel + 1); });
        });
        if (!nivel) y += 2;
      }
      function celula(c) { return limpar(trechos(c, {}, []).map(function (r) { return r.t; }).join('')).trim(); }
      function tabela(t) {
        var linhas = Array.prototype.map.call(t.rows, function (r) { return Array.prototype.map.call(r.cells, celula); }); if (!linhas.length) return;
        var temCab = t.rows[0].cells[0] && t.rows[0].cells[0].tagName === 'TH';
        espaco(16);
        doc.autoTable({ startY: y - 2, head: temCab ? [linhas[0]] : [], body: temCab ? linhas.slice(1) : linhas, margin: { left: MX, right: MX, top: 16, bottom: 18 }, styles: { font: 'helvetica', fontSize: linhas[0].length > 7 ? 7.6 : 8.6, cellPadding: 1.8, textColor: TINTA, lineColor: [198, 211, 223], lineWidth: 0.1, valign: 'top', overflow: 'linebreak' }, headStyles: { fillColor: AZUL, textColor: 255, fontStyle: 'bold' }, alternateRowStyles: { fillColor: [245, 248, 251] }, rowPageBreak: 'auto' });
        y = doc.lastAutoTable.finalY + 7;
      }
      function imagem(n) {
        var src = n.getAttribute('src') || ''; if (!/^data:image\/(png|jpe?g)/.test(src)) return;
        var p; try { p = doc.getImageProperties(src); } catch (e) { return; }
        var w = Math.min(LARG, Math.max(70, p.width * 0.12)), h = w * p.height / p.width, max = FUNDO - 20; if (h > max) { h = max; w = h * p.width / p.height; }
        espaco(h + 2); doc.addImage(src, /png/.test(src.slice(0, 22)) ? 'PNG' : 'JPEG', MX + (LARG - w) / 2, y - 3, w, h, undefined, 'FAST'); y += h + 3;
      }
      function bloco(no) {
        Array.prototype.forEach.call(no.childNodes, function (n) {
          if (n.nodeType === 3) { if (n.nodeValue.trim()) { rico([{ t: limpar(n.nodeValue.replace(/\s+/g, ' ')) }], MX, LARG, 10, 4.9, TINTA); y += 1.5; } return; }
          if (n.nodeType !== 1) return; var tg = n.tagName;
          if (/^(SCRIPT|STYLE|IFRAME|OBJECT|SVG)$/i.test(tg)) return;
          if (/^H[1-4]$/.test(tg)) {
            var k = +tg[1], tam = [0, 15, 12.5, 11, 10.3][k]; espaco(k < 3 ? 18 : 13); y += k < 3 ? 3 : 1.5; rico(trechos(n, { b: true }, []), MX, LARG, tam, tam * 0.46, k === 1 ? TINTA : AZUL);
            if (k < 3) { doc.setDrawColor.apply(doc, OURO); doc.setLineWidth(0.4); doc.line(MX, y - 2.6, MX + 22, y - 2.6); y += 2.4; } else y += 0.6;
          } else if (tg === 'UL' || tg === 'OL') lista(n, 0);
          else if (tg === 'TABLE') tabela(n);
          else if (tg === 'IMG') imagem(n);
          else if (tg === 'HR') { espaco(6); doc.setDrawColor.apply(doc, OURO); doc.setLineWidth(0.3); doc.line(MX, y - 1, W - MX, y - 1); y += 4; }
          else if (tg === 'PRE') { doc.setFont('courier', 'normal'); doc.setFontSize(8.5); doc.setTextColor.apply(doc, TINTA); limpar(n.textContent).split('\n').forEach(function (l) { doc.setFont('courier', 'normal'); doc.setFontSize(8.5); (doc.splitTextToSize(l || ' ', LARG) || []).forEach(function (q) { espaco(4.2); doc.text(q, MX, y); y += 4.2; }); }); y += 2; }
          else if (tg === 'BLOCKQUOTE') { var y0 = y, pg = doc.getNumberOfPages(); rico(trechos(n, { i: true }, []), MX + 5, LARG - 5, 10, 4.9, CINZA); if (pg === doc.getNumberOfPages()) { doc.setDrawColor.apply(doc, OURO); doc.setLineWidth(0.8); doc.line(MX + 1, y0 - 3.6, MX + 1, y - 4); } y += 2; }
          else if (n.classList && n.classList.contains('ass')) {
            var col = (LARG - 14) / 2; y += 12; Array.prototype.forEach.call(n.children, function (a, i) { if (i % 2 === 0) { if (i) y += 16; espaco(16); } var ax = MX + (i % 2) * (col + 14); doc.setDrawColor.apply(doc, TINTA); doc.setLineWidth(0.25); doc.line(ax, y, ax + col, y); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor.apply(doc, TINTA); doc.text(limpar(a.textContent), ax + col / 2, y + 4.5, { align: 'center' }); }); y += 10;
          } else if (n.querySelector('p,ul,ol,table,img,h1,h2,h3,h4,pre,blockquote,div')) bloco(n);
          else { var rs = trechos(n, { b: /^(B|STRONG)$/.test(tg) }, []); if (rs.some(function (r) { return r.t.trim(); })) { rico(rs, MX, LARG, 10, 4.9, TINTA); y += 2; } }
        });
      }
      bloco(dom);
      var tot = doc.getNumberOfPages();
      for (var i = 1; i <= tot; i++) {
        doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor.apply(doc, CINZA);
        doc.text(limpar((V.S.org.nome || '') + ' · VISION — Gestão Estratégica · emitido em ' + V.dataHora(new Date().toISOString()) + (V.eu ? ' por ' + V.eu.nome : '')), MX, H - 7); doc.text(i + '/' + tot, W - MX, H - 7, { align: 'right' });
      }
      return X.pdfPronto(doc, opts.nome || titulo, tot);
    });
  };
  X.pdfPronto = function (doc, nome, paginas) {
    var uri = doc.output('datauristring').replace(/^data:application\/pdf;filename=[^;]+;/, 'data:application/pdf;');
    return { nome: nomeArq(nome) + '.pdf', dataUrl: uri, blob: doc.output('blob'), tamanho: Math.round(uri.length * 0.75), paginas: paginas };
  };

  /* PDF que baixa direto; sem internet para carregar o gerador, cai na impressão do navegador */
  var imprimir = X.pdf;
  X.pdfImpressao = imprimir;
  X.pdf = function (titulo, subtitulo, html, opts) {
    V.toast('Gerando PDF…');
    return X.docPdf(titulo, subtitulo, html, opts).then(function (d) { V.baixar(d.nome, d.blob); V.registrar('PDF gerado', titulo); V.toast('PDF baixado.'); })
      .catch(function (e) { console.warn(e); return Promise.resolve(typeof html === 'function' ? html() : html).then(function (h) { imprimir(titulo, subtitulo, h); }); });
  };

  /* abre a janela de e-mail com o PDF já anexado */
  X.mandarPdf = function (o) {
    V.toast('Preparando o PDF…');
    return Promise.resolve(o.gerar ? o.gerar() : X.docPdf(o.titulo, o.subtitulo, o.html, o.opts)).then(function (pdf) {
      var texto = Promise.resolve(typeof o.html === 'function' ? o.html() : o.html || '').then(function (h) { return new DOMParser().parseFromString(String(h), 'text/html').body.textContent; });
      return texto.then(function (t) { return V.LGPD.conferirTexto(t + ' ' + (o.corpo || '')); }).then(function (ok) {
        if (!ok) return;
        X.janelaEmail({ para: o.para || [], cc: [], assunto: '[VISION] ' + o.titulo, corpo: o.corpo || 'Olá,\n\nSegue em anexo: ' + o.titulo + '.\n\n' + (V.S.config.cobranca.assinatura || (V.eu.nome + (V.eu.cargo ? '\n' + V.eu.cargo : '') + '\n' + (V.S.org.nome || ''))) },
          function (m, canal) { V.registrar('E-mail com PDF', o.titulo + ' (' + canal + ')'); if (o.aoEnviar) o.aoEnviar(m, canal); }, pdf);
      });
    }).catch(function (e) { V.toast('Não consegui gerar o PDF: ' + e.message); });
  };
  /* botões padrão. sm = pequenos */
  X.botoesSaida = function (cls) { cls = cls == null ? 'sm' : cls; return '<button class="btn ' + cls + '" data-x-pdf title="Baixar em PDF">' + ic('pdf', 'ic-sm') + 'PDF</button><button class="btn ' + cls + '" data-x-mail title="Enviar por e-mail com o PDF">' + ic('email', 'ic-sm') + 'E-mail</button>'; };
  /* o: { titulo, subtitulo, html (texto ou função), opts, gerar (opcional, devolve o pdf), para, corpo } — pode ser função */
  X.saida = function (el, o) {
    var pega = function () { return typeof o === 'function' ? o() : o; }, p = el.querySelector('[data-x-pdf]'), m = el.querySelector('[data-x-mail]');
    var ocupa = function (b, f) { b.disabled = true; Promise.resolve(f()).then(function () { b.disabled = false; }, function () { b.disabled = false; }); };
    if (p) p.onclick = function () { ocupa(p, function () { var x = pega(); if (!x) return; if (!x.gerar) return X.pdf(x.titulo, x.subtitulo, x.html, x.opts); V.toast('Gerando PDF…'); return x.gerar().then(function (d) { V.baixar(d.nome, d.blob); V.registrar('PDF gerado', x.titulo); V.toast('PDF baixado.'); }).catch(function (e) { V.toast('Não consegui gerar o PDF: ' + e.message); }); }); };
    if (m) m.onclick = function () { ocupa(m, function () { var x = pega(); if (x) return X.mandarPdf(x); }); };
  };

  /* documento formatado: sumário, numeração de seções, quadro de controle e assinaturas */
  X.formatarDoc = function (j) {
    var dom = new DOMParser().parseFromString('<body>' + V.md(j.markdown || '') + '</body>', 'text/html').body, vazio = ' ';
    var hs = Array.prototype.slice.call(dom.querySelectorAll('h1,h2,h3')), base = Math.min.apply(null, hs.map(function (h) { return +h.tagName[1]; }).concat([3]));
    var norm = function (t) { return String(t || '').trim().toLowerCase(); };
    if (hs[0] && hs[0].tagName === 'H1' && (norm(hs[0].textContent) === norm(j.titulo) || hs.filter(function (h) { return h.tagName === 'H1'; }).length === 1)) { if (norm(hs[0].textContent) === norm(j.titulo)) hs[0].remove(); hs.shift(); base = Math.min.apply(null, hs.map(function (h) { return +h.tagName[1]; }).concat([3])); }
    if (j.numerar) { var c = [0, 0, 0]; hs.forEach(function (h) { var n = Math.min(2, +h.tagName[1] - base); c[n]++; for (var k = n + 1; k < 3; k++) c[k] = 0; if (!/^\s*\d+(\.\d+)*[.)]?\s/.test(h.textContent)) h.textContent = c.slice(0, n + 1).map(function (x) { return x || 1; }).join('.') + (n ? ' ' : '. ') + h.textContent; else h.textContent = h.textContent; }); }
    var pre = '';
    if (j.controle) { var ct = typeof j.controle === 'object' ? j.controle : {}; pre += X.tabelaHtml([['Código', 'Versão', 'Data', 'Elaboração', 'Aprovação', 'Próxima revisão'], [ct.codigo || 'a definir', ct.versao || 'a definir', ct.data || V.data(V.iso()), ct.elaboracao || 'a definir', ct.aprovacao || 'a definir', ct.revisao || 'a definir']]); }
    if (j.sumario && hs.length > 2) pre += '<h3>Sumário</h3><ul>' + hs.filter(function (h) { return +h.tagName[1] - base < 2; }).map(function (h) { return '<li>' + (+h.tagName[1] > base ? '&nbsp;&nbsp;' : '') + esc(h.textContent) + '</li>'; }).join('') + '</ul><hr>';
    var ass = [].concat(j.assinaturas || []).map(function (a) { return String(a || '').trim() || vazio; }).slice(0, 8);
    return pre + dom.innerHTML + (ass.length ? '<div class="ass">' + ass.map(function (a) { return '<div>' + esc(a) + '</div>'; }).join('') + '</div>' : '');
  };
  /* relatório do painel, com os números já calculados */
  X.htmlPainel = function () {
    var i = JSON.parse(V.IA.contexto({ limite: 0 })).indicadores, g = i.geral;
    var lin = function (x) { return [x.total, x.abertas, x.atrasadas, x.vencendo, x.sem_atualizacao, x.concluidas]; }, cab = ['Total', 'Abertas', 'Atrasadas', 'Vencendo', 'Sem atualização', 'Concluídas'];
    return '<h2>Visão geral</h2>' + X.tabelaHtml([cab, lin(g)]) + (i.por_projeto.length ? '<h2>Por projeto</h2>' + X.tabelaHtml([['Projeto', 'Progresso'].concat(cab)].concat(i.por_projeto.map(function (p) { return [p.projeto, p.progresso + '%'].concat(lin(p)); }))) : '') +
      (i.por_pessoa.length ? '<h2>Por responsável</h2>' + X.tabelaHtml([['Responsável'].concat(cab)].concat(i.por_pessoa.map(function (p) { return [p.pessoa].concat(lin(p)); }))) : '') +
      (function () { var at = V.tarefasVisiveis().filter(V.pendente); return at.length ? '<h2>Ações atrasadas</h2>' + X.tabelaHtml([['Ação', 'Projeto', 'Responsável', 'Prazo']].concat(at.map(function (t) { return [t.titulo, (V.projeto(t.projetoId) || {}).nome || '—', V.nome(t.responsavelId), V.data(t.prazo)]; }))) : ''; })();
  };
})();

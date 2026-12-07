/* VISION — exportação: Excel (.xlsx), PDF (impressão com timbre), Word (.doc), fluxogramas (Mermaid) e e-mail. */
(function () {
  'use strict';
  var V = window.V, esc = V.esc;
  var X = V.X = {};
  var CDN = {
    xlsx: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
    mermaid: 'https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js',
    mammoth: 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js',
    pdfjs: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
    pdfjsWorker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'
  };
  X.CDN = CDN;

  /* ----- Excel: abas = [{ nome, linhas: [[...], ...] }] (primeira linha = cabeçalho) ----- */
  X.excel = function (nomeArquivo, abas) {
    return V.carregarScript(CDN.xlsx).then(function () {
      var wb = XLSX.utils.book_new();
      abas.forEach(function (a) {
        var ws = XLSX.utils.aoa_to_sheet(a.linhas);
        ws['!cols'] = (a.linhas[0] || []).map(function (_, c) { var m = 10; a.linhas.forEach(function (l) { m = Math.max(m, String(l[c] == null ? '' : l[c]).length); }); return { wch: Math.min(60, m + 2) }; });
        if (a.linhas.length > 1) ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: a.linhas.length - 1, c: (a.linhas[0] || []).length - 1 } }) };
        XLSX.utils.book_append_sheet(wb, ws, String(a.nome || 'Planilha').replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));
      });
      XLSX.writeFile(wb, nomeArquivo.replace(/\.xlsx?$/i, '') + '.xlsx');
      V.toast('Planilha gerada.');
    }).catch(function () {
      // sem internet: gera planilha compatível com Excel (HTML)
      var html = abas.map(function (a) { return '<h3>' + esc(a.nome) + '</h3><table border="1">' + a.linhas.map(function (l, i) { return '<tr>' + l.map(function (c) { return (i ? '<td>' : '<th>') + esc(c) + (i ? '</td>' : '</th>'); }).join('') + '</tr>'; }).join('') + '</table>'; }).join('<br>');
      V.baixar(nomeArquivo.replace(/\.xlsx?$/i, '') + '.xls', '﻿<html><head><meta charset="utf-8"></head><body>' + html + '</body></html>', 'application/vnd.ms-excel');
      V.toast('Sem internet: planilha gerada em formato compatível (.xls).');
    });
  };
  X.tarefasParaLinhas = function (lista) {
    var cab = ['Ação', 'Projeto', 'Responsável', 'Status', 'Situação', 'Prioridade', 'Início', 'Prazo', 'Progresso (%)', 'O quê', 'Por quê', 'Onde', 'Quando', 'Quem', 'Como', 'Quanto custa', 'Última atualização'];
    return [cab].concat(lista.map(function (t) {
      var w = t.w5h2 || {}, a = (t.atualizacoes || [])[0];
      return [t.titulo, (V.projeto(t.projetoId) || {}).nome || '', V.nome(t.responsavelId), V.statusNome(t.status), V.situacao(t).nome, V.prioNome(t.prioridade), t.inicio || '', t.prazo || '', t.progresso || 0,
        w.what || '', w.why || '', w.where || '', w.when || '', w.who || '', w.how || '', w.howMuch || '', a ? V.dataHora(a.em) + ' — ' + a.texto : ''];
    }));
  };

  /* ----- documento com timbre (PDF pela impressão do navegador, ou Word) ----- */
  function timbre(titulo, subtitulo, corpoHtml) {
    var base = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
    var logoInst = V.S.org.logo || (base + 'img/logo-uhsf.png');
    return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + esc(titulo) + '</title><style>' +
      '@page{size:A4;margin:18mm 16mm}body{font:11.5pt/1.55 "Segoe UI",Arial,sans-serif;color:#10324B;margin:0}' +
      'header{display:flex;align-items:center;gap:14px;border-bottom:2px solid #B88A4A;padding-bottom:10px;margin-bottom:6px}header img{height:58px}header .t{flex:1}' +
      'header h1{font:600 19pt/1.2 Georgia,serif;margin:0}header p{margin:2px 0 0;color:#8C6431;font-style:italic}.fil{height:1px;background:#B88A4A;margin:0 0 16px}' +
      'h2{font:600 14pt Georgia,serif;border-bottom:1px solid #DFE6EE;padding-bottom:3px;margin:18px 0 8px}h3{font:600 12pt Georgia,serif;margin:12px 0 6px}' +
      'table{width:100%;border-collapse:collapse;margin:6px 0 12px;font-size:10pt}th,td{border:1px solid #C6D3DF;padding:5px 7px;text-align:left;vertical-align:top}th{background:#EAF0F5;color:#8C6431}' +
      'footer{margin-top:28px;border-top:1px solid #DFE6EE;padding-top:6px;font-size:9pt;color:#788793;display:flex;justify-content:space-between}svg{max-width:100%;height:auto}' +
      '.ass{display:grid;grid-template-columns:1fr 1fr;gap:30px 40px;margin-top:40px}.ass div{border-top:1px solid #10324B;padding-top:4px;text-align:center;font-size:10pt}' +
      '</style></head><body><header><img src="' + base + 'img/logo-vision.png" alt="VISION"><div class="t"><h1>' + esc(titulo) + '</h1><p>' + esc(subtitulo || '') + '</p></div><img src="' + logoInst + '" alt=""></header><div class="fil"></div>' +
      corpoHtml + '<footer><span>' + esc(V.S.org.nome || '') + ' · VISION — Gestão Estratégica</span><span>Emitido em ' + V.dataHora(new Date().toISOString()) + (V.eu ? ' por ' + esc(V.eu.nome) : '') + '</span></footer></body></html>';
  }
  X.pdf = function (titulo, subtitulo, corpoHtml) {
    var w = window.open('', '_blank');
    if (!w) { V.toast('Permita pop-ups para gerar o PDF.'); return; }
    w.document.open(); w.document.write(timbre(titulo, subtitulo, corpoHtml) + '<script>window.onload=function(){setTimeout(function(){window.print()},350)}<\/script>'); w.document.close();
    V.toast('Escolha "Salvar como PDF" na janela de impressão.');
  };
  X.word = function (nome, titulo, subtitulo, corpoHtml) {
    V.baixar(nome.replace(/\.docx?$/i, '') + '.doc', '﻿' + timbre(titulo, subtitulo, corpoHtml).replace('<html lang="pt-BR">', '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="pt-BR">'), 'application/msword');
    V.toast('Documento Word gerado.');
  };
  X.tabelaHtml = function (linhas) {
    return '<table><thead><tr>' + linhas[0].map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      linhas.slice(1).map(function (l) { return '<tr>' + l.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  };

  /* ----- fluxogramas (Mermaid, carregado sob demanda) ----- */
  var mermaidPronto;
  X.mermaid = function (codigo, el) {
    mermaidPronto = mermaidPronto || V.carregarScript(CDN.mermaid).then(function () {
      window.mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'base', fontFamily: 'Segoe UI, sans-serif',
        themeVariables: { primaryColor: '#EAF0F5', primaryBorderColor: '#164C72', primaryTextColor: '#10324B', lineColor: '#B88A4A', secondaryColor: '#FBF3E4', tertiaryColor: '#FFFFFF', fontSize: '14px' } });
    });
    return mermaidPronto.then(function () { return window.mermaid.render('mm' + V.uid(), codigo); }).then(function (r) { if (el) el.innerHTML = r.svg; return r.svg; })
      .catch(function (e) { if (el) el.innerHTML = '<div class="notice bad">' + V.ic('alerta') + '<div>Não foi possível desenhar o fluxograma: ' + esc(e.message || e) + '</div></div><pre>' + esc(codigo) + '</pre>'; throw e; });
  };
  X.baixarSvg = function (nome, svg) { V.baixar(nome + '.svg', svg, 'image/svg+xml'); };
  X.svgParaPng = function (nome, svg) {
    var img = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    img.onload = function () {
      var esc2 = 2, c = document.createElement('canvas'); c.width = (img.width || 900) * esc2; c.height = (img.height || 600) * esc2;
      var ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(function (b) { V.baixar(nome + '.png', b); }); URL.revokeObjectURL(url);
    };
    img.onerror = function () { V.baixar(nome + '.svg', svg, 'image/svg+xml'); };
    img.src = url;
  };

  /* ----- e-mail: abre o programa de e-mail com a mensagem pronta ----- */
  X.email = function (msg) {
    /* msg = { para, cc, assunto, corpo } */
    var para = [].concat(msg.para || []).filter(Boolean).join(','), cc = [].concat(msg.cc || []).filter(Boolean).join(',');
    var q = function (o) { return Object.keys(o).filter(function (k) { return o[k]; }).map(function (k) { return k + '=' + encodeURIComponent(o[k]); }).join('&'); };
    return {
      mailto: 'mailto:' + encodeURIComponent(para).replace(/%2C/g, ',') + '?' + q({ cc: cc, subject: msg.assunto, body: msg.corpo }),
      gmail: 'https://mail.google.com/mail/?view=cm&fs=1&' + q({ to: para, cc: cc, su: msg.assunto, body: msg.corpo }),
      outlook: 'https://outlook.office.com/mail/deeplink/compose?' + q({ to: para, cc: cc, subject: msg.assunto, body: msg.corpo })
    };
  };
  X.janelaEmail = function (msg, aoEnviar, pdf) {
    V.janela({ titulo: 'E-mail pronto', largo: true,
      corpo: '<div class="grid"><label class="field"><span>Para</span><input class="input" data-k="para" value="' + esc([].concat(msg.para || []).join(', ')) + '"></label>' +
        '<label class="field"><span>Adicionar pessoa cadastrada</span><select class="input" data-pessoa><option value="">— escolher —</option>' + V.S.usuarios.filter(function (u) { return u.ativo !== false && u.email; }).sort(function (a, b) { return a.nome.localeCompare(b.nome); }).map(function (u) { return '<option value="' + esc(u.email) + '">' + esc(u.nome) + '</option>'; }).join('') + '</select></label>' +
        '<label class="field"><span>Cópia (CC)</span><input class="input" data-k="cc" value="' + esc([].concat(msg.cc || []).join(', ')) + '"></label>' +
        '<label class="field"><span>Assunto</span><input class="input" data-k="assunto" value="' + esc(msg.assunto || '') + '"></label>' +
        '<label class="field"><span>Mensagem</span><textarea class="input" data-k="corpo" rows="12">' + esc(msg.corpo || '') + '</textarea></label>' +
        (pdf ? '<div class="file">' + V.ic('pdf') + '<span>' + esc(pdf.nome) + '</span><small class="muted">' + V.tamanho(pdf.tamanho || 0) + '</small><button class="btn sm" type="button" data-baixar-pdf>' + V.ic('baixar', 'ic-sm') + 'Baixar</button></div>' +
          '<small class="muted">' + (V.AUTO && V.AUTO.configurado() && !V.modoDemo ? '"Enviar agora" já anexa o PDF. ' : '') + 'Pelo Outlook/Gmail, baixe o PDF e anexe antes de enviar.</small>' : '') +
        '<div class="notice">' + V.ic('email') + '<div>' + (V.AUTO && V.AUTO.configurado() && !V.modoDemo ? '<b>Enviar agora</b> manda direto pela conta de e-mail da instituição. Ou abra no seu programa de e-mail.' : 'O VISION abre a mensagem pronta no seu programa de e-mail (Outlook, Gmail etc.). Confira e clique em <b>Enviar</b> lá. Para enviar direto, configure o envio automático em Configurações › E-mails e cobranças.') + '</div></div></div>',
      rodape: '<button class="btn" data-copiar>' + V.ic('copiar') + 'Copiar texto</button><button class="btn" data-ir="gmail">Gmail</button><button class="btn" data-ir="outlook">Outlook Web</button>' +
        (V.AUTO && V.AUTO.configurado() && !V.modoDemo ? '<button class="btn" data-ir="mailto">Abrir no e-mail</button><button class="btn primary" data-direto>' + V.ic('enviar') + 'Enviar agora</button>' : '<button class="btn primary" data-ir="mailto">' + V.ic('enviar') + 'Abrir no e-mail</button>'),
      aoAbrir: function (el, fechar) {
        function ler() { var o = {}; V.$$('[data-k]', el).forEach(function (i) { o[i.dataset.k] = i.value; }); var lst = function (t) { return t.split(/[;,]\s*/).map(function (m) { m = m.trim(); if (!m || m.indexOf('@') > 0) return m; var u = V.S.usuarios.find(function (x) { return x.email && x.nome.toLowerCase() === m.toLowerCase(); }); return u ? u.email : m; }).filter(function (m, i, a) { return m && a.indexOf(m) === i; }); }; o.para = lst(o.para); o.cc = lst(o.cc); return o; }
        el.querySelector('[data-pessoa]').onchange = function () { var p = el.querySelector('[data-k="para"]'), v = this.value; if (v && p.value.toLowerCase().indexOf(v.toLowerCase()) < 0) p.value = (p.value.trim() ? p.value.trim().replace(/[;,]$/, '') + ', ' : '') + v; this.value = ''; };
        el.querySelector('[data-copiar]').onclick = function () { var o = ler(); V.copiar('Assunto: ' + o.assunto + '\n\n' + o.corpo); };
        var bp = el.querySelector('[data-baixar-pdf]'); if (bp) bp.onclick = function () { V.baixar(pdf.nome, pdf.blob); };
        var direto = el.querySelector('[data-direto]');
        if (direto) direto.onclick = function () {
          var o = ler(), ruim = o.para.concat(o.cc).filter(function (m) { return !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m); }); if (!o.para.length || ruim.length) { V.toast(ruim.length ? 'E-mail inválido: ' + ruim[0] : 'Informe o destinatário.'); return; }
          direto.disabled = true; direto.innerHTML = '<span class="typing"><i></i><i></i><i></i></span> Enviando…';
          V.AUTO.enviar(Object.assign({ tipo: 'manual' }, o), pdf).then(function () { V.toast('E-mail enviado' + (pdf ? ' com o PDF.' : '.')); if (aoEnviar) aoEnviar(o, 'envio direto'); fechar(); })
            .catch(function (e) { V.toast(e.message + (pdf && V.AUTO && !V.AUTO.usaSmtp() ? ' — o EmailJS limita o tamanho do anexo; pelo e-mail do hospital (SMTP) não há esse limite.' : '')); direto.disabled = false; direto.innerHTML = V.ic('enviar') + 'Enviar agora'; });
        };
        V.$$('[data-ir]', el).forEach(function (b) {
          b.onclick = function () {
            var o = ler(), links = X.email(o), alvo = links[b.dataset.ir];
            if (b.dataset.ir === 'mailto') location.href = alvo; else window.open(alvo, '_blank', 'noopener');
            if (aoEnviar) aoEnviar(o, b.dataset.ir); fechar();
          };
        });
      } });
  };

  /* ----- leitura de anexos para a IA ----- */
  /* texto INTEGRAL de um arquivo, página a página (PDF) ou em partes (Word, planilha, texto). Nada é cortado.
     escaneado = true quando o arquivo não tem texto (imagem ou PDF digitalizado): aí não dá para conferir palavra por palavra. */
  X.textoIntegral = function (file) {
    var nome = file.name, tipo = file.type || '', ext = (nome.split('.').pop() || '').toLowerCase();
    var partes = function (t, n) { var out = [], s = String(t || ''); n = n || 4000; while (s.length) { var c = s.length <= n ? s.length : Math.max(s.lastIndexOf('\n', n), n / 2); out.push(s.slice(0, c)); s = s.slice(c); } return out.length ? out : ['']; };
    if (/^image\//.test(tipo)) return Promise.resolve({ nome: nome, paginas: [], escaneado: true });
    if (tipo === 'application/pdf' || ext === 'pdf') return Promise.all([V.carregarScript(CDN.pdfjs), V.lerArquivo(file, 'buffer')]).then(function (r) {
      var lib = window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc = CDN.pdfjsWorker;
      return lib.getDocument({ data: new Uint8Array(r[1]) }).promise.then(function (doc) {
        var ps = []; for (var i = 1; i <= doc.numPages; i++) ps.push(i);
        return ps.reduce(function (pr, n) { return pr.then(function (acc) { return doc.getPage(n).then(function (pg) { return pg.getTextContent(); }).then(function (tc) {
          var t = '', y = null; tc.items.forEach(function (it) { var yy = it.transform ? Math.round(it.transform[5]) : y; if (y != null && yy !== y && !/\n$/.test(t)) t += '\n'; t += it.str; if (it.hasEOL) t += '\n'; y = yy; });
          acc.push(t.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()); return acc; }); }); }, Promise.resolve([])).then(function (pags) {
          var total = pags.join('').replace(/\s/g, '').length; return { nome: nome, paginas: pags, escaneado: total < 30 * Math.max(1, pags.length) };
        });
      });
    });
    if (/xlsx?$|ods$/.test(ext)) return Promise.all([V.carregarScript(CDN.xlsx), V.lerArquivo(file, 'buffer')]).then(function (r) {
      var wb = XLSX.read(r[1], { type: 'array' }), pags = [];
      wb.SheetNames.forEach(function (n) { partes(XLSX.utils.sheet_to_csv(wb.Sheets[n]), 6000).forEach(function (p) { pags.push('[Aba ' + n + ']\n' + p); }); });
      return { nome: nome, paginas: pags, escaneado: false };
    });
    if (ext === 'docx') return Promise.all([V.carregarScript(CDN.mammoth), V.lerArquivo(file, 'buffer')]).then(function (r) {
      return window.mammoth.extractRawText({ arrayBuffer: r[1] }).then(function (x) { return { nome: nome, paginas: partes(x.value), escaneado: !String(x.value).trim() }; });
    });
    return V.lerArquivo(file, 'texto').then(function (t) { return { nome: nome, paginas: partes(t), escaneado: !String(t).trim() }; });
  };
  X.lerParaIA = function (file) {
    var nome = file.name, tipo = file.type || '', ext = (nome.split('.').pop() || '').toLowerCase();
    if (/^image\//.test(tipo)) return V.lerArquivo(file).then(function (u) { return { tipo: 'imagem', mime: tipo, dados: u.split(',')[1], nome: nome }; });
    if (tipo === 'application/pdf' || ext === 'pdf') return V.lerArquivo(file).then(function (u) { return { tipo: 'pdf', dados: u.split(',')[1], nome: nome }; });
    if (/xlsx?$|ods$/.test(ext)) return Promise.all([V.carregarScript(CDN.xlsx), V.lerArquivo(file, 'buffer')]).then(function (r) {
      var wb = XLSX.read(r[1], { type: 'array' }); return { tipo: 'texto', nome: nome, texto: '[Planilha ' + nome + ']\n' + wb.SheetNames.map(function (n) { return '## Aba ' + n + '\n' + XLSX.utils.sheet_to_csv(wb.Sheets[n]).slice(0, 60000); }).join('\n') };
    });
    if (ext === 'docx') return Promise.all([V.carregarScript(CDN.mammoth), V.lerArquivo(file, 'buffer')]).then(function (r) {
      return window.mammoth.extractRawText({ arrayBuffer: r[1] }).then(function (x) { return { tipo: 'texto', nome: nome, texto: '[Documento ' + nome + ']\n' + x.value.slice(0, 80000) }; });
    });
    return V.lerArquivo(file, 'texto').then(function (t) { return { tipo: 'texto', nome: nome, texto: '[Arquivo ' + nome + ']\n' + String(t).slice(0, 80000) }; });
  };
})();

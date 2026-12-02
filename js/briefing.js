/* VISION — briefing em PDF (projeto e ações) gerado no navegador com jsPDF, e avisos por e-mail
   de novas ações e novos projetos (automáticos pelo EmailJS ou manuais pelo programa de e-mail). */
(function () {
  'use strict';
  var V = window.V, esc = V.esc, ic = V.ic;
  var BR = V.BRIEF = {};
  var JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  var AUTOTABLE = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js';
  function carregar() { return V.carregarScript(JSPDF).then(function () { return V.carregarScript(AUTOTABLE); }); }
  var AZUL = [22, 76, 114], OURO = [184, 138, 74], TINTA = [16, 50, 75], CINZA = [120, 135, 147];
  function limpar(t) { return String(t == null ? '' : t).replace(/[→←]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, '...').replace(/[^\x00-\xFF•–—]/g, ''); }
  function nomeArq(t) { return limpar(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'briefing'; }

  /* monta o documento com cabeçalho/rodapé no padrão VISION */
  function documento(titulo, subtitulo) {
    var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), W = 210, y = 16;
    try { doc.addImage(window.V_MARCA.jpg, 'JPEG', 14, 10, 16, 16); } catch (e) { /* sem marca */ }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor.apply(doc, OURO); doc.text('VISION · BRIEFING', 34, 14);
    doc.setFontSize(17); doc.setTextColor.apply(doc, TINTA); doc.text(doc.splitTextToSize(limpar(titulo), 160)[0], 34, 21);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor.apply(doc, CINZA); doc.text(limpar(subtitulo || V.S.org.nome || ''), 34, 26.5);
    doc.setDrawColor.apply(doc, OURO); doc.setLineWidth(0.7); doc.line(14, 30, W - 14, 30); doc.setLineWidth(0.25); doc.line(14, 31.3, W - 14, 31.3);
    return { doc: doc, y: 38 };
  }
  function rodapes(doc) {
    var n = doc.getNumberOfPages();
    for (var i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor.apply(doc, CINZA);
      doc.text(limpar((V.S.org.nome || '') + ' · VISION — Gestão Estratégica · emitido em ' + V.dataHora(new Date().toISOString()) + (V.eu ? ' por ' + V.eu.nome : '')), 14, 289);
      doc.text(i + '/' + n, 196, 289, { align: 'right' });
    }
  }
  function secao(ctx, titulo) {
    var doc = ctx.doc; if (ctx.y > 262) { doc.addPage(); ctx.y = 18; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor.apply(doc, AZUL); doc.text(limpar(titulo), 14, ctx.y);
    doc.setDrawColor.apply(doc, OURO); doc.setLineWidth(0.5); doc.line(14, ctx.y + 1.8, 34, ctx.y + 1.8); ctx.y += 7;
  }
  function paragrafo(ctx, texto, opts) {
    var doc = ctx.doc; opts = opts || {}; doc.setFont('helvetica', opts.negrito ? 'bold' : 'normal'); doc.setFontSize(opts.tam || 10.5); doc.setTextColor.apply(doc, TINTA);
    doc.splitTextToSize(limpar(texto || '—'), 182).forEach(function (l) { if (ctx.y > 280) { doc.addPage(); ctx.y = 18; } doc.text(l, 14, ctx.y); ctx.y += 5; });
    ctx.y += 2;
  }
  function campos(ctx, pares) {
    var doc = ctx.doc;
    pares.forEach(function (p) {
      if (ctx.y > 278) { doc.addPage(); ctx.y = 18; }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor.apply(doc, OURO); doc.text(limpar(p[0]).toUpperCase(), 14, ctx.y);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor.apply(doc, TINTA);
      var ls = doc.splitTextToSize(limpar(p[1] || '—'), 140); ls.forEach(function (l, i) { doc.text(l, 56, ctx.y + i * 5); }); ctx.y += Math.max(1, ls.length) * 5 + 1.5;
    });
    ctx.y += 2;
  }
  function tabela(ctx, cab, linhas) {
    ctx.doc.autoTable({ startY: ctx.y, head: [cab.map(limpar)], body: linhas.map(function (l) { return l.map(limpar); }), margin: { left: 14, right: 14 },
      styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2, textColor: TINTA, lineColor: [198, 211, 223], lineWidth: 0.1, valign: 'top' },
      headStyles: { fillColor: AZUL, textColor: 255, fontStyle: 'bold' }, alternateRowStyles: { fillColor: [245, 248, 251] } });
    ctx.y = ctx.doc.lastAutoTable.finalY + 8;
  }
  function w5(ctx, t) {
    var w = t.w5h2 || {};
    campos(ctx, [['O quê', w.what || t.titulo], ['Por quê', w.why], ['Onde', w.where], ['Quando', w.when || ('até ' + V.data(t.prazo))], ['Quem', w.who || V.nome(t.responsavelId)], ['Como', w.how], ['Quanto', w.howMuch]]);
  }
  function saida(doc, nome) {
    rodapes(doc);
    var uri = doc.output('datauristring').replace(/^data:application\/pdf;filename=[^;]+;/, 'data:application/pdf;');
    return { nome: nome + '.pdf', dataUrl: uri, blob: doc.output('blob'), tamanho: Math.round(uri.length * 0.75) };
  }

  /* ----- briefing do projeto: objetivo, equipe, período, indicadores, cronograma de ações e 5W2H ----- */
  BR.projeto = function (p) {
    return carregar().then(function () {
      var ts = V.S.tarefas.filter(function (t) { return t.projetoId === p.id && t.status !== 'cancelada'; }).sort(function (a, b) { return String(a.prazo).localeCompare(String(b.prazo)); });
      var ctx = documento('Projeto: ' + p.nome, (V.S.org.nome || '') + ' · ' + V.data(p.inicio) + ' a ' + V.data(p.fim));
      secao(ctx, 'Objetivo'); paragrafo(ctx, p.descricao || 'Objetivo não descrito.');
      secao(ctx, 'Equipe e governança');
      campos(ctx, [['Chefe do projeto', V.nome(p.chefeId)], ['Coordenadores', (p.coordenadores || []).map(V.nome).join(', ')], ['Participantes', (p.membros || []).map(V.nome).join(', ')],
        ['Período', V.data(p.inicio) + ' a ' + V.data(p.fim)], ['Status', p.status || 'ativo'], ['Progresso atual', V.progressoProjeto(p.id) + '%']]);
      if (ts.length) {
        secao(ctx, 'Plano de ação (' + ts.length + ' ações)');
        tabela(ctx, ['#', 'Ação', 'Responsável', 'Início', 'Prazo', 'Prioridade', 'Status'], ts.map(function (t, i) { return [i + 1, t.titulo, V.nome(t.responsavelId), V.data(t.inicio), V.data(t.prazo), V.prioNome(t.prioridade), V.statusNome(t.status)]; }));
        secao(ctx, 'Detalhamento 5W2H');
        tabela(ctx, ['Ação (o quê)', 'Por quê', 'Onde', 'Quem', 'Como', 'Quanto'], ts.map(function (t) { var w = t.w5h2 || {}; return [w.what || t.titulo, w.why || '', w.where || '', w.who || V.nome(t.responsavelId), w.how || '', w.howMuch || '']; }));
      } else { secao(ctx, 'Plano de ação'); paragrafo(ctx, 'As ações deste projeto ainda serão cadastradas.'); }
      secao(ctx, 'Combinados'); paragrafo(ctx, 'Cada responsável registra o andamento das suas ações no VISION (status, progresso e próximos passos). Ações atrasadas ou sem atualização recebem cobrança automática. Dúvidas e impedimentos: falar com ' + V.nome(p.chefeId) + '.');
      return saida(ctx.doc, 'Briefing-' + nomeArq(p.nome));
    });
  };
  /* ----- briefing de ações (uma ou várias, para um responsável) ----- */
  BR.acoes = function (lista, titulo) {
    return carregar().then(function () {
      var ctx = documento(titulo || (lista.length === 1 ? 'Ação: ' + lista[0].titulo : lista.length + ' novas ações'), (V.S.org.nome || '') + ' · responsável: ' + V.nome(lista[0].responsavelId));
      lista.forEach(function (t, i) {
        var p = V.projeto(t.projetoId);
        secao(ctx, (lista.length > 1 ? (i + 1) + '. ' : '') + t.titulo);
        campos(ctx, [['Projeto', p ? p.nome : 'Sem projeto'], ['Objetivo do projeto', p ? p.descricao : ''], ['Responsável', V.nome(t.responsavelId)], ['Solicitado por', V.nome(t.criadorId)],
          ['Prazo', V.data(t.inicio) + ' a ' + V.data(t.prazo)], ['Prioridade', V.prioNome(t.prioridade)], ['Descrição', t.descricao]]);
        w5(ctx, t);
      });
      secao(ctx, 'Como atualizar'); paragrafo(ctx, 'Abra o VISION, entre em Ações e registre o andamento (status, progresso e próximos passos). Ações sem atualização ou atrasadas recebem cobrança automática.');
      return saida(ctx.doc, 'Briefing-' + nomeArq(lista.length === 1 ? lista[0].titulo : 'novas-acoes'));
    });
  };

  /* ----- textos dos e-mails ----- */
  function ass() { return V.S.config.cobranca.assinatura || ((V.eu ? V.eu.nome + (V.eu.cargo ? '\n' + V.eu.cargo : '') + '\n' : '') + (V.S.org.nome || '')); }
  BR.emailAcoes = function (lista) {
    var u = V.usuario(lista[0].responsavelId) || {}, um = lista.length === 1;
    var linhas = lista.map(function (t) { var p = V.projeto(t.projetoId), w = t.w5h2 || {}; return '• ' + t.titulo + (p ? ' (projeto ' + p.nome + ')' : '') + ' — prazo ' + V.data(t.prazo) + ', prioridade ' + V.prioNome(t.prioridade).toLowerCase() + (w.how ? '\n  Como: ' + w.how : ''); }).join('\n');
    return { para: [u.email].filter(Boolean), assunto: '[VISION] ' + (um ? 'Nova ação sob sua responsabilidade: ' + lista[0].titulo : lista.length + ' novas ações sob sua responsabilidade'),
      corpo: 'Olá, ' + String(u.nome || '').split(' ')[0] + '.\n\n' + (um ? 'Uma nova ação foi atribuída a você' : 'Novas ações foram atribuídas a você') + ' no VISION:\n\n' + linhas + '\n\nO briefing completo, com o 5W2H, segue em PDF anexo. Registre o andamento no VISION sempre que houver avanço.\n\nObrigado,\n' + ass() };
  };
  BR.emailProjeto = function (p) {
    var ids = [p.chefeId].concat(p.coordenadores || [], p.membros || [], V.S.tarefas.filter(function (t) { return t.projetoId === p.id; }).map(function (t) { return t.responsavelId; }));
    var mails = ids.filter(function (x, i) { return x && ids.indexOf(x) === i; }).map(function (x) { return (V.usuario(x) || {}).email; }).filter(Boolean);
    var ts = V.S.tarefas.filter(function (t) { return t.projetoId === p.id; });
    return { para: mails, assunto: '[VISION] Novo projeto: ' + p.nome + ' — briefing',
      corpo: 'Olá, equipe.\n\nFoi criado no VISION o projeto "' + p.nome + '".\n\nObjetivo: ' + (p.descricao || '—') + '\nChefe do projeto: ' + V.nome(p.chefeId) + '\nCoordenadores: ' + ((p.coordenadores || []).map(V.nome).join(', ') || '—') + '\nPeríodo: ' + V.data(p.inicio) + ' a ' + V.data(p.fim) +
        (ts.length ? '\n\nAções iniciais:\n' + ts.map(function (t) { return '• ' + t.titulo + ' — ' + V.nome(t.responsavelId) + ', prazo ' + V.data(t.prazo); }).join('\n') : '') +
        '\n\nO briefing completo (objetivo, equipe, cronograma e 5W2H) segue em PDF anexo.\n\nContamos com todos,\n' + ass() };
  };

  /* ----- envio manual: janela de e-mail com o PDF ----- */
  BR.manualProjeto = function (p) {
    V.toast('Gerando briefing…');
    BR.projeto(p).then(function (pdf) { var msg = BR.emailProjeto(p); msg.assunto = '[VISION] Briefing do projeto: ' + p.nome; msg.corpo = msg.corpo.replace('Foi criado no VISION o projeto "' + p.nome + '".', 'Segue o briefing atualizado do projeto "' + p.nome + '".').replace('Ações iniciais:', 'Ações:'); V.X.janelaEmail(msg, function (o, canal) { V.registrar('Briefing do projeto enviado', p.nome + ' (' + canal + ')'); }, pdf); })
      .catch(function (e) { V.toast(e.message); });
  };
  BR.manualAcao = function (t) {
    V.toast('Gerando briefing…');
    BR.acoes([t]).then(function (pdf) { V.X.janelaEmail(BR.emailAcoes([t]), function (o, canal) { V.registrar('Briefing da ação enviado', t.titulo + ' (' + canal + ')'); }, pdf); })
      .catch(function (e) { V.toast(e.message); });
  };
  BR.baixarProjeto = function (p) { BR.projeto(p).then(function (pdf) { V.baixar(pdf.nome, pdf.blob); }).catch(function (e) { V.toast(e.message); }); };
  BR.baixarAcao = function (t) { BR.acoes([t]).then(function (pdf) { V.baixar(pdf.nome, pdf.blob); }).catch(function (e) { V.toast(e.message); }); };

  /* ----- avisos automáticos: juntam o que foi criado em sequência (ex.: plano com várias ações) ----- */
  var filaT = [], filaP = [], timer = null;
  function agendar() { clearTimeout(timer); timer = setTimeout(despachar, 1500); }
  BR.novaTarefa = function (t) { if (filaT.indexOf(t.id) < 0) filaT.push(t.id); agendar(); };
  BR.novoProjeto = function (p) { if (filaP.indexOf(p.id) < 0) filaP.push(p.id); agendar(); };
  function podeAuto(chave) { var e = V.AUTO.cfg(); return e[chave] && V.AUTO.configurado() && !V.modoDemo; }
  function enviarComPdf(msg, pdf) {
    return V.AUTO.enviar(Object.assign({ tipo: 'briefing' }, msg), pdf).catch(function (e) {
      if (!pdf) throw e; // tenta de novo sem anexo (limite do plano EmailJS)
      return V.AUTO.enviar(Object.assign({ tipo: 'briefing' }, msg, { corpo: msg.corpo + '\n\n(O PDF não pôde ser anexado; o briefing completo está no VISION.)' }), null);
    });
  }
  function despachar() {
    var projs = filaP.map(V.projeto).filter(Boolean), tarefas = filaT.map(V.tarefa).filter(Boolean); filaP = []; filaT = [];
    var e = V.AUTO.cfg(), anexar = e.anexarPdf !== false, jobs = [], cobertos = {};
    if (podeAuto('avisarProjetos')) projs.forEach(function (p) {
      var msg = BR.emailProjeto(p); if (!msg.para.length) return;
      msg.para.forEach(function (m) { cobertos[p.id + '|' + m] = 1; });
      jobs.push(function () { return (anexar ? BR.projeto(p) : Promise.resolve(null)).then(function (pdf) { return enviarComPdf(msg, pdf); }).then(function () { V.registrar('Briefing do projeto enviado (automático)', p.nome); return 1; }); });
    });
    if (podeAuto('avisarAcoes')) {
      var porResp = {};
      tarefas.forEach(function (t) {
        var u = V.usuario(t.responsavelId); if (!u || !u.email || u.id === (V.eu && V.eu.id)) return; // não avisa quem criou para si
        if (cobertos[t.projetoId + '|' + u.email]) return; // já recebeu o briefing do projeto
        (porResp[u.id] = porResp[u.id] || []).push(t);
      });
      Object.keys(porResp).forEach(function (uid) {
        var ls = porResp[uid], msg = BR.emailAcoes(ls);
        jobs.push(function () { return (anexar ? BR.acoes(ls) : Promise.resolve(null)).then(function (pdf) { return enviarComPdf(msg, pdf); }).then(function () { V.registrar('Aviso de nova ação enviado (automático)', V.nome(uid)); return 1; }); });
      });
    }
    if (!jobs.length) return;
    var ok = 0, falha = 0;
    jobs.reduce(function (pr, j) { return pr.then(function () { return j().then(function () { ok++; }, function () { falha++; }); }); }, Promise.resolve())
      .then(function () { V.toast('Avisos por e-mail: ' + ok + ' enviado(s)' + (falha ? ', ' + falha + ' falha(s)' : '') + '.'); });
  }
})();

/* VISION — projetos finalizados (arquivo).
   Ao finalizar, o projeto sai das telas de trabalho e vai para "Projetos finalizados", com todas as ações,
   histórico, justificativas, cobranças, reuniões/ATAs e anexos. Só diretores e administradores acessam.
   A pasta completa pode ser baixada em .zip (briefing PDF, planilha, ATAs e anexos). */
(function () {
  'use strict';
  var V = window.V, esc = V.esc, ic = V.ic;
  var ARQ = V.ARQUIVO = {};
  var JSZIP = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';

  ARQ.podeFinalizar = function (p) { return !!p && !V.finalizado(p) && (V.ehGestor() || p.chefeId === V.eu.id); };

  ARQ.finalizar = function (p) {
    var abertas = V.S.tarefas.filter(function (t) { return t.projetoId === p.id && t.status !== 'concluida' && t.status !== 'cancelada'; });
    V.janela({ titulo: 'Finalizar projeto',
      corpo: '<p style="margin:0">' + V.tagProjeto({ projetoId: p.id }, true) + '</p>' +
        '<div class="notice">' + ic('projetos') + '<div>O projeto vai para <b>Projetos finalizados</b>, com todas as ações, histórico, justificativas, reuniões e anexos. ' +
        '<b>Somente diretores</b> terão acesso; ele sai das telas de trabalho, das cobranças e dos indicadores.</div></div>' +
        (abertas.length ? '<div class="notice warn">' + ic('alerta') + '<div><b>' + abertas.length + ' ação(ões) ainda abertas.</b> Ao finalizar, elas serão marcadas como <b>canceladas</b> (o histórico é mantido).</div></div>' : '') +
        '<label class="field"><span>Encerramento / resultados obtidos *</span><textarea class="input" rows="4" data-enc placeholder="Resumo do que foi entregue, resultados e lições aprendidas."></textarea></label>',
      rodape: '<button class="btn" data-c>Cancelar</button><button class="btn gold" data-ok>' + ic('check') + 'Finalizar e arquivar</button>',
      aoAbrir: function (el, fechar) {
        el.querySelector('[data-c]').onclick = fechar;
        el.querySelector('[data-ok]').onclick = function () {
          var enc = el.querySelector('[data-enc]').value.trim();
          if (enc.length < 10) { V.toast('Escreva o encerramento (mínimo 10 caracteres).'); return; }
          var agora = new Date().toISOString();
          abertas.forEach(function (t) { t.status = 'cancelada'; t.atualizadoEm = agora; t.atualizacoes = t.atualizacoes || []; t.atualizacoes.unshift({ id: V.uid(), autorId: V.eu.id, em: agora, texto: 'Cancelada na finalização do projeto "' + p.nome + '".', status: 'cancelada', progresso: t.progresso }); });
          p.statusAnterior = p.status; p.status = 'finalizado'; p.finalizadoEm = agora; p.finalizadoPor = V.eu.id; p.encerramento = enc;
          V.salvar(); V.registrar('Projeto finalizado e arquivado', p.nome); fechar();
          V.toast('Projeto movido para Projetos finalizados.');
          location.hash = V.ehGestor() ? '#/projetos?aba=finalizados' : '#/projetos';
        };
      } });
  };
  ARQ.reabrir = function (p) {
    if (!V.ehGestor()) return;
    V.confirmar('Reabrir o projeto "' + p.nome + '"? Ele volta às telas de trabalho (ações canceladas na finalização continuam canceladas).', 'Reabrir').then(function (ok) {
      if (!ok) return; p.status = 'ativo'; p.reabertoEm = new Date().toISOString(); p.reabertoPor = V.eu.id; V.salvar(); V.registrar('Projeto reaberto', p.nome); V.toast('Projeto reaberto.'); V.rota();
    });
  };

  /* ----- pasta completa em .zip ----- */
  function nomeSeguro(s) { return String(s || 'sem nome').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 70) || 'sem nome'; }
  ARQ.baixarPasta = function (p) {
    V.toast('Montando a pasta do projeto…');
    var ts = V.S.tarefas.filter(function (t) { return t.projetoId === p.id; });
    var reus = V.S.reunioes.filter(function (r) { return r.projetoId === p.id; });
    Promise.all([V.carregarScript(JSZIP), V.carregarScript(V.X.CDN.xlsx)]).then(function () {
      var zip = new window.JSZip(), raiz = zip.folder(nomeSeguro('Projeto ' + p.nome));
      raiz.file('LEIA-ME.txt', ['PROJETO: ' + p.nome, 'Instituição: ' + (V.S.org.nome || ''), 'Objetivo: ' + (p.descricao || '—'), 'Chefe: ' + V.nome(p.chefeId),
        'Coordenadores: ' + ((p.coordenadores || []).map(V.nome).join(', ') || '—'), 'Participantes: ' + ((p.membros || []).map(V.nome).join(', ') || '—'),
        'Período: ' + V.data(p.inicio) + ' a ' + V.data(p.fim), p.finalizadoEm ? 'Finalizado em: ' + V.dataHora(p.finalizadoEm) + ' por ' + V.nome(p.finalizadoPor) : 'Exportado em: ' + V.dataHora(new Date().toISOString()),
        '', 'ENCERRAMENTO / RESULTADOS', p.encerramento || '—', '', 'Conteúdo: briefing em PDF, planilha com ações/histórico/justificativas/cobranças, ATAs das reuniões e anexos das ações.'].join('\r\n'));
      /* planilha */
      var wb = XLSX.utils.book_new();
      var add = function (nome, linhas) { XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(linhas), nome); };
      add('Ações', V.X.tarefasParaLinhas(ts));
      var hist = [['Ação', 'Data', 'Autor', 'Registro']]; ts.forEach(function (t) { (t.atualizacoes || []).forEach(function (a) { hist.push([t.titulo, V.dataHora(a.em), V.nome(a.autorId), a.texto]); }); }); add('Histórico', hist);
      var rep = [['Ação', 'Data limite anterior', 'Nova data limite', 'Justificativa', 'Registrado por', 'Em']]; ts.forEach(function (t) { (t.reprogramacoes || []).forEach(function (r) { rep.push([t.titulo, V.data(r.prazoAnterior), r.concluida ? 'concluída com atraso' : V.data(r.novoPrazo), r.justificativa, V.nome(r.por), V.dataHora(r.em)]); }); }); add('Justificativas', rep);
      var cob = [['Ação', 'Data', 'Por', 'Canal', 'Assunto']]; ts.forEach(function (t) { (t.cobrancas || []).forEach(function (c) { cob.push([t.titulo, V.dataHora(c.em), V.nome(c.autorId), c.canal, c.assunto || '']); }); }); add('Cobranças', cob);
      raiz.file('Ações, histórico e justificativas.xlsx', XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
      var tarefasArq = [];
      /* documentos do projeto e pacote que pode ser importado em outro VISION */
      (p.documentos || []).forEach(function (a) { tarefasArq.push(V.arq.ler(a.id).then(function (b) { if (b) raiz.folder('Documentos').file(a.id.slice(-4) + ' ' + nomeSeguro(a.nome), b); })); });
      raiz.file('vision-projeto.json', JSON.stringify(V.IMPORTA.pacote(p, ts, function (t, a) { return t ? 'Anexos/' + nomeSeguro(t.titulo) + '/' + nomeSeguro(a.nome) : 'Documentos/' + a.id.slice(-4) + ' ' + nomeSeguro(a.nome); }), null, 1));
      /* anexos das ações */
      ts.forEach(function (t) { (t.anexos || []).forEach(function (a) { tarefasArq.push(V.arq.ler(a.id).then(function (b) { if (b) raiz.folder('Anexos').folder(nomeSeguro(t.titulo)).file(nomeSeguro(a.nome), b); })); }); });
      /* reuniões: ATA, transcrição e áudio */
      reus.forEach(function (r) {
        var pr = raiz.folder('Reuniões').folder(nomeSeguro(String(r.data || '').slice(0, 10) + ' ' + r.titulo));
        if (r.ata) pr.file('ATA.html', '<!doctype html><meta charset="utf-8"><title>ATA — ' + esc(r.titulo) + '</title><body style="font:15px/1.6 Segoe UI,Arial;max-width:820px;margin:30px auto">' + V.md(r.ata) + '</body>');
        if (r.transcricao) pr.file('Transcrição.txt', r.transcricao);
        if (r.audioId) tarefasArq.push(V.arq.ler(r.audioId).then(function (b) { if (b) pr.file('Gravação.' + (((b.type || 'audio/webm').split('/')[1] || 'webm').split(';')[0]), b); }));
        (r.audiosAnteriores || []).forEach(function (aid, n) { tarefasArq.push(V.arq.ler(aid).then(function (b) { if (b) pr.file('Gravação anterior ' + (n + 1) + '.' + (((b.type || 'audio/webm').split('/')[1] || 'webm').split(';')[0]), b); })); });
      });
      /* briefing em PDF */
      tarefasArq.push(V.BRIEF.projeto(p).then(function (pdf) { raiz.file(pdf.nome, pdf.blob); }).catch(function () { /* sem internet para o gerador de PDF: segue sem ele */ }));
      return Promise.all(tarefasArq).then(function () { return zip.generateAsync({ type: 'blob' }); });
    }).then(function (blob) {
      V.baixar('VISION - Projeto ' + nomeSeguro(p.nome) + (p.finalizadoEm ? ' (finalizado ' + p.finalizadoEm.slice(0, 10) + ')' : '') + '.zip', blob);
      V.registrar('Pasta do projeto baixada', p.nome);
    }).catch(function (e) { V.toast('Não foi possível montar a pasta: ' + e.message); });
  };
})();

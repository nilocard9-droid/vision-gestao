/* VISION — parecer da direção.
   O Diretor (e o administrador) registra um parecer dentro de qualquer ação. O parecer fica na ação (aba "Parecer"
   e histórico) e vai por e-mail, com PDF anexo, para o líder do projeto e o responsável pela ação. */
(function () {
  'use strict';
  var V = window.V, X = V.X, esc = V.esc, ic = V.ic, PA = V.PARECER = {};

  PA.pode = function (t) { return !!t && V.ehGestor() && !V.arquivada(t); };
  PA.lista = function (t) { return (t && t.pareceres) || []; };
  /* quem recebe: líder do projeto (ou quem criou a ação avulsa) e o responsável */
  PA.destinos = function (t) {
    var ids = [V.liderDaAcao(t), t.responsavelId].filter(function (id, i, a) { return id && a.indexOf(id) === i; });
    return ids.map(function (id) { var u = V.usuario(id); return { id: id, nome: V.nome(id), email: (u && u.email) || '', papel: id === V.liderDaAcao(t) ? (id === t.responsavelId ? 'líder do projeto e responsável' : 'líder do projeto') : 'responsável pela ação' }; });
  };
  function html(t, p) {
    var pj = V.projeto(t.projetoId);
    return '<h2>Consideração da Direção</h2><table><tbody>' +
      [['Ação', t.titulo], ['Projeto', pj ? pj.nome : 'Sem projeto'], ['Líder do projeto', V.nome(V.liderDaAcao(t))], ['Responsável', V.nome(t.responsavelId)], ['Data limite', t.prazo ? V.data(t.prazo) : '—'], ['Situação', V.situacao(t).nome + ' · ' + (t.status === 'concluida' ? 100 : t.progresso || 0) + '%'], ['Consideração de', V.nome(p.autorId) + ' · ' + V.dataHora(p.em)]]
        .map(function (l) { return '<tr><th>' + esc(l[0]) + '</th><td>' + esc(l[1]) + '</td></tr>'; }).join('') +
      '</tbody></table><h3>Consideração</h3><p style="white-space:pre-wrap">' + esc(p.texto) + '</p>';
  }
  PA.pdf = function (t, p) { return X.pdf('Consideração da Direção', t.titulo, html(t, p)); };
  function corpo(t, p) {
    var pj = V.projeto(t.projetoId);
    return 'Olá,\n\n' + V.nome(p.autorId) + ' registrou uma consideração da Direção na ação "' + t.titulo + '"' + (pj ? ' (projeto ' + pj.nome + ')' : '') + '.\n\n' +
      'CONSIDERAÇÃO\n' + p.texto + '\n\nResponsável: ' + V.nome(t.responsavelId) + '\nData limite: ' + (t.prazo ? V.data(t.prazo) : '—') + '\nSituação: ' + V.situacao(t).nome +
      '\n\nO PDF da consideração segue em anexo. Abra o VISION para ver a ação completa.\n\n— VISION · ' + (V.S.org.nome || '');
  }
  /* envia (ou reenvia) por e-mail. Sem envio automático configurado, abre a janela de e-mail com o PDF. */
  PA.enviar = function (t, p, salvar) {
    var ds = PA.destinos(t), para = ds.map(function (d) { return d.email; }).filter(Boolean), assunto = '[VISION] Consideração da Direção: ' + t.titulo;
    var marcar = function (st, erro) { p.email = { status: st, em: new Date().toISOString(), para: ds.filter(function (d) { return d.email; }).map(function (d) { return d.id; }), erro: erro || '' }; salvar(); };
    if (!para.length) { marcar('sem-email'); V.toast('Líder e responsável sem e-mail cadastrado: a consideração ficou registrada só na ação.'); return Promise.resolve(); }
    if (V.modoDemo) { marcar('demo'); V.toast(V.PUBLICO ? 'Consideração registrada na ação.' : 'Consideração registrada. Na demonstração o e-mail não é enviado.'); return Promise.resolve(); }
    if (!(V.AUTO && V.AUTO.configurado())) {
      return X.mandarPdf({ titulo: 'Consideração da Direção — ' + t.titulo, html: html(t, p), para: para, corpo: corpo(t, p), aoEnviar: function (m, canal) { marcar('enviado', ''); V.toast('Consideração enviada (' + canal + ').'); } });
    }
    V.toast('Enviando a consideração…');
    return X.docPdf('Consideração da Direção', t.titulo, html(t, p)).catch(function () { return null; })
      .then(function (pdf) { return V.AUTO.enviar({ tipo: 'parecer', para: para, assunto: assunto, corpo: corpo(t, p) }, pdf ? { nome: pdf.nome, dataUrl: pdf.dataUrl } : null); })
      .then(function () { marcar('enviado'); V.registrar('Consideração enviada por e-mail', t.titulo + ' → ' + para.join(', ')); V.toast('Consideração enviada para ' + ds.map(function (d) { return d.nome.split(' ')[0]; }).join(' e ') + '.'); })
      .catch(function (e) { marcar('falhou', e.message); V.toast('Consideração registrada, mas o e-mail falhou: ' + e.message); });
  };
  PA.registrar = function (t, texto, salvar) {
    var p = { id: V.uid(), autorId: V.eu.id, em: new Date().toISOString(), texto: texto };
    t.pareceres = [p].concat(PA.lista(t));
    t.atualizacoes = t.atualizacoes || [];
    t.atualizacoes.unshift({ id: V.uid(), autorId: V.eu.id, em: p.em, texto: 'Consideração da Direção: ' + texto, parecer: p.id, progresso: t.progresso });
    salvar('Consideração da Direção registrada');
    return PA.enviar(t, p, function () { salvar('Consideração da Direção: envio'); });
  };

  var ROT = { enviado: ['b-ok', 'e-mail enviado'], demo: ['', 'e-mail desligado'], 'sem-email': ['b-warn', 'sem e-mail cadastrado'], falhou: ['b-bad', 'e-mail falhou'] };
  /* aba "Parecer" da janela da ação */
  PA.aba = function (t) {
    var l = PA.lista(t), ds = PA.destinos(t);
    return (PA.pode(t) ? '<div class="card parecer-novo" style="box-shadow:none;background:var(--surface-2)"><h2 style="font-size:16px">' + ic('escudo') + 'Nova consideração da Direção</h2>' +
        '<label class="field"><span>Consideração *</span><textarea class="input" rows="4" data-parecer placeholder="Ex.: Priorizar a etapa de treinamento antes da implantação; apresentar evidência na próxima reunião."></textarea></label>' +
        '<p class="muted" style="font-size:13px;margin:8px 0 0">Vai por e-mail, com PDF, para: ' + ds.map(function (d) { return '<b>' + esc(d.nome) + '</b> (' + esc(d.papel) + (d.email ? '' : ', <span style="color:var(--bad)">sem e-mail</span>') + ')'; }).join(' e ') + '.</p>' +
        '<div class="row end" style="margin-top:10px"><button class="btn gold" data-parecer-ok>' + ic('enviar') + 'Registrar e enviar</button></div></div>'
      : '<div class="notice">' + ic('escudo') + '<div>Considerações registradas pela Direção nesta ação. Só diretores registram consideração.</div></div>') +
      (l.length ? '<div class="timeline" style="margin-top:12px">' + l.map(function (p) {
        var e = p.email && ROT[p.email.status];
        return '<div class="tl-item parecer" data-pid="' + esc(p.id) + '">' + V.avatar(p.autorId, 'sm') + '<div class="tl-b"><div class="tl-h"><b>' + esc(V.nome(p.autorId)) + '</b><span>' + V.dataHora(p.em) + '</span><span class="badge b-gold">' + ic('escudo', 'ic-sm') + 'consideração da Direção</span>' + (e ? '<span class="badge ' + e[0] + '" title="' + esc((p.email.erro || '') + ' ' + V.dataHora(p.email.em)) + '">' + e[1] + '</span>' : '') + '</div><p style="white-space:pre-wrap">' + esc(p.texto) + '</p>' +
          '<div class="row" style="gap:6px"><button class="btn sm" data-parecer-pdf>' + ic('pdf', 'ic-sm') + 'PDF</button>' + (PA.pode(t) ? '<button class="btn sm" data-parecer-reenviar>' + ic('email', 'ic-sm') + (p.email && p.email.status === 'enviado' ? 'Reenviar' : 'Enviar') + ' e-mail</button>' : '') + '</div></div></div>';
      }).join('') + '</div>' : (PA.pode(t) ? '' : '<div class="empty">' + ic('escudo') + 'Nenhuma consideração da Direção.</div>'));
  };
  PA.ligar = function (cont, t, salvar, redesenhar) {
    var ok = cont.querySelector('[data-parecer-ok]');
    if (ok) ok.onclick = function () {
      var txt = cont.querySelector('[data-parecer]').value.trim();
      if (txt.length < 5) { V.toast('Escreva a consideração.'); return; }
      V.LGPD.conferirTexto(txt).then(function (pode) {
        if (!pode) return;
        ok.disabled = true;
        PA.registrar(t, txt, salvar).then(redesenhar, redesenhar);
      });
    };
    V.$$('[data-pid]', cont).forEach(function (el) {
      var p = PA.lista(t).find(function (x) { return x.id === el.dataset.pid; }); if (!p) return;
      el.querySelector('[data-parecer-pdf]').onclick = function () { PA.pdf(t, p); };
      var r = el.querySelector('[data-parecer-reenviar]'); if (r) r.onclick = function () { r.disabled = true; PA.enviar(t, p, function () { salvar('Consideração da Direção: envio'); }).then(redesenhar, redesenhar); };
    });
  };
})();

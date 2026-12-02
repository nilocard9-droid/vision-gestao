/* VISION — considerações da Direção no PROJETO.
   Só diretores registram. Ficam no projeto (p.consideracoes) e vão por e-mail, com PDF, para o chefe do projeto
   e os coordenadores. Aparecem na página do projeto e na Validação, para quem decide o selo. */
(function () {
  'use strict';
  var V = window.V, X = V.X, esc = V.esc, ic = V.ic, CP = V.CONSID_PROJ = {};
  CP.pode = function (p) { return !!p && V.ehGestor() && !V.finalizado(p); };
  CP.lista = function (p) { return (p && p.consideracoes) || []; };
  CP.destinos = function (p) { var ids = [p.chefeId].concat(p.coordenadores || []).filter(function (id, i, a) { return id && a.indexOf(id) === i; }); return ids.map(function (id) { var u = V.usuario(id); return { id: id, nome: V.nome(id), email: (u && u.email) || '', papel: id === p.chefeId ? 'chefe do projeto' : 'coordenador' }; }); };
  function html(p, c) {
    return '<h2>Consideração da Direção — projeto</h2><table><tbody>' + [['Projeto', p.nome], ['Chefe', V.nome(p.chefeId)], ['Período', V.data(p.inicio) + ' a ' + V.data(p.fim)], ['Situação', p.aprovacao && p.aprovacao.status === 'pendente' ? 'Aguardando validação da Direção' : 'Ativo'], ['Consideração de', V.nome(c.autorId) + ' · ' + V.dataHora(c.em)]]
      .map(function (l) { return '<tr><th>' + esc(l[0]) + '</th><td>' + esc(l[1]) + '</td></tr>'; }).join('') + '</tbody></table><h3>Consideração</h3><p style="white-space:pre-wrap">' + esc(c.texto) + '</p>';
  }
  CP.enviar = function (p, c, salvar) {
    var ds = CP.destinos(p), para = ds.map(function (d) { return d.email; }).filter(Boolean);
    var marcar = function (st, erro) { c.email = { status: st, em: new Date().toISOString(), erro: erro || '' }; salvar(); };
    var corpo = 'Olá,\n\n' + V.nome(c.autorId) + ' registrou uma consideração da Direção sobre o projeto "' + p.nome + '".\n\nCONSIDERAÇÃO\n' + c.texto + '\n\nO PDF segue em anexo. Abra o VISION para ver o projeto completo.\n\n— VISION · ' + (V.S.org.nome || '');
    if (!para.length) { marcar('sem-email'); V.toast('Chefe e coordenadores sem e-mail: a consideração ficou só no projeto.'); return Promise.resolve(); }
    if (V.modoDemo) { marcar('demo'); V.toast(V.PUBLICO ? 'Consideração registrada no projeto.' : 'Consideração registrada. Na demonstração o e-mail não é enviado.'); return Promise.resolve(); }
    if (!(V.AUTO && V.AUTO.configurado())) return X.mandarPdf({ titulo: 'Consideração da Direção — ' + p.nome, html: html(p, c), para: para, corpo: corpo, aoEnviar: function () { marcar('enviado'); } });
    V.toast('Enviando a consideração…');
    return X.docPdf('Consideração da Direção', p.nome, html(p, c)).catch(function () { return null; })
      .then(function (pdf) { return V.AUTO.enviar({ tipo: 'parecer', para: para, assunto: '[VISION] Consideração da Direção: ' + p.nome, corpo: corpo }, pdf ? { nome: pdf.nome, dataUrl: pdf.dataUrl } : null); })
      .then(function () { marcar('enviado'); V.toast('Consideração enviada para ' + ds.map(function (d) { return d.nome.split(' ')[0]; }).join(' e ') + '.'); })
      .catch(function (e) { marcar('falhou', e.message); V.toast('Consideração registrada, mas o e-mail falhou: ' + e.message); });
  };
  var ROT = { enviado: ['b-ok', 'e-mail enviado'], demo: ['', 'e-mail desligado'], 'sem-email': ['b-warn', 'sem e-mail cadastrado'], falhou: ['b-bad', 'e-mail falhou'] };
  /* bloco reutilizável: lista + formulário (diretores) */
  CP.bloco = function (p, compacto) {
    var l = CP.lista(p), ds = CP.destinos(p);
    return '<div class="cp-bloco" data-cp="' + p.id + '"><h3>' + ic('escudo', 'ic-sm') + ' Considerações da Direção <small class="muted">(' + l.length + ')</small></h3>' +
      (l.length ? '<div class="timeline">' + l.slice(0, compacto ? 3 : 50).map(function (c) { var e = c.email && ROT[c.email.status]; return '<div class="tl-item parecer">' + V.avatar(c.autorId, 'sm') + '<div class="tl-b"><div class="tl-h"><b>' + esc(V.nome(c.autorId)) + '</b><span>' + V.dataHora(c.em) + '</span>' + (e ? '<span class="badge ' + e[0] + '">' + e[1] + '</span>' : '') + '</div><p style="white-space:pre-wrap">' + esc(c.texto) + '</p></div></div>'; }).join('') + '</div>' : '<small class="muted">Nenhuma consideração registrada.</small>') +
      (CP.pode(p) ? '<label class="field" style="margin-top:8px"><span>Nova consideração (vai por e-mail para ' + ds.map(function (d) { return esc(d.nome) + ' — ' + d.papel + (d.email ? '' : ', sem e-mail'); }).join('; ') + ')</span><textarea class="input" rows="2" data-cp-txt placeholder="Ex.: Antes do selo, detalhar custo da obra e fonte de recurso; alinhar com o KPI de pacientes particulares."></textarea></label><div class="row end" style="margin-top:6px"><button class="btn gold sm" data-cp-ok>' + ic('enviar', 'ic-sm') + 'Registrar e enviar</button></div>' : '') + '</div>';
  };
  CP.ligar = function (raiz, aoMudar) {
    V.$$('[data-cp]', raiz).forEach(function (b) {
      var p = V.projeto(b.dataset.cp), ok = b.querySelector('[data-cp-ok]'); if (!p || !ok) return;
      ok.onclick = function () {
        var txt = b.querySelector('[data-cp-txt]').value.trim(); if (txt.length < 5) { V.toast('Escreva a consideração.'); return; }
        V.LGPD.conferirTexto(txt).then(function (pode) {
          if (!pode) return; ok.disabled = true;
          var c = { id: V.uid(), autorId: V.eu.id, em: new Date().toISOString(), texto: txt };
          p.consideracoes = [c].concat(CP.lista(p));
          var salvar = function () { V.salvar(); V.registrar('Consideração da Direção no projeto', p.nome); };
          salvar(); CP.enviar(p, c, salvar).then(aoMudar, aoMudar);
        });
      };
    });
  };
})();

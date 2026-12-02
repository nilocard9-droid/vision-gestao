/* VISION — selo de aprovação.
   Regras: diretores e administradores criam projetos e tarefas livremente.
   Coordenador: cria tarefas para si e para os seus liderados (hierarquia chefe → coordenados) de forma independente;
   projetos novos e tarefas para outras pessoas ficam "aguardando aprovação" até um diretor dar o selo.
   Enquanto pendente, só quem pediu e os diretores veem o item; não há aviso, cobrança nem prazo correndo. */
(function () {
  'use strict';
  var V = window.V, esc = V.esc, ic = V.ic;
  var AP = V.APROV = {};

  AP.pendente = function (x) { return !!(x && x.aprovacao && x.aprovacao.status === 'pendente'); };
  AP.recusado = function (x) { return !!(x && x.aprovacao && x.aprovacao.status === 'recusado'); };
  AP.bloqueado = function (x) { return AP.pendente(x) || AP.recusado(x); };
  /* tarefa "em espera": ela própria pendente/recusada ou dentro de projeto ainda não aprovado */
  AP.emEspera = function (t) { return AP.bloqueado(t) || AP.bloqueado(V.projeto(t && t.projetoId)); };

  /* precisa de selo? */
  AP.precisa = function (tipo, obj) {
    var eu = V.eu; if (!eu || V.ehGestor()) return false;
    if (tipo === 'projeto') return true;
    if (AP.bloqueado(V.projeto(obj.projetoId))) return true; // projeto ainda sem selo
    var r = obj.responsavelId;
    return !(r === eu.id || V.subordinados(eu.id).indexOf(r) >= 0); // liderados: independente
  };
  /* aplica a regra no momento da criação */
  AP.marcar = function (tipo, obj) {
    obj.criadorId = obj.criadorId || (V.eu && V.eu.id);
    if (AP.precisa(tipo, obj)) obj.aprovacao = { status: 'pendente', pedidoPor: V.eu.id, pedidoEm: new Date().toISOString() };
    else obj.aprovacao = { status: 'aprovado', por: V.eu.id, em: new Date().toISOString(), automatico: true };
    return obj.aprovacao.status === 'pendente';
  };

  AP.fila = function () {
    var ps = V.S.projetos.filter(AP.pendente), ts = V.S.tarefas.filter(function (t) { return AP.pendente(t) && !AP.pendente(V.projeto(t.projetoId)); });
    if (V.ehGestor()) return { projetos: ps, tarefas: ts };
    return { projetos: ps.filter(function (p) { return p.criadorId === V.eu.id; }), tarefas: ts.filter(function (t) { return t.criadorId === V.eu.id; }) };
  };
  AP.contagem = function () { var f = AP.fila(); return f.projetos.length + f.tarefas.length; };

  /* selo visual */
  AP.selo = function (x) {
    if (!x || !x.aprovacao) return '';
    var a = x.aprovacao;
    if (a.status === 'pendente') return '<span class="badge b-warn selo">' + ic('relogio', 'ic-sm') + 'Aguardando aprovação</span>';
    if (a.status === 'recusado') return '<span class="badge b-bad selo" title="' + esc(a.motivo || '') + '">' + ic('x', 'ic-sm') + 'Recusado por ' + esc(V.nome(a.por)) + '</span>';
    if (!a.automatico) return '<span class="badge b-gold selo" title="' + esc('Aprovado em ' + V.dataHora(a.em)) + '">' + ic('escudo', 'ic-sm') + 'Aprovado por ' + esc(V.nome(a.por)) + '</span>';
    return '';
  };

  function registrarDecisao(x, status, motivo) {
    x.aprovacao = Object.assign({}, x.aprovacao, { status: status, por: V.eu.id, em: new Date().toISOString(), motivo: motivo || '', automatico: false });
  }
  AP.aprovarProjeto = function (p) {
    registrarDecisao(p, 'aprovado');
    var ts = V.S.tarefas.filter(function (t) { return t.projetoId === p.id && AP.pendente(t); });
    ts.forEach(function (t) { registrarDecisao(t, 'aprovado'); t.atualizacoes.unshift({ id: V.uid(), autorId: V.eu.id, em: t.aprovacao.em, texto: 'Aprovada com o projeto "' + p.nome + '".' }); });
    V.salvar(); V.registrar('Projeto aprovado', p.nome);
    V.BRIEF.novoProjeto(p); avisarSolicitante(p.criadorId, 'aprovado', 'projeto "' + p.nome + '"');
  };
  AP.aprovarTarefa = function (t) {
    registrarDecisao(t, 'aprovado');
    t.atualizacoes.unshift({ id: V.uid(), autorId: V.eu.id, em: t.aprovacao.em, texto: 'Selo de aprovação concedido por ' + V.nome(V.eu.id) + '.' });
    V.salvar(); V.registrar('Ação aprovada', t.titulo);
    V.BRIEF.novaTarefa(t); avisarSolicitante(t.criadorId, 'aprovada', 'ação "' + t.titulo + '"');
  };
  AP.recusar = function (x, tipo, motivo) {
    registrarDecisao(x, 'recusado', motivo);
    if (tipo === 'projeto') V.S.tarefas.forEach(function (t) { if (t.projetoId === x.id && AP.pendente(t)) registrarDecisao(t, 'recusado', 'Projeto recusado: ' + motivo); });
    V.salvar(); V.registrar(tipo === 'projeto' ? 'Projeto recusado' : 'Ação recusada', (x.nome || x.titulo) + ' — ' + motivo);
    avisarSolicitante(x.criadorId, 'recusado', (tipo === 'projeto' ? 'projeto "' + x.nome : 'ação "' + x.titulo) + '"', motivo);
  };
  /* reenvio após recusa (quem pediu ajusta e pede de novo) */
  AP.reenviar = function (x) { x.aprovacao = { status: 'pendente', pedidoPor: V.eu.id, pedidoEm: new Date().toISOString(), reenvio: true }; V.salvar(); AP.avisarGestores(x.nome ? 'projeto' : 'tarefa', x); };

  /* e-mails (se o envio automático estiver configurado) */
  function podeEnviar() { return V.AUTO && V.AUTO.configurado() && !V.modoDemo; }
  AP.avisarGestores = function (tipo, x) {
    if (!podeEnviar()) return;
    var mails = V.S.usuarios.filter(function (u) { return u.ativo !== false && (u.papel === 'gestor' || u.papel === 'admin') && u.email; }).map(function (u) { return u.email; });
    if (!mails.length) return;
    var nome = tipo === 'projeto' ? x.nome : x.titulo;
    V.AUTO.enviar({ tipo: 'aprovacao', para: mails, assunto: '[VISION] Aprovação pendente: ' + (tipo === 'projeto' ? 'novo projeto ' : 'nova ação ') + nome,
      corpo: V.nome(x.criadorId) + ' pediu o selo de aprovação para ' + (tipo === 'projeto' ? 'o projeto "' + nome + '".\n\nObjetivo: ' + (x.descricao || '—') + '\nChefe proposto: ' + V.nome(x.chefeId) : 'a ação "' + nome + '".\n\nResponsável: ' + V.nome(x.responsavelId) + '\nPrazo: ' + V.data(x.prazo)) +
        '\n\nAbra o VISION em Aprovações para aprovar ou recusar.\n\n— VISION' }).catch(function () { /* sem envio: fica na fila do app */ });
  };
  function avisarSolicitante(uid, decisao, alvo, motivo) {
    var u = V.usuario(uid); if (!podeEnviar() || !u || !u.email || u.id === V.eu.id) return;
    V.AUTO.enviar({ tipo: 'decisao', para: [u.email], assunto: '[VISION] Seu pedido foi ' + decisao + ': ' + alvo,
      corpo: 'Olá, ' + u.nome.split(' ')[0] + '.\n\nO ' + alvo + ' foi ' + decisao + ' por ' + V.nome(V.eu.id) + '.' + (motivo ? '\nMotivo: ' + motivo : '') + '\n\n— VISION' }).catch(function () { /* ok */ });
  }

  /* ----- tela de aprovações ----- */
  V.telas.aprovacoes = function (main) {
    var g = V.ehGestor(), f = AP.fila();
    var recusados = g ? [] : V.S.projetos.filter(function (p) { return AP.recusado(p) && p.criadorId === V.eu.id; }).map(function (p) { return { tipo: 'projeto', x: p }; })
      .concat(V.S.tarefas.filter(function (t) { return AP.recusado(t) && t.criadorId === V.eu.id && !AP.recusado(V.projeto(t.projetoId)); }).map(function (t) { return { tipo: 'tarefa', x: t }; }));
    function cartao(tipo, x) {
      var p = tipo === 'projeto' ? x : V.projeto(x.projetoId), filhas = tipo === 'projeto' ? V.S.tarefas.filter(function (t) { return t.projetoId === x.id; }) : [];
      return '<div class="card aprov" data-tipo="' + tipo + '" data-id="' + x.id + '"><div class="row" style="align-items:flex-start"><span class="aprov-ic">' + ic(tipo === 'projeto' ? 'projetos' : 'tarefas') + '</span><div style="flex:1;min-width:0">' +
        '<small class="muted">' + (tipo === 'projeto' ? 'Novo projeto' : 'Nova ação') + ' · pedido por <b>' + esc(V.nome(x.criadorId)) + '</b> em ' + V.dataHora((x.aprovacao || {}).pedidoEm) + '</small>' +
        '<h3 style="margin:2px 0 6px;font-size:17px">' + esc(tipo === 'projeto' ? x.nome : x.titulo) + '</h3>' +
        (tipo === 'projeto' ? '<p style="margin:0 0 6px;color:var(--ink-2)">' + esc(x.descricao || '') + '</p><small class="muted">Chefe: <b>' + esc(V.nome(x.chefeId)) + '</b> · Coordenadores: ' + esc((x.coordenadores || []).map(V.nome).join(', ') || '—') + ' · ' + V.data(x.inicio) + ' a ' + V.data(x.fim) + (filhas.length ? ' · ' + filhas.length + ' ação(ões) incluídas' : '') + '</small>'
          : '<small class="muted">Responsável: <b>' + esc(V.nome(x.responsavelId)) + '</b> · Prazo ' + V.data(x.prazo) + ' · ' + esc(V.prioNome(x.prioridade)) + (p ? ' · Projeto ' + esc(p.nome) : '') + '</small>' + (x.w5h2 && x.w5h2.why ? '<p style="margin:6px 0 0;font-size:13.5px">Por quê: ' + esc(x.w5h2.why) + '</p>' : '')) +
        (AP.recusado(x) ? '<div class="notice bad" style="margin-top:8px">' + ic('x') + '<div>Recusado por ' + esc(V.nome(x.aprovacao.por)) + ': ' + esc(x.aprovacao.motivo || '') + '</div></div>' : '') +
        (tipo === 'projeto' && filhas.length ? '<details class="aprov-acoes"><summary>' + ic('tarefas', 'ic-sm') + 'Ver as ' + filhas.length + ' ação(ões) do projeto</summary><div class="table-wrap"><table class="tb"><thead><tr><th>Ação</th><th>Responsável</th><th>Data limite</th><th>Prioridade</th></tr></thead><tbody>' + filhas.map(function (t) { return '<tr data-tarefa="' + t.id + '"><td>' + esc(t.titulo) + '</td><td>' + esc(V.nome(t.responsavelId)) + '</td><td class="num">' + V.data(t.prazo) + '</td><td>' + esc(V.prioNome(t.prioridade)) + '</td></tr>'; }).join('') + '</tbody></table></div></details>' : '') +
        (tipo === 'projeto' && V.CONSID_PROJ ? V.CONSID_PROJ.bloco(x, true) : '') +
        '</div></div><div class="row end aprov-botoes" style="margin-top:12px">' + (tipo === 'projeto' ? '<a class="btn" href="#/projetos/' + x.id + '">' + ic('olho') + 'Abrir o projeto completo</a><span class="spacer"></span>' : '') +
        (g ? '<button class="btn danger" data-recusar>' + ic('x') + 'Recusar</button><button class="btn gold" data-aprovar>' + ic('escudo') + 'Validar</button>'
          : AP.recusado(x) ? '<button class="btn" data-editar>' + ic('editar') + 'Ajustar</button><button class="btn primary" data-reenviar>' + ic('enviar') + 'Pedir de novo</button>' : '<span class="badge b-warn">' + ic('relogio', 'ic-sm') + 'Aguardando a direção</span>') + '</div></div>';
    }
    var itens = f.projetos.map(function (p) { return cartao('projeto', p); }).concat(f.tarefas.map(function (t) { return cartao('tarefa', t); }));
    main.insertAdjacentHTML('beforeend', '<p class="page-intro">' + (g ? 'Área de <b>validação da direção</b>: projetos criados por coordenadores (e ações para pessoas fora da equipe deles) só começam a valer depois que um Diretor valida. Projetos criados por Diretores não passam por aqui.' : 'Seus pedidos de validação. Projetos novos aguardam a validação da direção; ações para os seus liderados não precisam.') + '</p>' +
      (g && itens.length > 1 ? '<div class="row end" style="margin-bottom:12px"><button class="btn gold" data-todos>' + ic('escudo') + 'Aprovar todos (' + itens.length + ')</button></div>' : '') +
      (itens.length ? '<div class="grid">' + itens.join('') + '</div>' : '<div class="card empty">' + ic('escudo') + 'Nenhum pedido aguardando aprovação.</div>') +
      (recusados.length ? '<h2 class="sec-title">' + ic('x') + 'Recusados</h2><div class="grid">' + recusados.map(function (r) { return cartao(r.tipo, r.x); }).join('') + '</div>' : ''));
    V.$$('.aprov', main).forEach(function (c) {
      var tipo = c.dataset.tipo, x = tipo === 'projeto' ? V.projeto(c.dataset.id) : V.tarefa(c.dataset.id), q = function (s) { return c.querySelector(s); };
      if (q('[data-aprovar]')) q('[data-aprovar]').onclick = function () { if (tipo === 'projeto') AP.aprovarProjeto(x); else AP.aprovarTarefa(x); V.toast('Selo concedido.'); V.rota(); };
      if (q('[data-recusar]')) q('[data-recusar]').onclick = function () {
        V.janela({ titulo: 'Recusar pedido', corpo: '<label class="field"><span>Motivo (vai para quem pediu) *</span><textarea class="input" rows="3" data-m></textarea></label>', rodape: '<button class="btn danger" data-ok>' + ic('x') + 'Recusar</button>',
          aoAbrir: function (el, fechar) { el.querySelector('[data-ok]').onclick = function () { var m = el.querySelector('[data-m]').value.trim(); if (m.length < 5) { V.toast('Informe o motivo.'); return; } AP.recusar(x, tipo, m); fechar(); V.toast('Pedido recusado.'); V.rota(); }; } });
      };
      if (q('[data-reenviar]')) q('[data-reenviar]').onclick = function () { AP.reenviar(x); V.toast('Pedido reenviado aos diretores.'); V.rota(); };
      if (q('[data-editar]')) q('[data-editar]').onclick = function () { if (tipo === 'projeto') V.telas.formProjeto(x.id); else V.telas.formTarefa({ id: x.id }); };
    });
    if (V.CONSID_PROJ) V.CONSID_PROJ.ligar(main, function () { V.rota(); });
    var todos = main.querySelector('[data-todos]');
    if (todos) todos.onclick = function () {
      V.confirmar('Dar o selo de aprovação a todos os ' + itens.length + ' pedidos?', 'Aprovar todos').then(function (ok) {
        if (!ok) return; f.projetos.forEach(AP.aprovarProjeto); f.tarefas.forEach(AP.aprovarTarefa); V.toast('Todos aprovados.'); V.rota();
      });
    };
  };
})();

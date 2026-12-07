/* VISION — telas: painel, tarefas, projetos, equipe, cobranças e configurações. */
(function () {
  'use strict';
  var V = window.V, esc = V.esc, ic = V.ic, X = V.X, IA = V.IA;
  var T = V.telas = {};

  function salvarTarefa(t, acao) { if (t.status !== 'concluida') delete t.guardada; t.atualizadoEm = new Date().toISOString(); V.salvar(); V.registrar(acao || 'Ação atualizada', t.titulo); }
  function abertas(lista) { return lista.filter(function (t) { return t.status !== 'concluida' && t.status !== 'cancelada' && !V.APROV.emEspera(t); }); }
  function progressoProjeto(pid) {
    var ts = V.S.tarefas.filter(function (t) { return t.projetoId === pid && t.status !== 'cancelada'; });
    if (!ts.length) return 0; return Math.round(ts.reduce(function (a, t) { return a + (t.status === 'concluida' ? 100 : (+t.progresso || 0)); }, 0) / ts.length);
  }
  V.progressoProjeto = progressoProjeto;
  function responsaveisPossiveis(projetoId) {
    if (V.podeAdministrar()) return V.S.usuarios.filter(function (u) { return u.ativo !== false; });
    var ids = [V.eu.id].concat(V.subordinados(V.eu.id)), p = V.projeto(projetoId); // liderados + pessoas do projeto
    if (p) ids = ids.concat([p.chefeId], p.coordenadores || [], p.membros || []);
    return V.S.usuarios.filter(function (u) { return u.ativo !== false && ids.indexOf(u.id) >= 0; });
  }
  function streamDoc(el, promessa) { /* liga a resposta da IA a um elemento .doc */ }
  V.analiseIA = function (titulo, sistema, pedido) {
    if (!IA.exigir()) return;
    var ctrl = new AbortController(), texto = '';
    var j = V.janela({ titulo: titulo, largo: true, semFoco: true, voltar: true,
      corpo: '<div class="doc" data-saida><span class="typing"><i></i><i></i><i></i></span> <span class="muted">Analisando com ' + esc(IA.PROVEDORES[IA.provedor()].nome) + '…</span></div>',
      rodape: '<button class="btn" data-copiar>' + ic('copiar') + 'Copiar</button><button class="btn" data-word>' + ic('arquivo') + 'Word</button><button class="btn" data-x-mail>' + ic('email') + 'E-mail</button><button class="btn primary" data-x-pdf>' + ic('pdf') + 'PDF</button>',
      aoFechar: function () { ctrl.abort(); },
      aoAbrir: function (el) {
        el.querySelector('[data-copiar]').onclick = function () { V.copiar(texto); };
        X.saida(el.parentNode, function () { if (!texto) { V.toast('Aguarde a análise terminar.'); return null; } return { titulo: titulo, subtitulo: V.S.org.nome, html: V.md(texto) }; });
        el.querySelector('[data-word]').onclick = function () { X.word(titulo, titulo, V.S.org.nome, V.md(texto)); };
      } });
    var out = j.el.querySelector('[data-saida]');
    var oA = { sistema: sistema, mensagens: [{ papel: 'user', partes: [{ tipo: 'texto', texto: pedido }] }], sinal: ctrl.signal };
    IA.conversar(Object.assign({}, oA, { aoParcial: function (t) { out.innerHTML = V.md(t); } }))
      .then(function (t) { return IA.conferir(oA, t, function (e) { out.innerHTML = V.md(t) + '<div class="selo-base"><span class="typing"><i></i><i></i><i></i></span> ' + esc(e) + '</div>'; }); })
      .then(function (cf) { texto = cf.texto + (cf.situacao === 'avisos' ? '\n\n### Atenção: trechos sem base nos dados\n' + cf.semBase.map(function (x) { return '- ' + x.trecho + ' — ' + x.motivo; }).join('\n') : cf.situacao === 'nao' ? '\n\n*Conteúdo ainda não conferido com os dados.*' : ''); out.innerHTML = V.md(cf.texto) + IA.seloConferencia(cf); })
      .catch(function (e) { if (e.name !== 'AbortError') out.innerHTML = '<div class="notice bad">' + ic('alerta') + '<div>' + esc(e.message) + '</div></div>'; });
  };
  var SIS_GESTAO = 'Você é o VISION, consultor sênior de gestão estratégica e qualidade hospitalar (PDCA, 5W2H, Ishikawa, OKR, gestão à vista). Seja objetivo, prático e use markdown com títulos curtos, listas e tabelas quando úteis.';

  /* ================= PAINEL ================= */
  T.painel = function (main) {
    var ts = V.tarefasVisiveis(), ab = abertas(ts), cfg = V.S.config.cobranca;
    var atras = ab.filter(function (t) { return V.situacao(t).id === 'atrasada'; }), vence = ab.filter(function (t) { return V.situacao(t).id === 'vence'; }), paradas = ab.filter(function (t) { return V.situacao(t).id === 'parada'; });
    var concl = ts.filter(function (t) { return t.status === 'concluida'; }), taxa = ts.length ? Math.round(concl.length * 100 / ts.filter(function (t) { return t.status !== 'cancelada'; }).length) : 0;
    var projs = V.projetosVisiveis().filter(function (p) { return p.status !== 'concluido'; });
    var minhas = ab.filter(function (t) { return t.responsavelId === V.eu.id; });
    var visao = V.ehGestor() ? 'Visão geral da instituição' : V.eu.papel === 'coordenador' ? 'Seus projetos e coordenados' : 'Suas ações';

    // gráficos
    var porStatus = V.STATUS.filter(function (s) { return s.id !== 'cancelada'; });
    /* status das ações: as atrasadas saem do seu status e viram uma fatia própria (vermelha), antes de Concluída */
    var ehAtras = function (t) { return t.status !== 'concluida' && t.status !== 'cancelada' && !V.APROV.emEspera(t) && V.situacao(t).id === 'atrasada'; };
    var stAb = porStatus.filter(function (s) { return s.id !== 'concluida'; }), stCo = porStatus.filter(function (s) { return s.id === 'concluida'; });
    var CORES_ST = { afazer: '#8A9BA8', andamento: '#2C6FA3', aguardando: '#E0A526', concluida: '#2F8A5F' };
    /* 1) prazo: três grupos que não se sobrepõem (cada ação entra em um só) */
    var tsV = ts.filter(function (t) { return t.status !== 'cancelada'; });
    var nConc = tsV.filter(function (t) { return t.status === 'concluida'; }).length, nFora = tsV.filter(ehAtras).length, nDentro = tsV.length - nConc - nFora;
    var gPrazo = { tipo: 'rosca', vertical: true, centro: 'ações', alerta: 1, rotulos: ['Dentro do prazo', 'Fora do prazo', 'Concluídas'],
      series: [{ nome: 'Ações', valores: [nDentro, nFora, nConc], cores: ['#2C6FA3', '#E5534B', '#2F8A5F'] }], links: ['#/tarefas?f=dentroprazo', '#/tarefas?f=atrasada', '#/tarefas?f=concluidas'] };
    /* 2) comparativo das abertas por status: dentro × fora do prazo em cada um */
    var gComp = { tipo: 'empilhado', vazio: 'Nenhuma ação aberta no momento.', rotulos: stAb.map(function (s) { return s.nome; }), series: [
      { nome: 'Dentro do prazo', cor: '#2C6FA3', valores: stAb.map(function (s) { return ts.filter(function (t) { return t.status === s.id && !ehAtras(t); }).length; }) },
      { nome: 'Fora do prazo', cor: '#E5534B', valores: stAb.map(function (s) { return ts.filter(function (t) { return t.status === s.id && ehAtras(t); }).length; }) }],
      links: [stAb.map(function (s) { return '#/tarefas?status=' + s.id + '&f=naoatrasada'; }), stAb.map(function (s) { return '#/tarefas?status=' + s.id + '&f=atrasada'; })] };
    var gStatus = { tipo: 'rosca', vertical: true, centro: 'ações', rotulos: stAb.map(function (s) { return s.nome; }).concat(['Atrasada']).concat(stCo.map(function (s) { return s.nome; })),
      series: [{ nome: 'Ações', valores: stAb.map(function (s) { return ts.filter(function (t) { return t.status === s.id && !ehAtras(t); }).length; }).concat([ts.filter(ehAtras).length]).concat(stCo.map(function (s) { return ts.filter(function (t) { return t.status === s.id; }).length; })),
        cores: stAb.map(function (s) { return CORES_ST[s.id] || '#8A9BA8'; }).concat(['#E5534B']).concat(stCo.map(function (s) { return CORES_ST[s.id] || '#2F8A5F'; })) }], alerta: stAb.length,
      links: stAb.map(function (s) { return '#/tarefas?status=' + s.id + '&f=naoatrasada'; }).concat(['#/tarefas?f=atrasada']).concat(stCo.map(function (s) { return '#/tarefas?status=' + s.id; })) };
    var pv = projs.slice(0, 8);
    var gProj = { tipo: 'empilhado', rotulos: pv.map(function (p) { return p.nome; }), series: [
      { nome: 'Concluídas', cor: '#2F8A5F', valores: pv.map(function (p) { return ts.filter(function (t) { return t.projetoId === p.id && t.status === 'concluida'; }).length; }) },
      { nome: 'No prazo', cor: '#164C72', valores: pv.map(function (p) { return ab.filter(function (t) { return t.projetoId === p.id && ['emdia', 'vence'].indexOf(V.situacao(t).id) >= 0; }).length; }) },
      { nome: 'Paradas', cor: '#D9682B', valores: pv.map(function (p) { return paradas.filter(function (t) { return t.projetoId === p.id; }).length; }) },
      { nome: 'Atrasadas', cor: '#B8322A', valores: pv.map(function (p) { return atras.filter(function (t) { return t.projetoId === p.id; }).length; }) }],
      links: ['concluidas', 'noprazo', 'parada', 'atrasada'].map(function (f) { return pv.map(function (p) { return '#/tarefas?projeto=' + p.id + '&f=' + f; }); }),
      linksRotulo: pv.map(function (p) { return '#/projetos/' + p.id; }) };
    var resp = {}; ab.forEach(function (t) { resp[t.responsavelId] = resp[t.responsavelId] || { a: 0, x: 0 }; resp[t.responsavelId].a++; if (V.situacao(t).id === 'atrasada') resp[t.responsavelId].x++; });
    var rk = Object.keys(resp).sort(function (a, b) { return resp[b].a - resp[a].a; }).slice(0, 8);
    var gResp = { tipo: 'barras-h', rotulos: rk.map(V.nome), series: [{ nome: 'Abertas', valores: rk.map(function (k) { return resp[k].a; }), cores: rk.map(function (k) { return resp[k].x ? '#B8322A' : '#164C72'; }) }] };
    var semanas = [], vals = []; for (var w = 7; w >= 0; w--) { var ini = new Date(V.hoje().getTime() - (w * 7 + 6) * 86400000), fim = new Date(V.hoje().getTime() - w * 7 * 86400000 + 86399999);
      semanas.push(ini.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })); vals.push(concl.filter(function (t) { var d = new Date(t.concluidaEm || t.atualizadoEm); return d >= ini && d <= fim; }).length); }
    var gSem = { tipo: 'linha', vazio: 'Nenhuma ação concluída nas últimas semanas.', rotulos: semanas, series: [{ nome: 'Concluídas', valores: vals, cor: '#B88A4A' }] };
    var atencao = ab.filter(V.precisaCobranca).sort(function (a, b) { var o = { atrasada: 0, parada: 1, vence: 2 }; return o[V.situacao(a).id] - o[V.situacao(b).id] || (V.situacao(b).dias || 0) - (V.situacao(a).dias || 0); });

    function lista(arr, vazio) {
      if (!arr.length) return '<div class="empty">' + ic('check') + vazio + '</div>';
      return '<div class="att-list">' + arr.slice(0, 8).map(function (t) { var at = t.status !== 'concluida' && V.situacao(t).id === 'atrasada'; return '<div class="att' + (at ? ' att-atrasada' : '') + '" data-tarefa="' + t.id + '">' + V.avatar(t.responsavelId, 'sm') + '<div class="tt"><b>' + esc(t.titulo) + '</b><small>' + V.tagProjeto(t) + ' · ' + esc(V.nome(t.responsavelId)) + ' · ' + (at ? '<span class="prazo-atrasado">prazo ' + V.data(t.prazo) + ' · atrasada</span>' : 'prazo ' + V.data(t.prazo)) + '</small></div>' + V.badgeSit(t) + '</div>'; }).join('') + '</div>';
    }
    main.insertAdjacentHTML('beforeend',
      '<div class="row" style="margin-bottom:14px"><p class="page-intro" style="margin:0;flex:1">Olá, <b>' + esc(V.eu.nome.split(' ')[0]) + '</b>. ' + esc(visao) + ' — ' + V.data(V.iso()) + '.</p>' +
      X.botoesSaida('') + '<button class="btn" data-xl>' + ic('planilha') + 'Excel</button>' + (V.criaProjeto() ? '<button class="btn gold" data-novo-proj>' + ic('projetos') + 'Novo projeto</button>' + '<button class="btn" data-imp-proj>' + ic('subir') + 'Importar projeto</button>' : '') + '<button class="btn primary" data-nova>' + ic('mais') + 'Nova ação</button></div>' +
      (V.APROV.contagem() ? '<a class="notice warn" href="#/aprovacoes" style="margin-bottom:14px;text-decoration:none;color:inherit">' + ic('escudo') + '<div><b>' + V.APROV.contagem() + ' pedido(s) ' + (V.ehGestor() ? 'aguardando o seu selo de aprovação' : 'seus aguardando aprovação de um gestor') + '.</b> Clique para ver.</div></a>' : '') +
      '<div class="kpis">' +
      '<a class="card kpi hero-kpi lift" href="#/tarefas?f=abertas" style="text-decoration:none" title="Ações ainda não concluídas nem canceladas"><div class="lbl">' + ic('tarefas') + 'Ações abertas</div><div class="val num">' + ab.length + '</div><div class="sub">não concluídas · ' + projs.length + ' projetos em curso</div></a>' +
      '<a class="card kpi lift alerta" href="#/tarefas?f=atrasada" style="text-decoration:none" title="Ações abertas cujo prazo já passou"><div class="lbl">' + ic('alerta') + 'Atrasadas</div><div class="val num">' + atras.length + '</div><div class="sub">prazo já passou</div></a>' +
      '<a class="card kpi lift" href="#/tarefas?f=vence" style="text-decoration:none" title="Ações abertas com prazo nos próximos dias"><div class="lbl">' + ic('relogio') + 'Vencendo</div><div class="val num" style="color:var(--warn)">' + vence.length + '</div><div class="sub">prazo nos próximos ' + cfg.avisoDiasAntes + ' dias</div></a>' +
      '<a class="card kpi lift" href="#/tarefas?f=parada" style="text-decoration:none" title="Ações abertas sem registro de andamento recente"><div class="lbl">' + ic('sino') + 'Sem atualização</div><div class="val num" style="color:var(--late)">' + paradas.length + '</div><div class="sub">sem registro há ' + cfg.diasSemAtualizacao + '+ dias</div></a>' +
      '<a class="card kpi lift ok" href="#/tarefas?f=concluidas" style="text-decoration:none" title="Percentual das ações (exceto canceladas) já concluídas"><div class="lbl">' + ic('check') + 'Concluídas</div><div class="val num">' + taxa + '%</div><div class="sub">' + concl.length + ' de ' + ts.filter(function (t) { return t.status !== 'cancelada'; }).length + ' ações</div></a></div>' +
      '<div class="dash" style="margin-top:14px">' +
      '<div class="card s5 card-status"><h2>' + ic('alvo') + 'Prazo das ações</h2><small class="muted">Cada ação entra em um só grupo. Clique na fatia para ver a lista.</small>' + V.grafico(gPrazo) +
        '<h3 class="sub-graf">' + ic('grafico', 'ic-sm') + 'Abertas por status: dentro × fora do prazo</h3>' + V.grafico(gComp) + '</div>' +
      '<div class="card s7"><div class="card-head"><h2>' + ic('alerta') + 'Precisam de atenção</h2><a class="btn sm" href="#/cobrancas">' + ic('sino') + 'Cobranças</a></div>' + lista(atencao, 'Nada pendente. Tudo em dia!') + '</div>' +
      '<div class="card s7"><h2>' + ic('projetos') + 'Andamento por projeto</h2>' + (pv.length ? V.grafico(gProj) : '<div class="empty">Sem projetos ativos.</div>') + '</div>' +
      '<div class="card s5"><h2>' + ic('grafico') + 'Entregas por semana</h2>' + V.grafico(gSem) + '</div>' +
      (V.eu.papel !== 'colaborador' ? '<div class="card s6"><h2>' + ic('equipe') + 'Carga por responsável</h2>' + (rk.length ? V.grafico(gResp) + '<div class="legend"><span><i style="background:#B8322A"></i>com ação atrasada</span></div>' : '<div class="empty">Sem ações abertas.</div>') + '</div>' : '') +
      '<div class="card ' + (V.eu.papel !== 'colaborador' ? 's6' : 's12') + '"><h2>' + ic('usuario') + 'Minhas ações</h2>' + lista(minhas, 'Você não tem ações abertas.') + '</div>' +
      '<div class="card s12"><div class="card-head"><h2>' + ic('projetos') + 'Projetos</h2><a class="btn sm" href="#/projetos">Ver todos ' + ic('seta', 'ic-sm') + '</a></div><div class="proj-grid">' +
      projs.slice(0, 6).map(cardProjeto).join('') + (projs.length ? '' : '<div class="empty">Nenhum projeto.</div>') + '</div></div></div>');
    main.querySelector('[data-nova]').onclick = function () { T.formTarefa(); };
    var np = main.querySelector('[data-novo-proj]'); if (np) np.onclick = function () { T.formProjeto(); };
    main.querySelector('[data-xl]').onclick = function () { X.excel('VISION - ações ' + V.iso(), [{ nome: 'Ações', linhas: X.tarefasParaLinhas(ts) }]); };
    X.saida(main, { titulo: 'Painel de gestão', subtitulo: V.S.org.nome + ' · ' + V.data(V.iso()), html: X.htmlPainel });
  };

  function cardProjeto(p) {
    var ts = V.S.tarefas.filter(function (t) { return t.projetoId === p.id; }), ab = abertas(ts), at = ab.filter(function (t) { return V.situacao(t).id === 'atrasada'; }).length, pr = progressoProjeto(p.id);
    return '<a class="card proj lift" href="#/projetos/' + p.id + '" style="text-decoration:none;color:inherit"><div class="ph"><span class="cor" style="background:' + (p.cor || '#164C72') + '"></span><h3>' + esc(p.nome) + '</h3>' + V.APROV.selo(p) + (V.finalizado(p) ? '<span class="badge b-gold">' + ic('escudo', 'ic-sm') + 'Finalizado ' + (p.finalizadoEm ? V.data(p.finalizadoEm.slice(0, 10)) : '') + '</span>' : '') + (at && !V.finalizado(p) ? '<span class="badge b-bad">' + at + ' atrasada' + (at > 1 ? 's' : '') + '</span>' : '') + '</div>' + (V.ESTR && V.ESTR.seloEixos ? V.ESTR.seloEixos(p) : '') + (V.ESTR && V.ESTR.botaoKpis ? '<div class="proj-kpis">' + V.ESTR.botaoKpis(p) + '</div>' : '') +
      (p.descricao ? '<p>' + esc(p.descricao.slice(0, 120)) + (p.descricao.length > 120 ? '…' : '') + '</p>' : '') +
      '<div><div class="row" style="justify-content:space-between;font-size:12.5px;margin-bottom:4px"><span class="muted">' + ts.length + ' ações · ' + ab.length + ' abertas</span><b class="num">' + pr + '%</b></div>' + V.barra(pr, pr === 100) + '</div>' +
      '<div class="row" style="font-size:12.5px">' + V.avatar(p.chefeId, 'sm') + '<span><b>' + esc(V.nome(p.chefeId)) + '</b><br><span class="muted">Chefe do projeto</span></span><span class="spacer"></span><span class="avs">' + (p.coordenadores || []).slice(0, 4).map(function (c) { return V.avatar(c, 'sm'); }).join('') + '</span></div>' +
      (V.lideraProjeto(p) && !V.finalizado(p) ? '<div class="proj-acoes"><button class="btn sm primary" type="button" data-nova-acao="' + p.id + '">' + ic('mais', 'ic-sm') + 'Nova ação</button></div>' : '') + '<div class="proj-acoes">' + V.W5H2.icone('projeto', p.id) + '</div></a>';
  }
  T.cardProjeto = cardProjeto;

  /* ================= TAREFAS ================= */
  var filtros = { q: '', projeto: '', resp: '', status: '', sit: '', vista: 'lista' };
  T.tarefas = function (main, params) {
    if (params && params.projeto) { filtros.projeto = params.projeto; filtros.sit = params.f || ''; filtros.resp = ''; filtros.status = ''; filtros.q = ''; }
    else if (params && params.f) { filtros.sit = params.f; filtros.status = ''; filtros.projeto = ''; filtros.resp = ''; filtros.q = ''; } // link de gráfico/indicador: só o filtro dele, igual ao número mostrado
    if (params && params.status && V.STATUS.some(function (s) { return s.id === params.status; })) { filtros.status = params.status; filtros.sit = ['naoatrasada', 'atrasada'].indexOf(params.f) >= 0 ? params.f : ''; filtros.projeto = ''; filtros.resp = ''; filtros.q = ''; }
    try { filtros.vista = localStorage.getItem('vision-vista') || filtros.vista; } catch (e) { /* sem storage */ }
    var projs = V.projetosVisiveis(), users = V.usuariosVisiveis();
    main.insertAdjacentHTML('beforeend',
      '<div class="row" style="margin-bottom:12px"><label class="search-box"><span class="sr">Buscar</span>' + ic('busca') + '<input class="input" data-f="q" placeholder="Buscar ação, descrição…" value="' + esc(filtros.q) + '"></label>' +
      '<select class="input" data-f="projeto" style="width:auto;max-width:220px">' + V.opcoes(projs.map(function (p) { return { id: p.id, nome: p.nome }; }), filtros.projeto, 'Todos os projetos') + '</select>' +
      (V.eu.papel !== 'colaborador' ? '<select class="input" data-f="resp" style="width:auto;max-width:200px">' + V.opcoes(users.map(function (u) { return { id: u.id, nome: u.nome }; }), filtros.resp, 'Todos os responsáveis') + '</select>' : '') +
      '<select class="input" data-f="status" style="width:auto">' + V.opcoes(V.STATUS, filtros.status, 'Todos os status') + '</select><span class="spacer"></span>' +
      '<div class="seg" role="group" aria-label="Visualização"><button data-vista="lista">' + ic('lista', 'ic-sm') + 'Lista</button><button data-vista="kanban">' + ic('kanban', 'ic-sm') + 'Quadro</button><button data-vista="gantt">' + ic('gantt', 'ic-sm') + 'Cronograma</button></div></div>' +
      '<div class="row" style="margin-bottom:14px"><div class="chips" data-sits>' +
      [['', 'Todas'], ['abertas', 'Abertas'], ['minhas', 'Minhas'], ['noprazo', 'No prazo'], ['atrasada', 'Atrasadas'], ['vence', 'Vencendo'], ['parada', 'Sem atualização'], ['concluidas', 'Concluídas']].map(function (c) { return '<button class="chip" data-sit="' + c[0] + '">' + c[1] + '</button>'; }).join('') +
      '</div><span class="spacer"></span><a class="btn" href="#/busca" title="Busca com todos os filtros (Ctrl+K)">' + ic('busca') + 'Busca avançada</a><button class="btn ai-btn" data-plano>' + ic('ia') + 'Plano de ação com IA</button><button class="btn" data-xl>' + ic('planilha') + 'Excel</button>' + X.botoesSaida('') + '<button class="btn primary" data-nova>' + ic('mais') + 'Nova ação</button></div>' +
      '<div data-lista></div>');
    var alvo = main.querySelector('[data-lista]');
    function filtradas() {
      var q = filtros.q.toLowerCase();
      return V.tarefasVisiveis().filter(function (t) {
        if (V.guardada(t)) return false; // fica só na pasta do projeto
        if (filtros.projeto && t.projetoId !== filtros.projeto) return false;
        if (filtros.resp && t.responsavelId !== filtros.resp) return false;
        if (filtros.status && t.status !== filtros.status) return false;
        var s = V.situacao(t).id, espera = !!(V.APROV && V.APROV.emEspera(t)); // à espera do selo: fora das contas de abertas/atrasadas, como no painel
        if (filtros.sit === 'abertas' && (t.status === 'concluida' || t.status === 'cancelada' || espera)) return false;
        if (['atrasada', 'vence', 'parada', 'noprazo'].indexOf(filtros.sit) >= 0 && espera) return false;
        if (filtros.sit === 'minhas' && t.responsavelId !== V.eu.id) return false;
        if (filtros.sit === 'concluidas' && t.status !== 'concluida') return false;
        if (['atrasada', 'vence', 'parada'].indexOf(filtros.sit) >= 0 && s !== filtros.sit) return false;
        if (filtros.sit === 'noprazo' && ['emdia', 'vence'].indexOf(s) < 0) return false;
        if (filtros.sit === 'naoatrasada' && s === 'atrasada' && !espera) return false;
        if (filtros.sit === 'dentroprazo' && (t.status === 'concluida' || t.status === 'cancelada' || (s === 'atrasada' && !espera))) return false;
        if (q && (t.titulo + ' ' + (t.descricao || '') + ' ' + V.nome(t.responsavelId)).toLowerCase().indexOf(q) < 0) return false;
        return true;
      }).sort(function (a, b) { return (a.status === 'concluida') - (b.status === 'concluida') || String(a.prazo || '9').localeCompare(String(b.prazo || '9')); });
    }
    function desenhar() {
      V.$$('[data-vista]', main).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.vista === filtros.vista); });
      V.$$('[data-sit]', main).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.sit === filtros.sit); });
      var lista = filtradas();
      alvo.innerHTML = filtros.vista === 'kanban' ? kanban(lista) : filtros.vista === 'gantt' ? '<div class="card"><h2>' + ic('gantt') + 'Cronograma de Ações</h2>' + gantt(lista) + '</div>' : tabela(lista);
      /* filtro de status ativo (ex.: clique no gráfico do Painel): deixa claro que há outras ações */
      if (filtros.status) {
        var tot = V.tarefasVisiveis().filter(function (t) { return !V.guardada(t); }).length;
        alvo.insertAdjacentHTML('afterbegin', '<div class="notice" style="margin-bottom:12px">' + ic('busca') + '<div>Mostrando só as ações <b>' + esc(V.statusNome(filtros.status)) + '</b>: ' + lista.length + ' de ' + tot + ' ações. As outras continuam no sistema.</div><button class="btn sm" type="button" data-ver-todas>' + ic('lista', 'ic-sm') + 'Ver todas as ações</button></div>');
        alvo.querySelector('[data-ver-todas]').onclick = function () { filtros.status = ''; var sel = main.querySelector('[data-f="status"]'); if (sel) sel.value = ''; if (/[?&]status=/.test(location.hash)) location.hash = '#/tarefas'; else desenhar(); };
      }
      var gs = V.tarefasVisiveis().filter(function (t) { return V.guardada(t) && (!filtros.projeto || t.projetoId === filtros.projeto); });
      if (filtros.sit === 'dentroprazo') alvo.insertAdjacentHTML('afterbegin', '<div class="notice" style="margin-bottom:12px">' + ic('check') + '<div>Ações abertas <b>dentro do prazo</b>, igual ao gráfico do painel. As fora do prazo estão em <a href="#/tarefas?f=atrasada" style="color:#E5534B;font-weight:700">Atrasadas</a>.</div></div>');
      if (filtros.sit === 'atrasada' && filtros.status) alvo.insertAdjacentHTML('afterbegin', '<div class="notice" style="margin-bottom:12px">' + ic('alerta') + '<div>Ações <b>' + esc(V.statusNome(filtros.status)) + '</b> <b style="color:#E5534B">fora do prazo</b>, igual ao gráfico do painel.</div></div>');
      if (filtros.sit === 'naoatrasada') alvo.insertAdjacentHTML('afterbegin', '<div class="notice" style="margin-bottom:12px">' + ic('alerta') + '<div>Mostrando só as ações <b>sem atraso</b> deste status, igual ao gráfico do painel. As atrasadas estão em <a href="#/tarefas?f=atrasada" style="color:#E5534B;font-weight:700">Atrasadas</a>.</div></div>');
      if (gs.length && (!filtros.sit || filtros.sit === 'concluidas')) alvo.insertAdjacentHTML('beforeend', '<div class="notice" style="margin-top:12px">' + ic('projetos') + '<div>' + gs.length + (gs.length > 1 ? ' ações terminadas estão guardadas' : ' ação terminada está guardada') + ' na pasta do projeto: ' + gs.map(function (t) { return t.projetoId; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).map(function (x) { return '<a href="#/projetos/' + x + '">' + esc(V.projeto(x).nome) + '</a>'; }).join(', ') + '.</div></div>');
      if (filtros.vista === 'kanban') ligarKanban(alvo, desenhar);
    }
    V.$$('[data-f]', main).forEach(function (el) { el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', V.debounce(function () { filtros[el.dataset.f] = el.value; desenhar(); }, 120)); });
    V.$$('[data-vista]', main).forEach(function (b) { b.onclick = function () { filtros.vista = b.dataset.vista; try { localStorage.setItem('vision-vista', filtros.vista); } catch (e) { /* ok */ } desenhar(); }; });
    V.$$('[data-sit]', main).forEach(function (b) { b.onclick = function () { filtros.sit = b.dataset.sit; desenhar(); }; });
    main.querySelector('[data-nova]').onclick = function () { T.formTarefa({ projetoId: filtros.projeto }); };
    main.querySelector('[data-xl]').onclick = function () { X.excel('VISION - ações ' + V.iso(), [{ nome: 'Ações', linhas: X.tarefasParaLinhas(filtradas()) }]); };
    X.saida(main, function () { var l = filtradas(); return { titulo: 'Relatório de ações', subtitulo: l.length + ' ações · ' + V.data(V.iso()), html: X.tabelaHtml(X.tarefasParaLinhas(l).map(function (r) { return r.slice(0, 9); })) }; });
    main.querySelector('[data-plano]').onclick = function () { T.planoIA(filtros.projeto); };
    desenhar();
  };
  function tabela(lista) {
    if (!lista.length) return '<div class="card empty">' + ic('tarefas') + 'Nenhuma ação encontrada.</div>';
    return '<div class="table-wrap"><table class="tb"><thead><tr><th>Ação</th><th>Responsável</th><th>Criada em</th><th>Data limite</th><th>Status</th><th>Situação</th><th class="th-crono">Cronograma</th></tr></thead><tbody>' +
      lista.map(function (t) { var p = V.projeto(t.projetoId);
        return '<tr data-tarefa="' + t.id + '"><td><div class="t-title">' + esc(t.titulo) + '</div><div class="t-sub">' + V.tagProjeto(t) + ' · ' + V.badgePrio(t.prioridade) + ' ' + V.W5H2.icone('tarefa', t.id) + '</div></td>' +
          '<td><div class="row" style="flex-wrap:nowrap">' + V.avatar(t.responsavelId, 'sm') + '<span>' + esc(V.nome(t.responsavelId)) + '</span></div></td><td class="num">' + V.data(V.iso(t.criadoEm)) + '</td><td class="num"><b' + (V.vencida(t) ? ' style="color:var(--bad)"' : '') + '>' + V.data(t.prazo) + '</b>' + (t.prazoOriginal && t.prazoOriginal !== t.prazo ? '<div class="t-sub">original ' + V.data(t.prazoOriginal) + '</div>' : '') + '</td><td>' + V.badgeStatus(t.status) + '</td><td>' + V.badgeSit(t) + '</td>' +
          '<td class="td-crono">' + (botaoGuardar(t) ? '<div class="crono-v"><div class="gcron gmini">' + trilhoAcao(t).html + '</div>' + botaoGuardar(t) + '</div>' : '<div class="gcron gmini">' + trilhoAcao(t).html + '</div>') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function kanban(lista) {
    return '<div class="kanban">' + V.STATUS.filter(function (s) { return s.id !== 'cancelada' && (!filtros.status || s.id === filtros.status); }) /* filtro de status (ex.: clique no gráfico): só aquela faixa */.map(function (s) {
      var col = lista.filter(function (t) { return t.status === s.id; });
      return '<div class="kcol" data-col="' + s.id + '"><h3>' + V.badgeStatus(s.id) + '<span class="badge">' + col.length + '</span></h3>' + col.map(function (t) {
        return '<div class="kcard p-' + t.prioridade + '" draggable="' + V.podeAtualizarTarefa(t) + '" data-tarefa="' + t.id + '" data-id="' + t.id + '"><b>' + esc(t.titulo) + '</b><span class="kproj">' + V.tagProjeto(t) + '</span>' +
          '<div class="meta">' + V.badgeSit(t) + '<span>' + ic('cal', 'ic-sm') + ' ' + V.data(t.prazo) + '</span>' + V.W5H2.icone('tarefa', t.id) + '</div>' + (t.status !== 'concluida' ? V.barra(t.progresso) : '') +
          '<div class="meta">' + V.avatar(t.responsavelId, 'sm') + '<span>' + esc(V.nome(t.responsavelId)) + '</span>' + ((t.anexos || []).length ? '<span class="spacer"></span>' + ic('clipe', 'ic-sm') + (t.anexos.length) : '') + '</div></div>';
      }).join('') + '</div>';
    }).join('') + '</div>';
  }
  function ligarKanban(el, redesenhar) {
    var arrastado = null;
    V.$$('.kcard', el).forEach(function (c) {
      c.addEventListener('dragstart', function (e) { arrastado = c.dataset.id; c.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', arrastado); });
      c.addEventListener('dragend', function () { c.classList.remove('dragging'); });
    });
    V.$$('.kcol', el).forEach(function (col) {
      col.addEventListener('dragover', function (e) { e.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', function () { col.classList.remove('over'); });
      col.addEventListener('drop', function (e) {
        e.preventDefault(); col.classList.remove('over');
        var t = V.tarefa(arrastado || e.dataTransfer.getData('text/plain')); if (!t || t.status === col.dataset.col) return;
        var alvo = col.dataset.col;
        if (alvo === 'aguardando' && !t._motivoOk) { V.pedirMotivoAguardo(t, function (m) { t.motivoAguardo = m; t._motivoOk = true; col.dispatchEvent(new Event('drop')); delete t._motivoOk; }); arrastado = t.id; return; }
        if (V.vencida(t)) { if (!V.podeJustificar(t)) { V.toast('Ação vencida: aguardando ' + V.nome(t.responsavelId) + ' (responsável) registrar a justificativa.'); return; } V.justificarAtraso(t, { concluir: alvo === 'concluida' }, function () { if (alvo !== 'concluida' && t.status !== alvo) mudarStatus(t, alvo); redesenhar(); }); return; }
        mudarStatus(t, alvo); redesenhar();
      });
    });
  }
  function mudarStatus(t, st, texto) {
    var ant = t.status, m = st === 'aguardando' ? t.motivoAguardo : ''; t.status = st;
    var notaAg = V.aplicarAguardo(t, m); if (!texto && notaAg) texto = 'Status alterado: ' + V.statusNome(ant) + ' → ' + V.statusNome(st) + ' · ' + notaAg; if (!texto && st === 'aguardando' && m) texto = 'Status alterado: ' + V.statusNome(ant) + ' → Aguardando · motivo: ' + m;
    if (st === 'concluida') { t.progresso = 100; t.concluidaEm = new Date().toISOString(); }
    t.atualizacoes = t.atualizacoes || [];
    t.atualizacoes.unshift({ id: V.uid(), autorId: V.eu.id, em: new Date().toISOString(), texto: texto || ('Status alterado: ' + V.statusNome(ant) + ' → ' + V.statusNome(st)), status: st, progresso: t.progresso });
    salvarTarefa(t, 'Status alterado'); V.toast('Status: ' + V.statusNome(st));
  }
  /* linha do tempo de uma ação (usada no cronograma, na lista de ações e no detalhe da ação) */
  function trilhoAcao(t) {
    var DIA = 864e5, hojeT = V.hoje().getTime();
    var dt = function (iso) { return new Date(iso + 'T00:00:00').getTime(); };
    var curto = function (x) { return x ? x.slice(8, 10) + '/' + x.slice(5, 7) : '—'; };
    if (!t.prazo) return { html: '<div class="notice warn" style="margin:0;padding:6px 10px">' + ic('cal', 'ic-sm') + '<div>Sem data limite — defina em Editar</div></div>', antigos: [] };
    if (!V.dataValida(t.prazo)) return { html: '<div class="notice bad" style="margin:0;padding:6px 10px">' + ic('alerta', 'ic-sm') + '<div>Data limite inválida</div></div>', antigos: [] };
    var feita = t.status === 'concluida', venc = V.vencida(t), pr = feita ? 100 : (t.progresso || 0);
      var criada = V.iso(t.criadoEm || new Date()), ini = dt(criada), lim = dt(t.prazo) + DIA; // a barra começa na data de elaboração da ação
      var reps = (t.reprogramacoes || []).filter(function (r) { return r.prazoAnterior && r.prazoAnterior !== t.prazo; });
      var antigos = reps.map(function (r) { return { d: r.prazoAnterior, x: dt(r.prazoAnterior) + DIA, r: r }; });
      /* escala própria da ação: do início até o maior entre data limite, hoje e prazos antigos */
      var a = Math.min(ini, hojeT, lim - DIA), z = Math.max.apply(null, [lim, hojeT + DIA].concat(antigos.map(function (o) { return o.x; })));
      var folga = Math.max(DIA, (z - a) * 0.06); a -= folga; z += folga;
      var span = z - a, pos = function (x) { return Math.max(0, Math.min(100, (x - a) * 100 / span)).toFixed(2); };
      var fimBarra = feita ? Math.min(lim, (t.concluidaEm ? new Date(t.concluidaEm).getTime() : lim)) : lim;
      var barra = '<div class="g2-barra st-' + (venc ? 'atrasada' : (t.status || 'afazer')) + '" style="left:' + pos(ini) + '%;width:' + Math.max(1, (Math.max(fimBarra, ini + DIA) - ini) * 100 / span).toFixed(2) + '%" title="' + esc('Elaborada em ' + V.data(criada) + ' · data limite ' + V.data(t.prazo) + ' · ' + pr + '%') + '"><i style="width:' + pr + '%"></i><em>' + pr + '%</em></div>';
      var atraso = venc ? '<div class="g2-atraso" style="left:' + pos(lim) + '%;width:' + Math.max(0.8, (hojeT + DIA - lim) * 100 / span).toFixed(2) + '%" title="' + esc('Atrasada há ' + (-V.diasAte(t.prazo)) + ' dia(s)') + '"></div>' : '';
      var linhas = antigos.map(function (o, i) {
        return '<button type="button" class="g2-lim antigo" data-just="' + t.id + '|' + o.d + '" style="left:' + pos(o.x) + '%" title="' + esc('Data limite anterior ' + V.data(o.d) + ' — clique para ver a justificativa') + '"><span>' + curto(o.d) + '</span></button>';
      }).join('') +
        '<span class="g2-lim ' + (feita ? 'ok' : venc ? 'venc' : 'neon') + '" style="left:' + pos(lim) + '%" title="' + esc((venc ? 'DATA LIMITE VENCIDA: ' : 'Data limite: ') + V.data(t.prazo)) + '"><span>' + curto(t.prazo) + '</span></span>' +
        '<span class="g2-hoje" style="left:' + pos(hojeT + DIA / 2) + '%" title="Hoje"><span>hoje</span></span>' +
        '<span class="g2-ini" style="left:' + pos(ini) + '%"><span>' + curto(criada) + '</span></span>';
    return { html: '<div class="g2-trilho">' + barra + atraso + linhas + '</div>', antigos: antigos };
  }
  /* Cronograma: cada ação tem a própria linha do tempo (escala própria, sem juntar datas).
     Barra horizontal amarela enquanto está em tempo hábil (verde se concluída).
     Linha vertical da data limite: azul neon pulsante antes de vencer; vermelho neon pulsante quando vence sem conclusão.
     Datas limite anteriores (reprogramadas): amarelo fosco; clique mostra a justificativa do atraso. */
  /* ✓ dourado: só em ação concluída, para o líder do projeto ou diretor */
  function botaoGuardar(t) {
    if (t.status !== 'concluida' || V.guardada(t) || V.arquivada(t) || !V.podeLiderar(t)) return '';
    return '<button class="v-ouro" data-nao-abre data-guardar="' + t.id + '" title="Tirar do cronograma e guardar na pasta do projeto" aria-label="Tirar do cronograma e guardar na pasta do projeto: ' + esc(t.titulo) + '">' + ic('check') + '</button>';
  }
  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-guardar],[data-devolver]'); if (!g || !V.eu) return;
    e.preventDefault(); e.stopPropagation();
    var id = g.dataset.guardar || g.dataset.devolver, t = V.tarefa(id); if (!t) return;
    if (!V.podeLiderar(t)) { V.toast('Só o líder do projeto ou um diretor pode fazer isso.'); return; }
    if (g.dataset.guardar) {
      if (!V.projeto(t.projetoId)) { V.toast('Esta ação não tem projeto. Edite a ação e escolha um projeto para guardá-la na pasta.'); return; }
      t.guardada = { em: new Date().toISOString(), por: V.eu.id }; salvarTarefa(t, 'Ação guardada na pasta do projeto'); V.toast('Ação guardada na pasta do projeto ' + V.projeto(t.projetoId).nome + '.');
    } else { delete t.guardada; salvarTarefa(t, 'Ação devolvida ao cronograma'); V.toast('Ação de volta ao cronograma.'); }
    var y = window.scrollY; V.rota(); window.scrollTo(0, y);
  }, true);
  function gantt(lista) {
    lista = lista.filter(function (t) { return !V.guardada(t); });
    lista = lista.filter(function (t) { return t.prazo; }).sort(function (x, y) { return String(x.prazo).localeCompare(String(y.prazo)); });
    if (!lista.length) return '<div class="empty">' + ic('gantt') + 'Defina a data limite nas ações para ver o cronograma.</div>';
    var DIA = 864e5, hojeT = V.hoje().getTime();
    var dt = function (iso) { return new Date(iso + 'T00:00:00').getTime(); };
    var curto = function (x) { return x ? x.slice(8, 10) + '/' + x.slice(5, 7) : '—'; };
    return '<div class="gantt gcron">' + lista.map(function (t) {
      var feita = t.status === 'concluida', venc = V.vencida(t), pr = feita ? 100 : (t.progresso || 0), pj = V.projeto(t.projetoId), sit = V.situacao(t);
      if (!V.dataValida(t.prazo)) { var pjx = V.projeto(t.projetoId); return '<div class="g2-linha" data-tarefa="' + t.id + '"><div class="g2-nome"><b>' + esc(t.titulo) + '</b>' +
        (V.contextoProjeto && t.projetoId === V.contextoProjeto ? '' : '<small class="gproj">' + (pjx ? '<i style="background:' + (pjx.cor || '#164C72') + '"></i><span class="rot">Projeto:</span> ' + esc(pjx.nome) : '<span class="rot">Projeto:</span> sem projeto') + '</small>') + '<small>' + esc(V.nome(t.responsavelId)) + '</small></div>' +
        (t.prazo ? '<div class="notice bad" style="margin:0">' + ic('alerta') + '<div><b>' + (pjx ? 'Projeto ' + esc(pjx.nome) : 'Ação sem projeto') + '</b> · ' + esc(t.titulo) + '<br>Data limite inválida (' + esc(t.prazo) + '). Abra a ação e corrija o ano em <b>Editar</b>.</div></div></div>'
          : '<div class="notice warn" style="margin:0">' + ic('cal') + '<div>Ação <b>sem data limite</b>: fica fora do cronograma até ter prazo. Abra a ação e defina em <b>Editar</b>.</div></div></div>'); }
      var tr = trilhoAcao(t), antigos = tr.antigos;
      return '<div class="g2-linha" data-tarefa="' + t.id + '">' +
        '<div class="g2-nome' + (botaoGuardar(t) ? ' com-v' : '') + '">' + botaoGuardar(t) + '<b title="' + esc(t.titulo) + '">' + esc(t.titulo) + '</b>' +
        (V.contextoProjeto && t.projetoId === V.contextoProjeto ? '' : '<small class="gproj">' + (pj ? '<i style="background:' + (pj.cor || '#164C72') + '"></i><span class="rot">Projeto:</span> ' + esc(pj.nome) : '<span class="rot">Projeto:</span> sem projeto') + '</small>') +
        '<small>' + (sit.id === 'atrasada' || sit.id === 'vence' || sit.id === 'parada' ? '<span class="badge ' + sit.cls + '">' + esc(sit.nome) + '</span> ' : '') + esc(V.nome(t.responsavelId)) + ' ' + V.W5H2.icone('tarefa', t.id) + '</small>' +
        '<small class="gdatas">criada ' + curto(V.iso(t.criadoEm)) + (antigos.length ? ' · <span class="ant">' + antigos.map(function (o) { return curto(o.d); }).join(' › ') + '</span>' : '') + ' · <b' + (venc ? ' class="venc"' : '') + '>limite ' + curto(t.prazo) + '</b></small></div>' +
        tr.html + '</div>';
    }).join('') +
      '<div class="legend"><span><i class="lg g2l-st-afazer"></i>a fazer</span><span><i class="lg g2l-st-andamento"></i>em andamento</span><span><i class="lg g2l-st-aguardando"></i>aguardando</span><span><i class="lg g2l-ok"></i>concluída</span><span><i class="lg g2l-st-atrasada"></i>atrasada</span><span><i class="lg g2l-neon"></i>data limite</span>' +
      '<span><i class="lg g2l-venc"></i>data limite vencida</span><span><i class="lg g2l-ant"></i>data limite anterior (clique: justificativa)</span><span><i class="lg g2l-atraso"></i>dias de atraso</span></div></div>';
  }
  /* clique na data limite antiga: mostra a justificativa do atraso (sem abrir a ação) */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-just]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var par = b.dataset.just.split('|'), t = V.tarefa(par[0]); if (!t) return;
    var r = (t.reprogramacoes || []).find(function (x) { return x.prazoAnterior === par[1]; }) || {};
    V.janela({ titulo: 'Justificativa do atraso', semFoco: true,
      corpo: '<div class="notice warn">' + ic('relogio') + '<div>' + V.tagProjeto(t, true) + '<br><b>' + esc(t.titulo) + '</b><br>Data limite anterior: <b>' + V.data(r.prazoAnterior) + '</b> → ' + (r.concluida ? 'concluída com atraso' : 'nova data limite: <b>' + V.data(r.novoPrazo) + '</b>') + '</div></div>' +
        '<div class="field"><span>Justificativa</span><p style="margin:0;white-space:pre-wrap">' + esc(r.justificativa || 'Sem justificativa registrada.') + '</p></div>' +
        '<small class="muted">Registrada por ' + esc(V.nome(r.por)) + (r.em ? ' em ' + V.dataHora(r.em) : '') + '</small>',
      rodape: '<button class="btn" data-abrir>' + ic('olho') + 'Abrir a ação</button>',
      aoAbrir: function (el, fechar) { el.querySelector('[data-abrir]').onclick = function () { fechar(); T.abrirTarefa(t.id); }; } });
  }, true);
  T.gantt = gantt; T.trilhoAcao = trilhoAcao;

  /* ----- formulário de tarefa ----- */
  T.formTarefa = function (base, aoSalvar) {
    base = base || {};
    var t = base.id ? V.tarefa(base.id) : null, d = t || base, w = d.w5h2 || {};
    var projs = V.projetosVisiveis().filter(function (p) { return V.lideraProjeto(p) || (p.membros || []).indexOf(V.eu.id) >= 0 || V.eu.papel === 'colaborador'; });
    var resp = responsaveisPossiveis(d.projetoId);
    var campos5 = [['what', 'O QUÊ', 'O que será feito?'], ['why', 'POR QUÊ', 'Justificativa / resultado esperado'], ['where', 'ONDE', 'Local / setor'], ['when', 'QUANDO', 'Período / marcos'], ['who', 'QUEM', 'Executores / envolvidos'], ['how', 'COMO', 'Método / etapas'], ['howMuch', 'QUANTO', 'Custo estimado / recursos']];
    V.janela({ titulo: t ? 'Editar ação' : 'Nova ação', largo: true,
      corpo: '<div class="grid">' +
        '<label class="field"><span>Título da ação *</span><input class="input" name="titulo" value="' + esc(d.titulo || '') + '" required></label>' +
        '<div class="grid g3"><label class="field"><span>Projeto</span><select class="input" name="projetoId">' + V.opcoes(projs.map(function (p) { return { id: p.id, nome: p.nome }; }), d.projetoId, 'Sem projeto') + '</select></label>' +
        '<label class="field"><span>Responsável *</span><select class="input" name="responsavelId">' + V.opcoes(resp.map(function (u) { return { id: u.id, nome: u.nome + (u.cargo ? ' — ' + u.cargo : '') }; }), d.responsavelId || V.eu.id) + '</select></label>' +
        '<label class="field"><span>Prioridade</span><select class="input" name="prioridade">' + V.opcoes(V.PRIORIDADES, d.prioridade || 'media') + '</select></label>' + V.ESTR.campoTarefa(d) +
        '<label class="field"><span>Início</span><input class="input" type="date" name="inicio" value="' + esc(d.inicio || V.iso()) + '"></label>' +
        '<label class="field"><span>Prazo *</span><input class="input" type="date" name="prazo" value="' + esc(d.prazo || '') + '"></label>' +
        '<label class="field"><span>Status</span><select class="input" name="status">' + V.opcoes(V.STATUS, d.status || 'afazer') + '</select></label></div>' +
        '<label class="field" data-motivo-wrap' + ((d.status || 'afazer') === 'aguardando' ? '' : ' hidden') + '><span>Motivo do aguardo *</span><textarea class="input" name="motivoAguardo" rows="2" placeholder="Ex.: aguardando orçamento do fornecedor">' + esc(d.motivoAguardo || '') + '</textarea></label>' +
        '<label class="field"><span>Descrição</span><textarea class="input" name="descricao" rows="3">' + esc(d.descricao || '') + '</textarea></label>' +
        '<div class="w5-box" data-w5box><div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" type="button" data-w5-abrir aria-expanded="false">' + ic('alvo') + '5W2H ' + V.W5H2.selo(w) + '</button><small class="muted" style="flex:1">O VISION preenche o quê, quem, quando e onde. O resto você escreve (ou usa o botão de IA, embaixo dos campos).</small></div>' +
        '<div class="w5-painel" data-w5painel hidden><h3 style="margin:10px 0 8px;font-size:16px">Plano 5W2H</h3>' + V.W5H2.campos(w) + V.W5H2.blocoIA('tarefa') + '</div></div></div>',
      rodape: '<button class="btn" data-cancelar>Cancelar</button><button class="btn primary" data-ok>' + ic('check') + (t ? 'Salvar' : 'Criar ação') + '</button>',
      aoAbrir: function (el, fechar) {
        var f = function (n) { return el.querySelector('[name="' + n + '"]'); };
        f('projetoId').onchange = function () { var r = responsaveisPossiveis(f('projetoId').value), atual = f('responsavelId').value; f('responsavelId').innerHTML = V.opcoes(r.map(function (u) { return { id: u.id, nome: u.nome + (u.cargo ? ' — ' + u.cargo : '') }; }), atual); };
        el.querySelector('[data-cancelar]').onclick = fechar;
        f('status').addEventListener('change', function () { var ag = f('status').value === 'aguardando'; el.querySelector('[data-motivo-wrap]').hidden = !ag; if (ag) f('motivoAguardo').focus(); });
        var dadosForm = function () { var o = { id: t && t.id }; ['titulo', 'projetoId', 'responsavelId', 'prioridade', 'inicio', 'prazo', 'descricao'].forEach(function (k) { o[k] = f(k).value; }); V.ESTR.lerTarefa(el, o); return o; };
        var w5box = el.querySelector('[data-w5box]'), w5p = el.querySelector('[data-w5painel]'), w5b = el.querySelector('[data-w5-abrir]');
        var w5n = function () { var n = V.W5H2.contar(V.W5H2.ler(w5box)), x = w5b.querySelector('[data-w5-n]'); x.textContent = n + '/7'; x.className = 'badge ' + (n === 7 ? 'b-ok' : n ? 'b-warn' : ''); };
        w5b.onclick = function () {
          var abrir = w5p.hidden; w5p.hidden = !abrir; w5b.setAttribute('aria-expanded', abrir);
          if (abrir) { var a = V.W5H2.auto(dadosForm()); Object.keys(a).forEach(function (k) { var x = f('w_' + k); if (x && !x.value.trim()) x.value = a[k]; }); w5n(); }
        };
        w5box.addEventListener('input', w5n);
        V.W5H2.ligarIA(w5box, dadosForm);
        el.querySelector('[data-ok]').onclick = function () {
          var todoTexto = [f('titulo').value, f('descricao').value].concat(campos5.map(function (c) { return f('w_' + c[0]).value; })).join(' '), btnOk = this;
          if (!btnOk.dataset.lgpdOk && V.LGPD.temDadoPaciente(todoTexto)) { V.LGPD.conferirTexto(todoTexto).then(function (ok) { if (ok) { btnOk.dataset.lgpdOk = '1'; btnOk.click(); } }); return; }
          if (!f('titulo').value.trim()) { f('titulo').focus(); V.toast('Informe o título.'); return; }
          if (!f('prazo').value) { f('prazo').focus(); V.toast('Informe o prazo.'); return; }
          if (f('status').value === 'aguardando' && f('motivoAguardo').value.trim().length < 3) { var mA = f('motivoAguardo'); mA.classList.add('campo-pendente'); mA.focus(); V.toast('Escreva o motivo do aguardo.'); return; }
          if (!V.dataValida(f('prazo').value)) { f('prazo').focus(); V.toast('Data limite inválida: confira o ano (ex.: 2026).'); return; }
          if (f('inicio').value && !V.dataValida(f('inicio').value)) { f('inicio').focus(); V.toast('Data de início inválida: confira o ano.'); return; }
          if (f('inicio').value && f('inicio').value > f('prazo').value) { f('prazo').focus(); V.toast('A data limite não pode ser antes do início.'); return; }
          if (t && V.vencida(t) && f('prazo').value !== t.prazo && !t._justificando) {
            var novaData = f('prazo').value; fechar();
            V.justificarAtraso(t, { novoPrazo: novaData }, function () { V.rota(); }); return;
          }
          if (f('prazo').value < V.iso() && f('status').value !== 'concluida' && f('prazo').dataset.ok !== '1') {
            f('prazo').dataset.ok = '1'; f('prazo').focus(); V.toast('O prazo ' + V.data(f('prazo').value) + ' já passou: a ação ficará atrasada. Confira a data ou clique em salvar de novo.'); return;
          }
          var statusAntes = t && t.status, respAntes = t && t.responsavelId, novo = !t, obj = t || { id: V.uid(), criadorId: V.eu.id, criadoEm: new Date().toISOString(), atualizacoes: [], anexos: [], cobrancas: [], progresso: 0, origem: base.origem };
          ['titulo', 'projetoId', 'responsavelId', 'prioridade', 'inicio', 'prazo', 'status', 'descricao'].forEach(function (k) { obj[k] = f(k).value.trim ? f(k).value.trim() : f(k).value; }); V.ESTR.lerTarefa(el, obj);
          var notaAg = V.aplicarAguardo(obj, f('motivoAguardo').value);
          if (!novo && (notaAg || (obj.status === 'aguardando' && statusAntes !== 'aguardando'))) { obj.atualizacoes = obj.atualizacoes || []; obj.atualizacoes.unshift({ id: V.uid(), autorId: V.eu.id, em: new Date().toISOString(), texto: notaAg || ('Posta em Aguardando · motivo: ' + obj.motivoAguardo), status: obj.status, progresso: obj.progresso || 0 }); }
          obj.w5h2 = V.W5H2.ler(el); V.W5H2.completar(obj.w5h2, obj); // automático: o quê, quem, quando, onde
          if (obj.status === 'concluida') { obj.progresso = 100; obj.concluidaEm = obj.concluidaEm || new Date().toISOString(); }
          var aguardando = novo && V.APROV.marcar('tarefa', obj);
          if (novo) { obj.atualizacoes.push({ id: V.uid(), autorId: V.eu.id, em: obj.criadoEm, texto: 'Ação criada e atribuída a ' + V.nome(obj.responsavelId) + '.', status: obj.status, progresso: 0 }); V.S.tarefas.push(obj); }
          salvarTarefa(obj, novo ? 'Ação criada' : 'Ação editada'); fechar(); V.toast(novo ? 'Ação criada.' : 'Ação salva.');
          if (aguardando) { V.APROV.avisarGestores('tarefa', obj); V.toast('Ação enviada para aprovação de um diretor (responsável fora da sua equipe).'); }
          else if (!V.APROV.emEspera(obj) && (novo || respAntes !== obj.responsavelId)) V.BRIEF.novaTarefa(obj); // aviso por e-mail ao responsável
          if (aoSalvar) aoSalvar(obj); else V.rota();
        };
      } });
  };

  /* ----- plano de ação com IA (gera várias tarefas 5W2H) ----- */
  T.planoIA = function (projetoId) {
    if (!IA.exigir()) return;
    var projs = V.projetosVisiveis().filter(V.lideraProjeto);
    V.janela({ titulo: 'Plano de ação 5W2H com IA', largo: true, voltar: true,
      corpo: '<div class="grid"><p class="page-intro" style="margin:0">Descreva o problema ou objetivo. A IA propõe as ações em 5W2H; você revisa e cria as ações.</p>' +
        '<label class="field"><span>Objetivo / problema</span><textarea class="input" data-obj rows="4" placeholder="Ex.: reduzir o tempo de porta-médico no pronto-socorro para menos de 15 minutos até março."></textarea></label>' +
        '<label class="field"><span>Projeto</span><select class="input" data-proj>' + V.opcoes(projs.map(function (p) { return { id: p.id, nome: p.nome }; }), projetoId, 'Sem projeto') + '</select></label>' +
        '<div data-res></div></div>',
      rodape: '<span data-saida-plano hidden>' + X.botoesSaida('') + '</span><button class="btn ai-btn" data-gerar>' + ic('ia') + 'Gerar plano</button><button class="btn primary" data-criar disabled>' + ic('check') + 'Criar ações selecionadas</button>',
      aoAbrir: function (el, fechar) {
        var acoes = [], res = el.querySelector('[data-res]');
        el.querySelector('[data-gerar]').onclick = function () {
          var obj = el.querySelector('[data-obj]').value.trim(); if (!obj) { V.toast('Descreva o objetivo.'); return; }
          var b = this; b.disabled = true; res.innerHTML = '<div class="row"><span class="typing"><i></i><i></i><i></i></span><span class="muted">Montando o plano…</span></div>';
          var pid = el.querySelector('[data-proj]').value, equipe = responsaveisPossiveis(pid).map(function (u) { return { id: u.id, nome: u.nome, cargo: u.cargo, setor: u.setor }; });
          IA.json(SIS_GESTAO, 'Crie um plano de ação 5W2H com 4 a 10 ações sugeridas para o objetivo abaixo. Baseie "why" só no objetivo informado; não invente dados, causas, números ou custos (howMuch: "A orçar" se não informado). Escolha o responsável mais adequado pela lista (use o id). Prazos realistas a partir de hoje (formato AAAA-MM-DD). Retorne {"acoes":[{"titulo","responsavelId","prioridade":"critica|alta|media|baixa","prazo","what","why","where","when","who","how","howMuch"}]}.\nObjetivo: ' + obj + '\nEquipe disponível: ' + JSON.stringify(equipe))
            .then(function (j) {
              acoes = (j.acoes || []).map(function (a) { a.sel = true; a.howMuch = IA.custoComBase(a.howMuch, obj); if (!V.usuario(a.responsavelId)) a.responsavelId = V.eu.id; return a; });
              res.innerHTML = '<div class="notice">' + ic('ia') + '<div><b>Sugestão da IA.</b> Ações, prazos e responsáveis são propostas para você revisar. Custos sem fonte aparecem como “A orçar”.</div></div><div class="table-wrap"><table class="tb"><thead><tr><th></th><th>Ação</th><th>Responsável</th><th>Prazo</th><th>Como</th></tr></thead><tbody>' + acoes.map(function (a, i) {
                return '<tr style="cursor:default"><td><input type="checkbox" checked data-i="' + i + '"></td><td><b>' + esc(a.titulo) + '</b><div class="t-sub">' + esc(a.why || '') + '</div></td><td>' + esc(V.nome(a.responsavelId)) + '</td><td class="num">' + V.data(a.prazo) + '</td><td class="t-sub">' + esc(a.how || '') + '</td></tr>';
              }).join('') + '</tbody></table></div>';
              V.$$('[data-i]', res).forEach(function (c) { c.onchange = function () { acoes[c.dataset.i].sel = c.checked; }; });
              el.querySelector('[data-criar]').disabled = !acoes.length; el.querySelector('[data-saida-plano]').hidden = !acoes.length;
              X.saida(el.querySelector('[data-saida-plano]'), function () { return { titulo: 'Plano de ação 5W2H', subtitulo: obj.slice(0, 90), html: '<h2>Objetivo</h2><p>' + esc(obj) + '</p><h2>Ações</h2>' + X.tabelaHtml([['O quê', 'Por quê', 'Onde', 'Quem', 'Quando', 'Como', 'Quanto']].concat(acoes.filter(function (a) { return a.sel; }).map(function (a) { return [a.titulo, a.why || '', a.where || '', V.nome(a.responsavelId), V.data(a.prazo), a.how || '', a.howMuch || '']; }))) }; });
            }).catch(function (e) { res.innerHTML = '<div class="notice bad">' + ic('alerta') + '<div>' + esc(e.message) + '</div></div>'; }).finally(function () { b.disabled = false; });
        };
        el.querySelector('[data-criar]').onclick = function () {
          var pid = el.querySelector('[data-proj]').value, n = 0;
          acoes.filter(function (a) { return a.sel; }).forEach(function (a) { V.criarTarefaDe(a, pid, 'ia'); n++; });
          fechar(); V.toast(n + ' ações criadas.'); V.rota();
        };
      } });
  };
  V.criarTarefaDe = function (a, projetoId, origem) {
    var agora = new Date().toISOString(), prazo = /^\d{4}-\d{2}-\d{2}$/.test(a.prazo || '') ? a.prazo : V.iso(new Date(Date.now() + 14 * 864e5));
    if (prazo < V.iso()) prazo = V.iso(new Date(Date.now() + 14 * 864e5)); // IA às vezes sugere data já passada: nunca nasce atrasada
    var t = { id: V.uid(), titulo: a.titulo || a.what || 'Ação', descricao: a.descricao || '', projetoId: projetoId || '', responsavelId: V.usuario(a.responsavelId) ? a.responsavelId : V.eu.id, criadorId: V.eu.id,
      prioridade: ['critica', 'alta', 'media', 'baixa'].indexOf(a.prioridade) >= 0 ? a.prioridade : 'media', inicio: V.iso(), prazo: prazo, status: 'afazer', progresso: 0, criadoEm: agora, origem: origem, kpiId: V.ESTR && V.ESTR.kpi(a.kpiId) ? a.kpiId : '',
      w5h2: { what: a.what || a.titulo || '', why: a.why || '', where: a.where || '', when: a.when || '', who: a.who || '', how: a.how || '', howMuch: a.howMuch || '' },
      atualizacoes: [{ id: V.uid(), autorId: V.eu.id, em: agora, texto: 'Ação criada ' + (origem === 'ia' ? 'pelo plano de ação com IA' : origem && origem.indexOf('reuniao') === 0 ? 'a partir da ATA de reunião' : '') + '.', status: 'afazer', progresso: 0 }], anexos: [], cobrancas: [] };
    var esp = V.APROV.marcar('tarefa', t); V.S.tarefas.push(t); salvarTarefa(t, 'Ação criada');
    if (!esp) V.BRIEF.novaTarefa(t); else if (!V.APROV.bloqueado(V.projeto(t.projetoId))) V.APROV.avisarGestores('tarefa', t);
    return t;
  };

  /* ----- detalhe da tarefa (painel lateral) ----- */
  T.abrirTarefa = function (id, aba) {
    var t = V.tarefa(id); if (!t) return;
    var arq = V.arquivada(t), podeEd = !arq && V.podeEditarTarefa(t), podeAt = !arq && V.podeAtualizarTarefa(t), abaAtual = aba || 'resumo';
    var j = V.janela({ tipo: 'sheet', semFoco: true, tituloHtml: esc(t.titulo),
      corpo: '<div class="row" data-badges></div><div class="tabs" role="tablist">' + [['resumo', 'Resumo'], ['w5h2', '5W2H'], ['atual', 'Atualizações'], ['parecer', 'Consideração da Direção' + (V.PARECER.lista(t).length ? ' (' + V.PARECER.lista(t).length + ')' : '')], ['anexos', 'Anexos'], ['cobr', 'Cobranças']].map(function (a) { return '<button role="tab" data-aba="' + a[0] + '">' + a[1] + '</button>'; }).join('') + '</div><div data-conteudo></div>',
      rodape: (podeEd ? '<button class="btn danger" data-excluir>' + ic('lixo') + 'Excluir</button><span class="spacer"></span><button class="btn" data-editar>' + ic('editar') + 'Editar</button>' : '<span class="spacer"></span>') +
        (V.GITHUB && V.GITHUB.configurado() && V.ehGestor() ? '<button class="btn" data-gh title="' + (t.github ? 'Atualizar a issue #' + esc(t.github.numero) : 'Criar issue no GitHub') + '">' + ic('projetos') + 'GitHub' + (t.github ? ' #' + esc(t.github.numero) : '') + '</button>' : '') + (V.PARECER.pode(t) ? '<button class="btn gold" data-consid title="Só diretores: a consideração vai por e-mail ao responsável e ao líder do projeto">' + ic('escudo') + 'Consideração</button>' : '') + '<button class="btn" data-brief title="Briefing da ação em PDF">' + ic('pdf') + 'Briefing</button><button class="btn ai-btn" data-analisar>' + ic('ia') + 'Analisar</button>' + (t.responsavelId !== V.eu.id || V.eu.papel !== 'colaborador' ? '<button class="btn primary" data-cobrar>' + ic('sino') + 'Cobrar</button>' : ''),
      aoFechar: function () { V.rota(); },
      aoAbrir: function (el, fechar) {
        var cont = el.querySelector('[data-conteudo]');
        function badges() { el.querySelector('[data-badges]').innerHTML = V.tagProjeto(t, true) + V.badgeStatus(t.status) + V.badgeSit(t) + V.badgePrio(t.prioridade) + V.APROV.selo(t) + V.APROV.selo(V.projeto(t.projetoId)) + (t.origem && t.origem.indexOf('reuniao') === 0 ? '<span class="badge b-gold">' + ic('reuniao', 'ic-sm') + 'da reunião</span>' : ''); }
        function render() {
          badges(); V.$$('[data-aba]', el).forEach(function (b) { b.setAttribute('aria-selected', b.dataset.aba === abaAtual); });
          cont.innerHTML = abaAtual === 'resumo' ? resumo() : abaAtual === 'w5h2' ? w5() : abaAtual === 'atual' ? atual() : abaAtual === 'anexos' ? anexos() : abaAtual === 'parecer' ? V.PARECER.aba(t) : cobr();
          ligar();
        }
        function resumo() {
          var p = V.projeto(t.projetoId);
          return '<div class="grid">' + (t.status === 'aguardando' && t.motivoAguardo ? '<div class="notice aguardo-n">' + ic('relogio') + '<div><b>Aguardando:</b> ' + esc(t.motivoAguardo) + (t.aguardandoDesde ? ' <small class="muted">· desde ' + V.data(t.aguardandoDesde.slice(0, 10)) + '</small>' : '') + '</div></div>' : '') + '<div class="card" style="box-shadow:none;background:var(--surface-2);padding:12px 14px"><h2 style="font-size:15px;margin-bottom:8px">' + ic('gantt') + 'Cronograma da ação</h2><div class="gcron gdet">' + trilhoAcao(t).html + '</div></div>' + (t.descricao ? '<p style="margin:0;white-space:pre-wrap">' + esc(t.descricao) + '</p>' : '') +
            '<div class="grid g2"><div class="field"><span>Responsável</span><div class="row">' + V.avatar(t.responsavelId) + '<div><b>' + esc(V.nome(t.responsavelId)) + '</b><br><small class="muted">' + esc((V.usuario(t.responsavelId) || {}).cargo || '') + '</small></div></div></div>' +
            '<div class="field"><span>Projeto</span><div>' + (p ? '<a href="#/projetos/' + p.id + '">' + esc(p.nome) + '</a><br><small class="muted">Chefe: ' + esc(V.nome(p.chefeId)) + '</small>' : '—') + '</div></div>' +
            '<div class="field"><span>Início → Data limite</span><div class="num">' + V.data(t.inicio) + ' → <b>' + V.data(t.prazo) + '</b>' + (t.prazoOriginal && t.prazoOriginal !== t.prazo ? '<br><small class="muted">prazo original ' + V.data(t.prazoOriginal) + ' · reprogramado ' + (t.reprogramacoes || []).length + 'x</small>' : '') + '</div></div>' +
            '<div class="field"><span>Criada por</span><div>' + esc(V.nome(t.criadorId)) + ' · ' + V.dataHora(t.criadoEm) + '</div></div></div>' +
            (V.vencida(t) ? '<div class="notice bad">' + ic('alerta') + '<div><b>Data limite vencida há ' + (-V.diasAte(t.prazo)) + ' dia(s).</b> ' +
              (V.podeJustificar(t) ? 'Como <b>responsável pela ação</b>, registre a <b>justificativa do atraso</b> e a <b>nova data limite</b> (ou a conclusão com justificativa) para liberar a ação.<div class="row" style="margin-top:10px"><button class="btn primary" data-justificar>' + ic('editar') + 'Justificar e definir nova data</button></div>'
                : 'A ação fica bloqueada até <b>' + esc(V.nome(t.responsavelId)) + '</b> (responsável) registrar a justificativa do atraso e a nova data limite.') +
              (V.PARECER.pode(t) ? '<div class="row" style="margin-top:10px"><button class="btn gold" data-consid-atraso>' + ic('escudo') + 'Fazer consideração da Direção</button><small class="muted">vai por e-mail ao responsável e ao líder do projeto</small></div>' : '') + '</div></div>' :
            podeAt ? '<div class="card" style="box-shadow:none;background:var(--surface-2)"><h2 style="font-size:16px">' + ic('atualizar') + 'Atualizar andamento</h2><div class="grid g2">' +
              '<label class="field"><span>Status</span><select class="input" data-st' + (V.vencida(t) ? ' data-atrasada' : '') + '>' + V.opcoes(V.STATUS, t.status) + '</select></label>' +
              '<label class="field"><span>Progresso: <b data-pv>' + (t.progresso || 0) + '%</b>' + (V.podeLiderar(t) ? ' <small class="muted">(você define, como líder)</small>' : ' <small class="muted">— definido pelo líder do projeto (' + esc(V.nome(V.liderDaAcao(t))) + ')</small>') + '</span><input type="range" min="0" max="100" step="5" value="' + (t.progresso || 0) + '" data-pg' + (V.podeLiderar(t) ? '' : ' disabled') + '></label></div>' +
              '<label class="field" style="margin-top:10px" data-motivo-wrap' + (t.status === 'aguardando' ? '' : ' hidden') + '><span>Motivo do aguardo *</span><textarea class="input" rows="2" data-motivo placeholder="Ex.: aguardando orçamento do fornecedor">' + esc(t.motivoAguardo || '') + '</textarea></label>' +
              '<label class="field" style="margin-top:10px"><span>O que foi feito / próximos passos</span><textarea class="input" rows="3" data-txt placeholder="Descreva a atualização desta ação…"></textarea></label>' +
              '<div class="row end" style="margin-top:10px"><button class="btn primary" data-postar>' + ic('enviar') + 'Registrar atualização</button></div></div>' :
              '<div class="field"><span>Progresso</span>' + V.barra(t.progresso) + '</div>') + '</div>';
        }
        function w5() {
          var w = t.w5h2 || {}, n = V.W5H2.contar(w);
          if (!podeEd) return V.W5H2.campos(w, true);
          var vw = JSON.parse(JSON.stringify(w)); V.W5H2.completar(vw, t);
          return '<div data-w5box><div class="row" style="margin-bottom:10px;gap:8px;flex-wrap:wrap"><span class="muted" style="flex:1;font-size:13px">' + (n === 7 ? '5W2H completo.' : 'Campos vazios ficam abertos para escrita. O VISION já preencheu o que sabe da ação.') + '</span></div>' +
            V.W5H2.campos(vw) + V.W5H2.blocoIA('tarefa') + '<div class="row end" style="margin-top:12px"><button class="btn primary" data-w5-salvar>' + ic('check') + 'Salvar 5W2H</button></div></div>';
        }
        function itemTl(a) {
          return '<div class="tl-item' + (a.cobranca ? ' cobranca' : '') + '">' + V.avatar(a.autorId, 'sm') + '<div class="tl-b"><div class="tl-h"><b>' + esc(V.nome(a.autorId)) + '</b><span>' + V.dataHora(a.em) + '</span>' + (a.progresso != null ? '<span class="badge">' + a.progresso + '%</span>' : '') + (a.cobranca ? '<span class="badge b-late">' + ic('sino', 'ic-sm') + 'cobrança</span>' : '') + (a.parecer && V.PARECER.lista(t).some(function (p) { return p.id === a.parecer; }) ? '<span class="badge b-gold">' + ic('escudo', 'ic-sm') + 'consideração da Direção</span>' : '') + '</div><p>' + esc(a.texto) + '</p></div></div>';
        }
        function atual() { var l = (t.atualizacoes || []); return l.length ? '<div class="timeline">' + l.map(itemTl).join('') + '</div>' : '<div class="empty">' + ic('relogio') + 'Sem atualizações.</div>'; }
        function anexos() {
          return (podeAt ? '<label class="drop" data-drop>' + ic('subir') + '<div><b>Arraste arquivos aqui</b> ou clique para anexar</div><small>PDF, imagens, planilhas, documentos</small><input type="file" multiple hidden data-file></label>' : '') +
            '<div class="files" style="margin-top:12px">' + ((t.anexos || []).length ? t.anexos.map(function (a) { return '<div class="file">' + ic('arquivo') + '<span title="' + esc(a.nome) + '">' + esc(a.nome) + '</span><small class="muted">' + V.tamanho(a.tam) + '</small><button class="btn sm ghost" data-baixar="' + a.id + '" aria-label="Baixar">' + ic('baixar', 'ic-sm') + '</button><button class="btn sm ghost" data-ia-anexo="' + a.id + '" aria-label="Analisar com IA">' + ic('ia', 'ic-sm') + '</button>' + (podeEd ? '<button class="btn sm ghost danger" data-del="' + a.id + '" aria-label="Remover">' + ic('lixo', 'ic-sm') + '</button>' : '') + '</div>'; }).join('') : '<div class="empty">' + ic('clipe') + 'Nenhum anexo.</div>') + '</div>';
        }
        function cobr() {
          var l = (t.cobrancas || []);
          return '<div class="notice">' + ic('sino') + '<div>Cobranças enviadas ao responsável. Cada envio fica registrado no histórico da ação.</div></div>' +
            (l.length ? '<div class="timeline" style="margin-top:10px">' + l.map(function (c) { return itemTl({ autorId: c.autorId, em: c.em, texto: (c.assunto ? c.assunto + '\n' : '') + 'via ' + c.canal, cobranca: true }); }).join('') + '</div>' : '<div class="empty">' + ic('check') + 'Nenhuma cobrança enviada.</div>');
        }
        function ligar() {
          var pg = cont.querySelector('[data-pg]');
          if (pg) pg.oninput = function () { cont.querySelector('[data-pv]').textContent = pg.value + '%'; };
          var post = cont.querySelector('[data-postar]'), stSel = cont.querySelector('[data-st]'), motW = cont.querySelector('[data-motivo-wrap]');
          if (stSel && motW) stSel.addEventListener('change', function () { motW.hidden = stSel.value !== 'aguardando'; if (!motW.hidden) cont.querySelector('[data-motivo]').focus(); });
          if (post) post.onclick = function () {
            if (!post.dataset.lgpdOk && V.LGPD.temDadoPaciente(cont.querySelector('[data-txt]').value)) { V.LGPD.conferirTexto(cont.querySelector('[data-txt]').value).then(function (ok) { if (ok) { post.dataset.lgpdOk = '1'; post.click(); } }); return; }
            var txt = cont.querySelector('[data-txt]').value.trim(), st = cont.querySelector('[data-st]').value, p = V.podeLiderar(t) ? +pg.value : (t.progresso || 0); // percentual: só o líder
            var motEl = cont.querySelector('[data-motivo]'), mot = motEl ? motEl.value.trim() : '';
            if (st === 'aguardando' && mot.length < 3) { motEl.classList.add('campo-pendente'); motEl.focus(); V.toast('Escreva o motivo do aguardo.'); return; }
            var mudouMot = st === 'aguardando' && mot !== (t.motivoAguardo || '');
            if (!txt && st === t.status && p === (t.progresso || 0) && !mudouMot) { V.toast('Escreva a atualização.'); return; }
            var ant = t.status; t.status = st; t.progresso = st === 'concluida' ? 100 : p; if (st === 'concluida') t.concluidaEm = new Date().toISOString();
            var notaAg = V.aplicarAguardo(t, mot), extra = notaAg || (mudouMot ? 'Aguardando · motivo: ' + mot : '');
            t.atualizacoes.unshift({ id: V.uid(), autorId: V.eu.id, em: new Date().toISOString(), texto: (txt || (ant !== st ? 'Status: ' + V.statusNome(ant) + ' → ' + V.statusNome(st) : extra ? '' : 'Progresso atualizado.')) + (extra ? (txt || ant !== st ? ' · ' : '') + extra : ''), status: st, progresso: t.progresso });
            salvarTarefa(t, 'Atualização registrada'); V.toast('Atualização registrada.'); abaAtual = 'atual'; render();
          };
          var jb = cont.querySelector('[data-justificar]'); if (jb) jb.onclick = function () { V.justificarAtraso(t, {}, function () { abaAtual = 'resumo'; render(); }); };
          if (abaAtual === 'parecer') V.PARECER.ligar(cont, t, function (acao) { salvarTarefa(t, acao); }, function () { var b = el.querySelector('[data-aba="parecer"]'); if (b) b.textContent = 'Consideração da Direção (' + V.PARECER.lista(t).length + ')'; render(); });
          var ca = cont.querySelector('[data-consid-atraso]'); if (ca) ca.onclick = function () { abaAtual = 'parecer'; render(); var x = cont.querySelector('[data-parecer]'); if (x) { x.value = 'Sobre o atraso de ' + (-V.diasAte(t.prazo)) + ' dia(s): '; x.focus(); } };
          var w5box = cont.querySelector('[data-w5box]');
          if (w5box) {
            V.W5H2.ligarIA(w5box, function () { return t; });
            w5box.querySelector('[data-w5-salvar]').onclick = function () {
              var o = V.W5H2.ler(w5box), tx = V.W5H2.CAMPOS.map(function (c) { return o[c[0]]; }).join(' '), b = this;
              if (!b.dataset.lgpdOk && V.LGPD.temDadoPaciente(tx)) { V.LGPD.conferirTexto(tx).then(function (ok) { if (ok) { b.dataset.lgpdOk = '1'; b.click(); } }); return; }
              t.w5h2 = o; salvarTarefa(t, '5W2H atualizado'); V.toast('5W2H salvo.'); render();
            };
          }
          var drop = cont.querySelector('[data-drop]');
          if (drop) {
            var inp = drop.querySelector('[data-file]');
            var anexar = function (files) {
              Promise.all(Array.prototype.map.call(files, function (f) {
                if (f.size > 25 * 1048576) { V.toast(f.name + ': acima de 25 MB.'); return null; }
                var a = { id: V.uid(), nome: f.name, tipo: f.type, tam: f.size, em: new Date().toISOString(), por: V.eu.id };
                return V.arq.salvar(a.id, f).then(function () { t.anexos.push(a); });
              })).then(function () { t.atualizacoes.unshift({ id: V.uid(), autorId: V.eu.id, em: new Date().toISOString(), texto: 'Anexou: ' + Array.prototype.map.call(files, function (f) { return f.name; }).join(', '), progresso: t.progresso }); salvarTarefa(t, 'Anexo adicionado'); render(); });
            };
            inp.onchange = function () { anexar(inp.files); };
            drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('over'); });
            drop.addEventListener('dragleave', function () { drop.classList.remove('over'); });
            drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('over'); anexar(e.dataTransfer.files); });
          }
          V.$$('[data-baixar]', cont).forEach(function (b) { b.onclick = function () { var a = t.anexos.find(function (x) { return x.id === b.dataset.baixar; }); V.arq.ler(a.id).then(function (blob) { if (blob) V.baixar(a.nome, blob); else V.toast('Arquivo não encontrado neste computador.'); }); }; });
          V.$$('[data-del]', cont).forEach(function (b) { b.onclick = function () { V.confirmar('Remover este anexo?', 'Remover').then(function (ok) { if (!ok) return; V.arq.apagar(b.dataset.del); t.anexos = t.anexos.filter(function (x) { return x.id !== b.dataset.del; }); salvarTarefa(t, 'Anexo removido'); render(); }); }; });
          V.$$('[data-ia-anexo]', cont).forEach(function (b) { b.onclick = function () { var a = t.anexos.find(function (x) { return x.id === b.dataset.iaAnexo; }); V.arq.ler(a.id).then(function (blob) { if (!blob) { V.toast('Arquivo não encontrado.'); return; } V.marcarRetorno({ id: t.id, aba: 'anexos' }); fechar(); V.assistenteCom('Analise o anexo "' + a.nome + '" da ação "' + t.titulo + '". Resuma os pontos principais e diga como ele impacta a ação.', [new File([blob], a.nome, { type: a.tipo })]); }); }; });
        }
        V.$$('[data-aba]', el).forEach(function (b) { b.onclick = function () { abaAtual = b.dataset.aba; render(); }; });
        var ed = el.querySelector('[data-editar]'); if (ed) ed.onclick = function () { fechar(); T.formTarefa({ id: t.id }); };
        var ex = el.querySelector('[data-excluir]'); if (ex) ex.onclick = function () { V.confirmar('Excluir a ação "' + t.titulo + '"? Esta ação não pode ser desfeita.', 'Excluir').then(function (ok) { if (!ok) return; (t.anexos || []).forEach(function (a) { V.arq.apagar(a.id); }); V.S.tarefas = V.S.tarefas.filter(function (x) { return x.id !== t.id; }); V.salvar(); V.registrar('Ação excluída', t.titulo); fechar(); V.toast('Ação excluída.'); }); };
        var ghb = el.querySelector('[data-gh]'); if (ghb) ghb.onclick = function () { V.GITHUB.confirmarEnvio([t], function () { ghb.innerHTML = ic('projetos') + 'GitHub #' + esc(t.github.numero); }); };
        var bc = el.querySelector('[data-consid]'); if (bc) bc.onclick = function () { abaAtual = 'parecer'; render(); var x = cont.querySelector('[data-parecer]'); if (x) x.focus(); };
        el.querySelector('[data-brief]').onclick = function () {
          V.janela({ titulo: 'Briefing da ação', corpo: '<p style="margin:0 0 6px">' + V.tagProjeto(t, true) + '</p><p style="margin:0">PDF com projeto, prazo, prioridade e 5W2H desta ação.</p>', rodape: '<button class="btn" data-b1>' + ic('baixar') + 'Baixar PDF</button><button class="btn primary" data-b2>' + ic('email') + 'Enviar ao responsável</button>',
            aoAbrir: function (m, f) { m.querySelector('[data-b1]').onclick = function () { f(); V.BRIEF.baixarAcao(t); }; m.querySelector('[data-b2]').onclick = function () { f(); V.BRIEF.manualAcao(t); }; } });
        };
        var co = el.querySelector('[data-cobrar]'); if (co) co.onclick = function () { V.cobrar([t], function () { abaAtual = 'cobr'; render(); }); };
        el.querySelector('[data-analisar]').onclick = function () {
          V.analiseIA('Análise: ' + t.titulo, SIS_GESTAO, 'Analise esta ação: situação, riscos de não cumprir o prazo, o que cobrar do responsável e próximos passos recomendados (5W2H se faltar algo). Dados:\n' + JSON.stringify({ tarefa: t, responsavel: V.nome(t.responsavelId), projeto: (V.projeto(t.projetoId) || {}).nome, situacao: V.situacao(t).nome, hoje: V.iso() }));
        };
        render();
        if (V.vencida(t) && V.podeJustificar(t)) setTimeout(function () { V.justificarAtraso(t, {}, function () { abaAtual = 'resumo'; render(); }); }, 250);
      } });
    return j;
  };

  /* ================= COBRANÇAS ================= */
  function emailModelo(resp, lista) {
    var u = V.usuario(resp) || {}, ass = V.S.config.cobranca.assinatura || (V.eu.nome + (V.eu.cargo ? '\n' + V.eu.cargo : '') + '\n' + (V.S.org.nome || ''));
    var linhas = lista.map(function (t) { var s = V.situacao(t); return '• ' + t.titulo + ' — prazo ' + V.data(t.prazo) + ' (' + s.nome.toLowerCase() + ', ' + (t.progresso || 0) + '% concluído)'; }).join('\n');
    return { para: [u.email].filter(Boolean), assunto: '[VISION] Atualização pendente: ' + (lista.length === 1 ? lista[0].titulo : lista.length + ' ações sob sua responsabilidade'),
      corpo: 'Olá, ' + String(u.nome || '').split(' ')[0] + '.\n\nPeço, por gentileza, a atualização das ações abaixo no VISION:\n\n' + linhas + '\n\nRegistre o andamento, as dificuldades e a nova previsão, se houver. Se precisar de apoio para remover algum impedimento, me avise.\n\nObrigado,\n' + ass };
  }
  V.emailModelo = emailModelo;
  V.cobrar = function (lista, depois) {
    var porResp = {}; lista.forEach(function (t) { (porResp[t.responsavelId] = porResp[t.responsavelId] || []).push(t); });
    var resps = Object.keys(porResp);
    function registrar(ts, msg, canal) {
      ts.forEach(function (t) {
        t.cobrancas = t.cobrancas || []; var c = { id: V.uid(), em: new Date().toISOString(), autorId: V.eu.id, canal: canal, assunto: msg.assunto };
        t.cobrancas.unshift(c); t.atualizacoes.unshift({ id: V.uid(), autorId: V.eu.id, em: c.em, texto: 'Cobrança enviada a ' + V.nome(t.responsavelId) + ' (' + canal + '): ' + msg.assunto, cobranca: true });
        salvarTarefa(t, 'Cobrança enviada');
      });
      if (depois) depois();
    }
    if (resps.length === 1) {
      var ts = porResp[resps[0]], base = emailModelo(resps[0], ts);
      var abrir = function (m) { X.janelaEmail(m, function (o, canal) { registrar(ts, o, canal === 'mailto' ? 'e-mail' : canal); }); };
      if (!IA.pronta()) { abrir(base); return; }
      V.toast('Redigindo a cobrança com IA…');
      IA.json('Você redige e-mails corporativos de cobrança de prazo: cordiais, firmes, objetivos, em português do Brasil, sem exageros. Assine como o remetente.',
        'Escreva um e-mail de cobrança para ' + V.nome(resps[0]) + ' (' + ((V.usuario(resps[0]) || {}).cargo || '') + ') sobre as ações abaixo. Mencione prazos e o que se espera (atualização no VISION, nova previsão, impedimentos). Remetente: ' + V.eu.nome + ', ' + (V.eu.cargo || V.nivelNome(V.eu)) + ', ' + V.S.org.nome + '. Assinatura: ' + (V.S.config.cobranca.assinatura || '') + '\nRetorne {"assunto","corpo"}.\nAções: ' + JSON.stringify(ts.map(function (t) { return { titulo: t.titulo, prazo: t.prazo, situacao: V.situacao(t).nome, progresso: t.progresso, ultima_atualizacao: (t.atualizacoes[0] || {}).texto, cobrancas_anteriores: (t.cobrancas || []).length }; })))
        .then(function (j) { abrir({ para: base.para, assunto: j.assunto || base.assunto, corpo: j.corpo || base.corpo }); })
        .catch(function (e) { V.toast('IA indisponível: usando modelo padrão.'); abrir(base); });
      return;
    }
    // vários responsáveis: uma mensagem por pessoa
    V.janela({ titulo: 'Cobranças em lote', largo: true,
      corpo: '<p class="page-intro" style="margin:0">Uma mensagem consolidada para cada responsável (' + resps.length + ' pessoas, ' + lista.length + ' ações).</p><div class="att-list">' + resps.map(function (r) {
        return '<div class="att" style="cursor:default">' + V.avatar(r, 'sm') + '<div class="tt"><b>' + esc(V.nome(r)) + '</b><small>' + porResp[r].length + ' ação(ões) · ' + esc((V.usuario(r) || {}).email || 'sem e-mail cadastrado') + '</small></div><button class="btn sm" data-r="' + r + '">' + ic('email', 'ic-sm') + 'Preparar</button></div>';
      }).join('') + '</div>',
      aoAbrir: function (el) { V.$$('[data-r]', el).forEach(function (b) { b.onclick = function () { V.cobrar(porResp[b.dataset.r], function () { b.outerHTML = '<span class="badge b-ok">' + ic('check', 'ic-sm') + 'enviada</span>'; if (depois) depois(); }); }; }); } });
  };
  T.cobrancas = function (main) {
    var ab = abertas(V.tarefasVisiveis()), pend = ab.filter(V.pendente), sel = {};
    if (V.eu.papel === 'colaborador') pend = pend.filter(function (t) { return t.responsavelId === V.eu.id; });
    var hist = []; V.tarefasVisiveis().forEach(function (t) { (t.cobrancas || []).forEach(function (c) { hist.push({ c: c, t: t }); }); }); hist.sort(function (a, b) { return b.c.em.localeCompare(a.c.em); });
    var cfg = V.S.config.cobranca;
    main.insertAdjacentHTML('beforeend', '<p class="page-intro">Pendências: somente ações em aberto que <b>estouraram a data limite</b>. Ações concluídas não aparecem aqui. ' + (V.eu.papel === 'colaborador' ? 'Mantenha suas ações atualizadas para não receber cobranças.' : 'Selecione e gere os e-mails de cobrança — com texto redigido pela IA quando houver chave configurada.') + '</p>' +
      (V.eu.papel !== 'colaborador' ? '<div class="row" style="margin-bottom:12px"><button class="btn" data-todas>' + ic('check') + 'Selecionar todas</button><span class="spacer"></span><button class="btn primary" data-gerar disabled>' + ic('email') + 'Gerar cobranças</button></div>' : '') +
      (pend.length ? '<div class="table-wrap"><table class="tb"><thead><tr>' + (V.eu.papel !== 'colaborador' ? '<th></th>' : '') + '<th>Ação</th><th>Responsável</th><th>Prazo</th><th>Situação</th><th>Última atualização</th><th>Cobranças</th></tr></thead><tbody>' + pend.map(function (t) {
        var a = (t.atualizacoes || [])[0];
        return '<tr data-tarefa="' + t.id + '">' + (V.eu.papel !== 'colaborador' ? '<td data-nao-abre><input type="checkbox" data-sel="' + t.id + '" aria-label="Selecionar"></td>' : '') + '<td><div class="t-title">' + esc(t.titulo) + '</div><div class="t-sub">' + V.tagProjeto(t) + '</div></td><td><div class="row" style="flex-wrap:nowrap">' + V.avatar(t.responsavelId, 'sm') + esc(V.nome(t.responsavelId)) + '</div></td><td class="num">' + V.data(t.prazo) + '</td><td>' + V.badgeSit(t) + '</td><td class="t-sub">' + (a ? V.dataHora(a.em) : '—') + '</td><td class="num">' + (t.cobrancas || []).length + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="card empty">' + ic('check') + 'Nenhuma ação precisa de cobrança agora.</div>') +
      (pend.length ? '<div class="row end" data-saida-cob style="margin-top:10px">' + X.botoesSaida('') + '</div>' : '') +
      '<h2 class="sec-title">' + ic('relogio') + 'Histórico de cobranças</h2>' +
      (hist.length ? '<div class="att-list">' + hist.slice(0, 30).map(function (h) { return '<div class="att" data-tarefa="' + h.t.id + '">' + V.avatar(h.c.autorId, 'sm') + '<div class="tt"><b>' + esc(h.c.assunto || h.t.titulo) + '</b><small>' + esc(V.nome(h.c.autorId)) + ' → ' + esc(V.nome(h.t.responsavelId)) + ' · ' + V.dataHora(h.c.em) + ' · ' + esc(h.c.canal) + '</small></div></div>'; }).join('') + '</div>' : '<div class="card empty">Nenhuma cobrança registrada.</div>'));
    var sc = main.querySelector('[data-saida-cob]'); if (sc) X.saida(sc, { titulo: 'Pendências: ações atrasadas', subtitulo: pend.length + ' ação(ões) · ' + V.data(V.iso()), html: X.tabelaHtml([['Ação', 'Projeto', 'Responsável', 'Prazo', 'Situação', 'Cobranças']].concat(pend.map(function (t) { return [t.titulo, (V.projeto(t.projetoId) || {}).nome || '—', V.nome(t.responsavelId), V.data(t.prazo), V.situacao(t).nome, (t.cobrancas || []).length]; }))) });
    var gerar = main.querySelector('[data-gerar]');
    function upd() { if (gerar) gerar.disabled = !Object.keys(sel).some(function (k) { return sel[k]; }); }
    V.$$('[data-sel]', main).forEach(function (c) { c.onclick = function (e) { e.stopPropagation(); }; c.onchange = function () { sel[c.dataset.sel] = c.checked; upd(); }; });
    var todas = main.querySelector('[data-todas]'); if (todas) todas.onclick = function () { V.$$('[data-sel]', main).forEach(function (c) { c.checked = true; sel[c.dataset.sel] = true; }); upd(); };
    if (gerar) gerar.onclick = function () { V.cobrar(pend.filter(function (t) { return sel[t.id]; }), function () { setTimeout(V.rota, 50); }); };
  };

  /* ================= PROJETOS ================= */
  T.projetos = function (main, params) {
    var podeCriar = V.criaProjeto(), g = V.ehGestor(), aba = g && params && params.aba === 'finalizados' ? 'finalizados' : 'ativos';
    var fin = g ? V.projetosVisiveis(true).filter(V.finalizado).sort(function (a, b) { return String(b.finalizadoEm).localeCompare(String(a.finalizadoEm)); }) : [];
    var ps = aba === 'finalizados' ? fin : V.projetosVisiveis();
    main.insertAdjacentHTML('beforeend', (g ? '<div class="seg" style="margin-bottom:12px"><a class="btn sm ' + (aba === 'ativos' ? 'primary' : 'ghost') + '" href="#/projetos">' + ic('projetos', 'ic-sm') + 'Em andamento</a><a class="btn sm ' + (aba === 'finalizados' ? 'primary' : 'ghost') + '" href="#/projetos?aba=finalizados">' + ic('escudo', 'ic-sm') + 'Projetos finalizados (' + fin.length + ')</a></div>' : '') +
      (aba === 'finalizados' ? '<div class="notice" style="margin-bottom:14px">' + ic('escudo') + '<div><b>Arquivo de projetos finalizados</b> — acesso exclusivo de diretores. Cada projeto guarda ações, histórico, justificativas, cobranças, reuniões/ATAs e anexos; use <b>Baixar pasta (.zip)</b> para levar tudo.</div></div>' :
      '<div class="row" style="margin-bottom:14px"><p class="page-intro" style="margin:0;flex:1">Cada projeto tem um <b>chefe</b> e seus <b>coordenadores</b>; os demais participantes recebem ações.</p>' + (podeCriar ? '<button class="btn" data-imp-proj title="Trazer um projeto pronto: ações, responsáveis e documentos">' + ic('subir') + 'Importar projeto</button><button class="btn primary" data-novo>' + ic('mais') + 'Novo projeto</button>' : '') + '</div>') +
      (aba === 'finalizados' ? (ps.length ? '<div class="proj-grid">' + ps.map(cardProjeto).join('') + '</div>' : '<div class="card empty">' + ic('escudo') + 'Nenhum projeto finalizado ainda.</div>') :
      ps.length ? '<div class="proj-grid">' + ps.map(cardProjeto).join('') + '</div>' : '<div class="card empty">' + ic('projetos') + (podeCriar ? '<p style="margin:0 0 12px">Nenhum projeto cadastrado ainda.</p><button class="btn primary" data-novo2>' + ic('mais') + 'Criar o primeiro projeto</button>' + ' <button class="btn" data-imp-proj>' + ic('subir') + 'Importar projeto</button>' : 'Nenhum projeto visível para você.') + '</div>'));
    var n = main.querySelector('[data-novo]'); if (n) n.onclick = function () { T.formProjeto(); };
    var n2 = main.querySelector('[data-novo2]'); if (n2) n2.onclick = function () { T.formProjeto(); };
  };
  document.addEventListener('click', function (e) { if (V.eu && e.target.closest('[data-imp-proj]')) V.IMPORTA.janela(); });
  /* botões dentro do cartão do projeto (o cartão é um link): não abrem o projeto */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-nova-acao], [data-plano-proj]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (b.dataset.novaAcao) T.formTarefa({ projetoId: b.dataset.novaAcao }); else T.planoIA(b.dataset.planoProj);
  }, true);
  T.formProjeto = function (id) {
    var p = id ? V.projeto(id) : null, d = p || { chefeId: V.eu.id, coordenadores: [], membros: [], cor: V.cores[V.S.projetos.length % V.cores.length], status: 'ativo', inicio: V.iso() };
    var users = V.S.usuarios.filter(function (u) { return u.ativo !== false; });
    var lista = function (nome, sel) { return '<div class="user-pick" style="max-height:170px">' + users.map(function (u) { return '<label class="row" style="gap:8px;padding:4px 6px;border-radius:8px;cursor:pointer"><input type="checkbox" name="' + nome + '" value="' + u.id + '"' + (sel.indexOf(u.id) >= 0 ? ' checked' : '') + '>' + V.avatar(u.id, 'sm') + '<span>' + esc(u.nome) + ' <small class="muted">' + esc(u.cargo || '') + '</small></span></label>'; }).join('') + '</div>'; };
    V.janela({ titulo: p ? 'Editar projeto' : 'Novo projeto', largo: true,
      corpo: '<div class="grid"><label class="field"><span>Nome *</span><input class="input" name="nome" value="' + esc(d.nome || '') + '"></label>' +
        '<label class="field"><span>Descrição / objetivo</span><textarea class="input" name="descricao" rows="3">' + esc(d.descricao || '') + '</textarea></label>' +
        '<div class="grid g3"><label class="field"><span>Chefe do projeto *</span><select class="input" name="chefeId">' + V.opcoes(users.map(function (u) { return { id: u.id, nome: u.nome }; }), d.chefeId) + '</select></label>' +
        '<label class="field"><span>Início</span><input class="input" type="date" name="inicio" value="' + esc(d.inicio || '') + '"></label><label class="field"><span>Término previsto</span><input class="input" type="date" name="fim" value="' + esc(d.fim || '') + '"></label>' +
        '<label class="field"><span>Status</span><select class="input" name="status">' + V.opcoes([{ id: 'ativo', nome: 'Ativo' }, { id: 'pausado', nome: 'Pausado' }], d.status === 'pausado' ? 'pausado' : 'ativo') + '</select></label>' +
        '<label class="field"><span>Cor</span><input class="input" type="color" name="cor" value="' + esc(d.cor) + '" style="padding:4px"></label></div>' +
        V.ESTR.campoProjeto(d) + '<div class="grid g2"><div class="field"><span>Coordenadores</span>' + lista('coord', d.coordenadores || []) + '</div><div class="field"><span>Participantes</span>' + lista('memb', d.membros || []) + '</div></div></div>',
      rodape: (p && V.ehGestor() ? '<button class="btn danger" data-del>' + ic('lixo') + 'Excluir</button><span class="spacer"></span>' : '') + (!p ? '<button class="btn" data-imp-aqui>' + ic('subir') + 'Importar projeto</button><span class="spacer"></span>' : '') + '<button class="btn" data-c>Cancelar</button><button class="btn primary" data-ok>' + ic('check') + 'Salvar</button>',
      aoAbrir: function (el, fechar) {
        var ia = el.querySelector('[data-imp-aqui]'); if (ia) ia.onclick = function () { fechar(); V.IMPORTA.janela(); };
        var f = function (n) { return el.querySelector('[name="' + n + '"]'); }, marc = function (n) { return V.$$('[name="' + n + '"]:checked', el).map(function (c) { return c.value; }); };
        el.querySelector('[data-c]').onclick = fechar;
        var del = el.querySelector('[data-del]'); if (del) del.onclick = function () { V.confirmar('Excluir o projeto "' + p.nome + '"? As ações ficam sem projeto.', 'Excluir').then(function (ok) { if (!ok) return; V.S.projetos = V.S.projetos.filter(function (x) { return x.id !== p.id; }); V.S.tarefas.forEach(function (t) { if (t.projetoId === p.id) t.projetoId = ''; }); V.salvar(); V.registrar('Projeto excluído', p.nome); fechar(); location.hash = '#/projetos'; }); };
        el.querySelector('[data-ok]').onclick = function () {
          if (!f('nome').value.trim()) { V.toast('Informe o nome.'); return; }
          var o = p || { id: V.uid(), criadoEm: new Date().toISOString() };
          o.nome = f('nome').value.trim(); o.descricao = f('descricao').value.trim(); o.chefeId = f('chefeId').value; o.inicio = f('inicio').value; o.fim = f('fim').value; o.status = f('status').value; o.cor = f('cor').value;
          o.coordenadores = marc('coord'); o.membros = marc('memb'); V.ESTR.lerProjeto(el, o);
          var esperaP = !p && V.APROV.marcar('projeto', o);
          if (!p) { V.S.projetos.push(o); if (esperaP) { V.APROV.avisarGestores('projeto', o); setTimeout(function () { V.toast('Projeto enviado para o selo de aprovação de um diretor.'); }, 400); } else V.BRIEF.novoProjeto(o); } V.salvar(); V.registrar(p ? 'Projeto editado' : 'Projeto criado', o.nome); fechar(); V.toast('Projeto salvo.');
          if (p) V.rota(); else location.hash = '#/projetos/' + o.id;
        };
      } });
  };
  /* pasta do projeto: ações terminadas que saíram do cronograma */
  function pastaTerminadas(l) {
    if (!l.length) return '';
    l = l.slice().sort(function (a, b) { return String(b.concluidaEm || b.guardada.em).localeCompare(String(a.concluidaEm || a.guardada.em)); });
    return '<div class="s12" data-pasta-fim><h2 class="sec-title">' + ic('check') + 'Pasta do projeto: ações terminadas (' + l.length + ')</h2><div class="table-wrap"><table class="tb"><thead><tr><th>Ação</th><th>Responsável</th><th>Data limite</th><th>Concluída em</th><th>Guardada por</th><th>Anexos</th><th></th></tr></thead><tbody>' + l.map(function (t) {
      return '<tr data-tarefa="' + t.id + '"><td><div class="t-title">' + esc(t.titulo) + '</div></td><td><div class="row" style="flex-wrap:nowrap">' + V.avatar(t.responsavelId, 'sm') + '<span>' + esc(V.nome(t.responsavelId)) + '</span></div></td><td class="num">' + V.data(t.prazo) + '</td><td class="num">' + (t.concluidaEm ? V.data(V.iso(t.concluidaEm)) : '—') + '</td><td>' + esc(V.nome(t.guardada.por)) + '<div class="t-sub">' + V.dataHora(t.guardada.em) + '</div></td><td class="num">' + (t.anexos || []).length + '</td><td data-nao-abre>' + (V.podeJustificar(t) && !V.arquivada(t) ? '<button class="btn sm" data-devolver="' + t.id + '">' + ic('atualizar', 'ic-sm') + 'Devolver ao cronograma</button>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div></div>';
  }
  T.projeto = function (main, params, id) {
    var p = V.projeto(id); if (!p || V.projetosVisiveis(true).indexOf(p) < 0) { main.insertAdjacentHTML('beforeend', '<div class="card empty">Projeto não encontrado ou sem acesso.</div>'); return; }
    var fin = V.finalizado(p), ts = V.tarefasVisiveis(fin).filter(function (t) { return t.projetoId === p.id; }), ab = abertas(ts), pr = progressoProjeto(p.id), lider = V.lideraProjeto(p) && !fin;
    var at = ab.filter(function (t) { return V.situacao(t).id === 'atrasada'; }).length;
    var pessoa = function (uid, papel) { var u = V.usuario(uid); if (!u) return ''; var n = ts.filter(function (t) { return t.responsavelId === uid && t.status !== 'concluida'; }).length; return '<div class="org-node">' + V.avatar(uid) + '<div class="who"><b>' + esc(u.nome) + '</b><small>' + esc(papel) + (u.cargo ? ' · ' + esc(u.cargo) : '') + '</small></div><span class="badge">' + n + ' abertas</span></div>'; };
    main.insertAdjacentHTML('beforeend',
      (fin ? '<div class="notice" style="margin-bottom:12px;border-color:var(--ouro)">' + ic('escudo') + '<div><b>Projeto finalizado</b> em ' + V.dataHora(p.finalizadoEm) + ' por ' + esc(V.nome(p.finalizadoPor)) + ' — arquivo com acesso exclusivo de diretores.' + (p.encerramento ? '<br><b>Encerramento:</b> ' + esc(p.encerramento) : '') +
        '<div class="row" style="margin-top:10px"><button class="btn gold" data-zip>' + ic('baixar') + 'Baixar pasta completa (.zip)</button><button class="btn" data-reabrir>' + ic('atualizar') + 'Reabrir projeto</button></div></div></div>' : '') +
      '<div class="row" style="margin-bottom:14px"><a class="btn sm" href="' + (fin ? '#/projetos?aba=finalizados' : '#/projetos') + '">' + ic('voltar', 'ic-sm') + (fin ? 'Projetos finalizados' : 'Projetos') + '</a><span class="badge" style="background:' + p.cor + ';color:#fff;text-transform:uppercase;letter-spacing:.06em">' + esc(p.status || 'ativo') + '</span>' + (V.ESTR && V.ESTR.seloEixos ? V.ESTR.seloEixos(p, 'topo') : '') + '<span class="spacer"></span>' +
      (V.ESTR && V.ESTR.botaoKpis ? V.ESTR.botaoKpis(p, true) : '') + V.W5H2.icone('projeto', p.id, true) + '<button class="btn ai-btn" data-rel>' + ic('ia') + 'Status report</button><button class="btn" data-xl>' + ic('planilha') + 'Excel</button>' +
      '<button class="btn" data-brief-baixar>' + ic('pdf') + 'Briefing PDF</button><button class="btn" data-brief-enviar>' + ic('email') + 'Enviar briefing</button>' + (lider ? '<button class="btn" data-ed>' + ic('editar') + 'Editar</button><button class="btn primary" data-nova>' + ic('mais') + 'Nova ação</button>' : '') + (lider ? '<button class="btn" data-zip title="Baixar tudo em ZIP; serve também para importar em outro VISION">' + ic('baixar') + 'Exportar pasta</button>' : '') + (V.ARQUIVO.podeFinalizar(p) ? '<button class="btn gold" data-finalizar>' + ic('escudo') + 'Finalizar projeto</button>' : '') + '</div>' +
      (V.APROV.pendente(p) ? '<div class="notice warn" style="margin-bottom:12px">' + ic('escudo') + '<div><b>Aguardando a validação da Direção</b> (pedido de ' + esc(V.nome(p.criadorId)) + ').' + (V.ehGestor() ? ' <a href="#/aprovacoes">Validar ou recusar</a>.' : '') + '</div></div>' : '') +
      (p.descricao ? '<p class="page-intro">' + esc(p.descricao) + '</p>' : '') +
      '<div class="kpis"><div class="card kpi hero-kpi"><div class="lbl">' + ic('alvo') + 'Progresso</div><div class="val num">' + pr + '%</div><div class="sub">' + V.data(p.inicio) + ' → ' + V.data(p.fim) + '</div></div>' +
      '<div class="card kpi"><div class="lbl">' + ic('tarefas') + 'Ações</div><div class="val num">' + ts.length + '</div><div class="sub">' + ab.length + ' abertas</div></div>' +
      '<div class="card kpi alerta"><div class="lbl">' + ic('alerta') + 'Atrasadas</div><div class="val num">' + at + '</div></div>' +
      '<div class="card kpi ok"><div class="lbl">' + ic('check') + 'Concluídas</div><div class="val num">' + (ts.length - ab.length) + '</div></div></div>' +
      '<div class="dash" style="margin-top:14px"><div class="card s4"><h2>' + ic('hierarquia') + 'Equipe do projeto</h2><div class="org">' + pessoa(p.chefeId, 'Chefe do projeto') +
      ((p.coordenadores || []).length ? '<div class="org-children">' + p.coordenadores.map(function (c) { return pessoa(c, 'Coordenador'); }).join('') + '</div>' : '') +
      ((p.membros || []).length ? '<div class="org-children">' + p.membros.map(function (c) { return pessoa(c, 'Participante'); }).join('') + '</div>' : '') + '</div></div>' +
      '<div class="card s8"><h2>' + ic('gantt') + 'Cronograma de Ações</h2>' + gantt(ts) + '</div>' +
      V.ESTR.cartaoProjeto(p, ts) + (V.CONSID_PROJ && (V.ehGestor() || V.CONSID_PROJ.lista(p).length) ? '<div class="card s12 cp-card">' + V.CONSID_PROJ.bloco(p) + '</div>' : '') + '<div class="s12"><h2 class="sec-title">' + ic('tarefas') + 'Ações do projeto</h2>' + tabela(ts.sort(function (a, b) { return String(a.prazo).localeCompare(String(b.prazo)); }).filter(function (t) { return !V.guardada(t); })) + '</div>' + pastaTerminadas(ts.filter(V.guardada)) + V.IMPORTA.cartaoDocs(p, lider) + '</div>');
    V.IMPORTA.ligarDocs(main, p);
    if (V.CONSID_PROJ) V.CONSID_PROJ.ligar(main, function () { V.rota(); });
    var q = function (s) { return main.querySelector(s); };
    if (q('[data-nova]')) q('[data-nova]').onclick = function () { T.formTarefa({ projetoId: p.id }); };
    if (q('[data-ed]')) q('[data-ed]').onclick = function () { T.formProjeto(p.id); };
    if (q('[data-finalizar]')) q('[data-finalizar]').onclick = function () { V.ARQUIVO.finalizar(p); };
    if (q('[data-zip]')) q('[data-zip]').onclick = function () { V.ARQUIVO.baixarPasta(p); };
    if (q('[data-reabrir]')) q('[data-reabrir]').onclick = function () { V.ARQUIVO.reabrir(p); };
    q('[data-brief-baixar]').onclick = function () { V.BRIEF.baixarProjeto(p); };
    if (q('[data-brief-enviar]')) q('[data-brief-enviar]').onclick = function () { V.BRIEF.manualProjeto(p); };
    q('[data-xl]').onclick = function () { X.excel('VISION - ' + p.nome, [{ nome: 'Ações', linhas: X.tarefasParaLinhas(ts) }]); };
    q('[data-rel]').onclick = function () {
      V.analiseIA('Status report — ' + p.nome, SIS_GESTAO, 'Escreva um status report executivo deste projeto para a diretoria: semáforo geral (verde/amarelo/vermelho) com justificativa, entregas realizadas, próximos marcos, riscos e impedimentos, ações recomendadas em 5W2H (tabela) e quem precisa ser cobrado. Dados:\n' + JSON.stringify({ projeto: p, chefe: V.nome(p.chefeId), coordenadores: (p.coordenadores || []).map(V.nome), progresso: pr, tarefas: ts.map(function (t) { return { titulo: t.titulo, resp: V.nome(t.responsavelId), prazo: t.prazo, status: V.statusNome(t.status), situacao: V.situacao(t).nome, progresso: t.progresso, ultima: (t.atualizacoes[0] || {}).texto }; }) }));
    };
  };

  /* ================= EQUIPE ================= */
  T.equipe = function (main, params) {
    var users = V.usuariosVisiveis(), podeCad = V.podeAdministrar(), aba = (params && params.aba) || 'org';
    main.insertAdjacentHTML('beforeend', '<div class="row" style="margin-bottom:14px"><div class="seg"><button data-a="org"' + (aba === 'org' ? ' aria-pressed="true"' : '') + '>' + ic('hierarquia', 'ic-sm') + 'Organograma</button><button data-a="pessoas"' + (aba === 'pessoas' ? ' aria-pressed="true"' : '') + '>' + ic('equipe', 'ic-sm') + 'Pessoas</button>' + (podeCad ? '<button data-a="membros"' + (aba === 'membros' ? ' aria-pressed="true"' : '') + '>' + ic('email', 'ic-sm') + 'Membros e convites</button>' : '') + '</div><span class="spacer"></span>' +
      (podeCad ? '<button class="btn primary" data-novo>' + ic('mais') + 'Novo usuário</button>' : '') + '</div><div data-c></div>');
    var c = main.querySelector('[data-c]');
    function carga(uid) { var ts = abertas(V.S.tarefas.filter(function (t) { return t.responsavelId === uid; })); return { a: ts.length, x: ts.filter(function (t) { return V.situacao(t).id === 'atrasada'; }).length }; }
    function no(u) {
      var k = carga(u.id), filhos = users.filter(function (x) { return x.chefeId === u.id; });
      return '<div><div class="org-node" data-user="' + u.id + '" style="cursor:' + (podeCad ? 'pointer' : 'default') + '">' + V.avatar(u.id) + '<div class="who"><b>' + esc(u.nome) + '</b><small>' + esc(u.cargo || '') + ' · ' + esc(V.nivelNome(u)) + (u.setor ? ' · ' + esc(u.setor) : '') + '</small></div>' +
        '<span class="badge">' + k.a + ' abertas</span>' + (k.x ? '<span class="badge b-bad">' + k.x + ' atrasadas</span>' : '') + '</div>' + (filhos.length ? '<div class="org-children">' + filhos.map(no).join('') + '</div>' : '') + '</div>';
    }
    function desenhar() {
      V.$$('[data-a]', main).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.a === aba); });
      if (aba === 'membros' && V.MEMBROS) { V.MEMBROS.tela(c); return; }
      if (aba === 'org') {
        /* pessoas divididas por nível de acesso, em cartões (mesmo visual da escolha de nível no cadastro) */
        var NIV = [['ti', 'TI — administração do sistema', 'TI', function (u) { return u.papel === 'admin'; }, V.PAPEIS.admin], ['dir', 'Direção — 100% de acesso (Presidente, Superintendente, Diretor Executivo, Controladoria)', 'Direção', function (u) { return u.papel === 'gestor'; }, V.PAPEIS.gestor], ['coordenador', 'Gerentes', 'Gerente', function (u) { return u.papel === 'coordenador'; }, V.PAPEIS.coordenador], ['colaborador', 'Colaboradores', 'Colaborador', function (u) { return u.papel === 'colaborador'; }, V.PAPEIS.colaborador]];
        var cartao = function (u) {
          var nivel = u.papel === 'admin' && !(u.global && V.modoDemo) ? 'TI' : V.nivelNome(u);
          return '<div class="niv-card" data-user="' + u.id + '" style="cursor:' + (podeCad ? 'pointer' : 'default') + '">' + V.avatar(u.id, 'sm') + '<b>' + esc(u.nome) + '</b><span class="niv-tag niv-t-' + u.papel + '">' + esc(nivel) + '</span>' + (u.perfilSolicitado && u.perfilSolicitado !== u.papel && V.PAPEIS[u.perfilSolicitado] ? '<span class="badge b-warn" title="Perfil pedido no autocadastro: confirme ao editar">solicitou ' + esc((V.PERFIS_CAD || []).reduce(function (r, y) { return y[0] === u.perfilSolicitado ? y[1] : r; }, V.PAPEIS[u.perfilSolicitado].nome)) + '</span>' : '') + '</div>';
        };
        c.innerHTML = '<p class="page-intro">Equipe por nível de acesso. Direção (Presidente, Superintendente, Diretor Executivo e Controladoria) tem 100% de acesso; gerentes, os seus projetos e ações, criando projetos com o aval da direção; colaboradores, os seus projetos e ações, sem criar projetos.' + (podeCad ? ' Clique em uma pessoa para editar.' : '') + '</p>' +
          NIV.map(function (n) {
            var l = users.filter(n[3]).sort(function (x, y) { return (x.papel === 'admin' ? 0 : 1) - (y.papel === 'admin' ? 0 : 1) || x.nome.localeCompare(y.nome, 'pt-BR'); });
            if (!l.length) return '';
            return '<section class="niv-sec niv-' + n[0] + '"><div class="niv-cab"><span class="clr-n">N' + n[4].nivel + '</span><div><b>' + n[1] + '</b><small>' + esc(n[4].desc) + '</small></div><span class="badge">' + l.length + ' pessoa(s)</span></div><div class="niv-grid">' + l.map(cartao).join('') + '</div></section>';
          }).join('');
      } else {
        c.innerHTML = '<div class="table-wrap"><table class="tb"><thead><tr><th>Pessoa</th><th>Nível de acesso</th><th>Setor</th><th>Chefe imediato</th><th>Abertas</th><th>Atrasadas</th></tr></thead><tbody>' + users.map(function (u) {
          var k = carga(u.id); return '<tr data-user="' + u.id + '"><td><div class="row" style="flex-wrap:nowrap">' + V.avatar(u.id, 'sm') + '<div><div class="t-title">' + esc(u.nome) + '</div><div class="t-sub">' + esc(u.cargo || '') + ' · ' + esc(u.email || 'sem e-mail') + '</div></div></div></td><td><span class="badge ' + (u.papel === 'admin' || u.papel === 'gestor' ? 'b-gold' : u.papel === 'coordenador' ? 'b-info' : '') + '">N' + V.PAPEIS[u.papel].nivel + ' · ' + esc(V.nivelNome(u)) + '</span>' + (u.perfilSolicitado && u.perfilSolicitado !== u.papel && V.PAPEIS[u.perfilSolicitado] ? ' <span class="badge b-warn" title="Perfil pedido no autocadastro: confirme em Editar">solicitou ' + esc((V.PERFIS_CAD || []).reduce(function (a, y) { return y[0] === u.perfilSolicitado ? y[1] : a; }, V.PAPEIS[u.perfilSolicitado].nome)) + '</span>' : '') + '</td><td>' + esc(u.setor || '—') + '</td><td>' + esc(V.nome(u.chefeId)) + '</td><td class="num">' + k.a + '</td><td class="num">' + (k.x ? '<span class="badge b-bad">' + k.x + '</span>' : '0') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
      }
      V.$$('[data-user]', c).forEach(function (r) { r.onclick = function () { if (podeCad) T.formUsuario(r.dataset.user); else location.hash = '#/tarefas'; }; });
    }
    V.$$('[data-a]', main).forEach(function (b) { b.onclick = function () { aba = b.dataset.a; desenhar(); }; });
    var nv = main.querySelector('[data-novo]'); if (nv) nv.onclick = function () { T.formUsuario(); };
    desenhar();
  };
  T.formUsuario = function (id) {
    var u = id ? V.usuario(id) : null, d = u || { papel: 'colaborador', cor: V.cores[V.S.usuarios.length % V.cores.length], chefeId: V.eu.id };
    var outros = V.S.usuarios.filter(function (x) { return x.id !== id && x.ativo !== false; });
    var proprio = !!u && u.id === V.eu.id;
    var papeis = Object.keys(V.PAPEIS).filter(function (k) { return V.ehAdmin() || k !== 'admin' || d.papel === 'admin'; }).sort(function (a, b) { return V.PAPEIS[b].nivel - V.PAPEIS[a].nivel; });
    V.janela({ titulo: u ? 'Editar usuário' : 'Novo usuário', largo: true,
      corpo: '<div class="grid"><div class="grid g2"><label class="field"><span>Nome completo *</span><input class="input" name="nome" value="' + esc(d.nome || '') + '"></label><label class="field"><span>E-mail (para cobranças)</span><input class="input" type="email" name="email" value="' + esc(d.email || '') + '"></label>' +
        '<label class="field"><span>Celular</span><input class="input" name="telefone" value="' + esc(d.telefone || '') + '"></label><label class="field"><span>Credenciamento</span><input class="input" disabled value="' + (u && V.MEMBROS ? esc(V.MEMBROS.situacao(u).nome) : 'Novo — envie o convite em Membros e convites') + '"></label>' +
        '<label class="field"><span>Cargo / função</span><input class="input" name="cargo" value="' + esc(d.cargo || '') + '"></label><label class="field"><span>Setor</span><input class="input" name="setor" list="setores" value="' + esc(d.setor || '') + '"><datalist id="setores">' + (V.S.org.setores || []).map(function (s) { return '<option value="' + esc(s) + '">'; }).join('') + '</datalist></label>' +
        '<label class="field"><span>Chefe imediato</span><select class="input" name="chefeId">' + V.opcoes(outros.map(function (x) { return { id: x.id, nome: x.nome }; }), d.chefeId, '— nenhum (topo) —') + '</select></label>' +
        '<label class="field"><span>' + (u ? 'Nova senha (deixe em branco para manter)' : 'Senha inicial (ou deixe em branco e envie convite)') + '</span><input class="input" type="password" name="senha" autocomplete="new-password"></label><label class="field"><span>Cor</span><input class="input" type="color" name="cor" value="' + esc(d.cor) + '" style="padding:4px"></label></div>' +
        '<fieldset class="clr"' + (proprio ? ' disabled' : '') + '><legend>Nível de acesso (clearance) *' + (proprio ? ' <small class="muted">— você não pode alterar o próprio nível</small>' : '') + '</legend>' + papeis.map(function (k) {
          var p = V.PAPEIS[k]; return '<label class="clr-op"><input type="radio" name="papel" value="' + k + '"' + (k === d.papel ? ' checked' : '') + '><span class="clr-n">N' + p.nivel + '</span><span><b>' + esc(p.nome) + '</b><small>' + esc(p.desc) + '</small></span></label>';
        }).join('') + '</fieldset><label class="field" data-funcao' + (d.papel === 'gestor' ? '' : ' hidden') + '><span>Função na Direção (100% de acesso)</span><select class="input" name="funcao">' + V.opcoes(V.FUNCOES_DIRECAO.map(function (x) { return { id: x, nome: x }; }), d.funcao || '', '— escolha —') + '</select></label>' + (V.ehAdmin() ? '<label class="field" data-ti' + (proprio || d.papel === 'gestor' ? '' : ' hidden') + '><span><input type="checkbox" name="ti"' + (d.papel === 'gestor' && d.ti === true ? ' checked' : '') + '> <b>Acesso total: Diretor + TI</b></span><small class="muted">Vê e edita tudo, inclusive o planejamento estratégico, e administra o sistema. Use só para quem responde pela instituição: tira a separação entre quem configura e quem decide.</small></label>' : '') +
        '<div data-limite>' + V.limiteHtml(d.papel || 'colaborador') + '</div>' +
        '<div class="notice">' + ic('escudo') + '<div>Cada pessoa entra com <b>usuário e senha próprios</b> e só vê o que o perfil permite. Peça para trocar a senha no primeiro acesso (Configurações › Meu perfil).</div></div></div>',
      rodape: (u && u.id !== V.eu.id ? '<button class="btn danger" data-des>' + ic('lixo') + (u.ativo === false ? 'Reativar' : 'Desativar') + '</button><span class="spacer"></span>' : '') + '<button class="btn" data-c>Cancelar</button><button class="btn primary" data-ok>' + ic('check') + 'Salvar</button>',
      aoAbrir: function (el, fechar) {
        V.$$('[name="papel"]', el).forEach(function (r) { r.onchange = function () { el.querySelector('[data-limite]').innerHTML = V.limiteHtml(r.value); el.querySelector('[data-funcao]').hidden = r.value !== 'gestor'; var dt = el.querySelector('[data-ti]'); if (dt) dt.hidden = !(proprio || r.value === 'gestor'); }; });
        var cti = el.querySelector('[name="ti"]'); if (cti) cti.onchange = function () { var pc = el.querySelector('[name="papel"]:checked'); el.querySelector('[data-funcao]').hidden = !(cti.checked || (pc && pc.value === 'gestor')); };
        var f = function (n) { return el.querySelector('[name="' + n + '"]'); };
        el.querySelector('[data-c]').onclick = fechar;
        var des = el.querySelector('[data-des]'); if (des) des.onclick = function () { u.ativo = u.ativo === false; V.salvar(); V.registrar(u.ativo ? 'Usuário reativado' : 'Usuário desativado', u.nome); fechar(); V.rota(); };
        el.querySelector('[data-ok]').onclick = function () {
          if (!f('nome').value.trim()) { V.toast('Informe o nome.'); return; }
          if (f('senha').value && !V.senhaForte(f('senha').value)) { V.toast(V.REGRA_SENHA); return; }
          if (f('chefeId').value && id && V.subordinados(id).indexOf(f('chefeId').value) >= 0) { V.toast('O chefe não pode ser um subordinado desta pessoa.'); return; }
          var o = u || { id: V.uid(), criadoEm: new Date().toISOString(), ativo: true, convite: { status: 'pendente' } };
          if (f('senha').value) { o.senhaProvisoria = !!(u && u.id !== V.eu.id) || !u; o.provisoriaAte = new Date(Date.now() + 7 * 864e5).toISOString(); }
          var nivel = el.querySelector('[name="papel"]:checked'); if (!nivel) { V.toast('Escolha o nível de acesso.'); return; }
          if (u && u.papel === 'admin' && !V.ehAdmin()) { V.toast('Só um administrador altera outro administrador.'); return; }
          ['nome', 'email', 'telefone', 'cargo', 'setor', 'chefeId', 'cor'].forEach(function (k) { o[k] = f(k).value.trim(); });
          if (!proprio) o.papel = nivel.value;
          var tiEl = f('ti');
          if (tiEl && V.ehAdmin()) { if (tiEl.checked) { if (o.papel !== 'gestor' || !o.ti) V.registrar('Acesso total (Diretor + TI) concedido', o.nome || ''); o.papel = 'gestor'; o.ti = true; } else if (o.ti) { o.ti = false; if (proprio) o.papel = 'admin'; V.registrar('Acesso total retirado', o.nome || ''); } }
          if (o.papel !== 'gestor') o.ti = false;
          o.funcao = o.papel === 'gestor' ? f('funcao').value : '';
          if (o.setor && (V.S.org.setores || []).indexOf(o.setor) < 0) V.S.org.setores.push(o.setor);
          var fim = function () { if (!u) V.S.usuarios.push(o); V.salvar(); V.registrar(u ? 'Usuário editado' : 'Usuário criado', o.nome); fechar(); V.toast('Usuário salvo.'); V.rota(); };
          if (f('senha').value) V.definirSenha(o, f('senha').value).then(fim); else fim();
        };
      } });
  };
})();

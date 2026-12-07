/* VISION — Dashboard: a saúde da instituição em uma tela.
   Diretoria vê tudo (estratégia, financeiro, projetos, áreas, validações); coordenador vê só a sua área;
   colaborador vê só as próprias ações. Tudo calculado aqui; a IA só resume o que está na tela. */
(function () {
  'use strict';
  var V = window.V, X = V.X, esc = V.esc, ic = V.ic, DB = V.DASH = {};
  var COR = { ok: '#2F8A5F', warn: '#C98A12', bad: '#C0392B', none: '#8A99A6' };
  var pct = function (v, d) { return v == null || !isFinite(v) ? '—' : (+v).toLocaleString('pt-BR', { maximumFractionDigits: d == null ? 1 : d }) + '%'; };
  var abertas = function (l) { return l.filter(function (t) { return t.status !== 'concluida' && t.status !== 'cancelada' && !V.APROV.emEspera(t); }); };

  /* risco do projeto: ações atrasadas ou progresso bem abaixo do tempo decorrido */
  DB.riscoProjeto = function (p, ts) {
    var ab = abertas(ts), atr = ab.filter(function (t) { return V.situacao(t).id === 'atrasada'; }).length, pr = V.progressoProjeto(p.id), esp = null;
    if (V.dataValida(p.inicio) && V.dataValida(p.fim) && p.fim > p.inicio) { var ini = new Date(p.inicio).getTime(), fim = new Date(p.fim).getTime(); esp = Math.max(0, Math.min(100, Math.round((Date.now() - ini) / (fim - ini) * 100))); }
    var cls = atr >= 2 || (esp != null && pr < esp - 25) ? 'bad' : atr || (esp != null && pr < esp - 10) ? 'warn' : 'ok';
    return { cls: cls, atrasadas: atr, abertas: ab.length, progresso: pr, esperado: esp, nome: cls === 'bad' ? 'Em risco' : cls === 'warn' ? 'Atenção' : 'No ritmo' };
  };
  /* o que cada nível enxerga */
  DB.escopo = function () {
    var eu = V.eu, dir = V.ehGestor(), ts = V.tarefasVisiveis().filter(function (t) { return !V.guardada(t); }), ps = V.projetosVisiveis();
    if (eu.papel === 'colaborador') ts = ts.filter(function (t) { return t.responsavelId === eu.id || (t.corresponsaveis || []).indexOf(eu.id) >= 0; });
    var e = V.ESTR && V.ESTR.dados(), kpis = [];
    if (e) kpis = dir ? e.kpis.slice() : e.kpis.filter(function (k) { return k.responsavelId === eu.id || ps.some(function (p) { return (p.kpiIds || []).indexOf(k.id) >= 0; }) || ts.some(function (t) { return V.ESTR.kpiDaAcao(t) === k; }); });
    return { dir: dir, tarefas: ts, projetos: ps, kpis: kpis, estrategia: e };
  };
  DB.areas = function (ts) {
    var g = {};
    ts.forEach(function (t) { var u = V.usuario(t.responsavelId), a = (u && u.setor) || 'Sem área'; (g[a] = g[a] || []).push(t); });
    return Object.keys(g).map(function (a) { var ab = abertas(g[a]), s = function (id) { return ab.filter(function (t) { return V.situacao(t).id === id; }).length; }, atr = s('atrasada'); return { area: a, abertas: ab.length, atrasadas: atr, vencendo: s('vence'), paradas: s('parada'), noPrazo: ab.length ? Math.round((ab.length - atr) / ab.length * 100) : 100, concluidas: g[a].filter(function (t) { return t.status === 'concluida'; }).length }; })
      .sort(function (x, y) { return y.atrasadas - x.atrasadas || y.abertas - x.abertas; });
  };
  DB.numeros = function () {
    var s = DB.escopo(), ab = abertas(s.tarefas), atr = ab.filter(function (t) { return V.situacao(t).id === 'atrasada'; }), fs = s.kpis.map(V.ESTR.farol), q = function (c) { return fs.filter(function (f) { return f.cls === c; }).length; };
    var fin = null; if (s.dir && V.FIN && V.FIN.dados()) { var m = V.FIN.ultimoMes(); fin = { mes: m, r: V.FIN.dre([m]), o: V.FIN.dre([m], 'orcado'), serie: V.FIN.dados().linhas.length ? mesesCom() : [] }; }
    var riscos = s.projetos.map(function (p) { return { p: p, r: DB.riscoProjeto(p, s.tarefas.filter(function (t) { return t.projetoId === p.id; })) }; });
    return { s: s, abertas: ab, atrasadas: atr.sort(function (a, b) { return String(a.prazo).localeCompare(String(b.prazo)); }), vencendo: ab.filter(function (t) { return V.situacao(t).id === 'vence'; }), kOk: q('ok'), kWarn: q('warn'), kBad: q('bad'), kNone: q('none'),
      alinhamento: s.estrategia ? V.ESTR.alinhamento().indice : null, fin: fin, riscos: riscos, validacoes: V.APROV.contagem(), areas: DB.areas(s.tarefas) };
  };
  function mesesCom() { var ano = V.FIN.dados().ano, out = []; for (var i = 1; i <= 12; i++) { var m = ano + '-' + String(i).padStart(2, '0'); if (V.FIN.temRealizado(m)) out.push(m); } return out; }

  /* =================== TELA =================== */
  V.telas.dashboard = function (main) {
    var n = DB.numeros(), s = n.s, eu = V.eu, h = new Date().getHours(), oi = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    var nivel = s.dir ? 'Visão da Diretoria: toda a instituição' : eu.papel === 'coordenador' ? 'Sua área: projetos e ações em que você está' : 'Suas ações e os projetos de que participa';
    var tile = function (rot, val, sub, cor, href, icone) { return '<a class="db-tile" href="' + (href || '#') + '" style="--c:' + cor + '"><span class="db-tile-l">' + ic(icone || 'grafico', 'ic-sm') + rot + '</span><b>' + val + '</b><small>' + (sub || '') + '</small></a>'; };
    var tiles = [];
    if (n.alinhamento != null && eu.papel !== 'colaborador') tiles.push(tile('Alinhamento estratégico', n.alinhamento + '%', 'projetos e ações ligados aos KPIs', n.alinhamento >= 80 ? COR.ok : n.alinhamento >= 50 ? COR.warn : COR.bad, '#/estrategia', 'alvo'));
    if (s.kpis.length) tiles.push(tile('KPIs', '<span style="color:' + COR.ok + '">' + n.kOk + '</span> · <span style="color:' + COR.warn + '">' + n.kWarn + '</span> · <span style="color:' + COR.bad + '">' + n.kBad + '</span>', 'no alvo · atenção · fora da meta', n.kBad ? COR.bad : n.kWarn ? COR.warn : COR.ok, '#/estrategia?aba=kpis', 'grafico'));
    if (n.fin) { tiles.push(tile('Resultado ' + n.fin.mes.slice(5) + '/' + n.fin.mes.slice(0, 4), V.FIN.reais(n.fin.r.resultado, true), 'margem ' + pct(n.fin.r.margem) + ' (orçado ' + pct(n.fin.o.margem) + ')', n.fin.r.margem >= n.fin.o.margem ? COR.ok : COR.warn, '#/financeiro', 'grafico')); tiles.push(tile('Índice de glosas', pct(n.fin.r.glosaPct), 'orçado ' + pct(n.fin.o.glosaPct), n.fin.r.glosaPct <= n.fin.o.glosaPct ? COR.ok : COR.bad, '#/financeiro?aba=orcado', 'alerta')); }
    tiles.push(tile('Ações atrasadas', n.atrasadas.length, 'de ' + n.abertas.length + ' em aberto', n.atrasadas.length ? COR.bad : COR.ok, '#/busca?sit=atrasada', 'alerta'));
    tiles.push(tile('Vencem em breve', n.vencendo.length, 'próximos ' + (V.S.config.cobranca.avisoDiasAntes || 3) + ' dias', n.vencendo.length ? COR.warn : COR.ok, '#/busca?sit=vence', 'relogio'));
    if (eu.papel !== 'colaborador') { var risco = n.riscos.filter(function (x) { return x.r.cls === 'bad'; }).length; tiles.push(tile('Projetos em risco', risco, 'de ' + n.riscos.length + ' ativos', risco ? COR.bad : COR.ok, '#/projetos', 'projetos')); }
    if (s.dir && V.LACUNAS) { var nl = V.LACUNAS.contar(); tiles.push(tile('Lacunas para completar', nl, nl ? 'cadastros incompletos (Estruturar com IA)' : 'estrutura completa', nl ? COR.warn : COR.ok, '#/estruturar?aba=lacunas', 'raio')); }
    if (n.validacoes && eu.papel !== 'colaborador') tiles.push(tile(s.dir ? 'Aguardando validação' : 'Seus pedidos de validação', n.validacoes, s.dir ? 'projetos e ações para dar o selo' : 'aguardando a Direção', COR.warn, '#/aprovacoes', 'escudo'));

    var kpiCards = s.kpis.map(function (k) { var f = V.ESTR.farol(k), ex = V.ESTR.eixoDoKpi(k); return '<button class="db-kpi" data-k="' + k.id + '" style="--c:' + COR[f.cls] + ';--e:' + esc(ex ? ex.cor : '#8A99A6') + '"><span class="db-kpi-n">' + esc(k.nome) + '</span><span class="db-kpi-v"><b>' + (f.ultimo ? (+f.ultimo.valor).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + (k.unidade === '%' ? '%' : '') : '—') + '</b><small>meta ' + esc(String(k.meta == null ? '—' : k.meta)) + (k.unidade && k.unidade !== '%' ? ' ' + esc(k.unidade) : k.unidade === '%' ? '%' : '') + '</small></span>' + V.ESTR.sparkline(k, 120, 30) + '<span class="db-kpi-f">' + esc(f.nome) + (ex ? ' · ' + esc(ex.nome) : '') + '</span></button>'; }).join('');
    var projHtml = n.riscos.slice().sort(function (a, b) { var o = { bad: 0, warn: 1, ok: 2 }; return o[a.r.cls] - o[b.r.cls] || b.r.atrasadas - a.r.atrasadas; }).slice(0, 8).map(function (x) {
      return '<a class="db-proj" href="#/projetos/' + x.p.id + '"><span class="db-dot" style="background:' + COR[x.r.cls] + '"></span><span class="db-proj-n"><b>' + esc(x.p.nome) + '</b><small>' + esc(x.r.nome) + (x.r.atrasadas ? ' · ' + x.r.atrasadas + ' atrasada(s)' : '') + (x.r.esperado != null ? ' · tempo decorrido ' + x.r.esperado + '%' : '') + '</small></span><span class="db-proj-b">' + V.barra(x.r.progresso) + '<small class="num">' + x.r.progresso + '%</small></span></a>';
    }).join('');
    var areaHtml = n.areas.length ? '<div class="table-wrap"><table class="tb"><thead><tr><th>Área</th><th>Em aberto</th><th>Atrasadas</th><th>Vencem logo</th><th>Sem atualização</th><th>No prazo</th></tr></thead><tbody>' + n.areas.map(function (a) { return '<tr><td><b>' + esc(a.area) + '</b></td><td class="num">' + a.abertas + '</td><td class="num">' + (a.atrasadas ? '<span class="badge b-bad">' + a.atrasadas + '</span>' : '0') + '</td><td class="num">' + (a.vencendo ? '<span class="badge b-warn">' + a.vencendo + '</span>' : '0') + '</td><td class="num">' + a.paradas + '</td><td style="min-width:120px">' + V.barra(a.noPrazo, a.noPrazo >= 90) + '<small class="num">' + a.noPrazo + '%</small></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">Sem ações em aberto.</div>';
    var urg = n.atrasadas.slice(0, 6).map(function (t) { return '<div class="db-urg" data-tarefa="' + t.id + '"><span class="badge b-bad">' + (-V.diasAte(t.prazo)) + 'd</span><span><b>' + esc(t.titulo) + '</b><small>' + esc(V.nome(t.responsavelId)) + ' · ' + esc((V.projeto(t.projetoId) || {}).nome || 'sem projeto') + '</small></span></div>'; }).join('');
    var finHtml = '';
    if (n.fin) { var ms = n.fin.serie, M = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']; finHtml = '<div class="card s6"><h2>' + ic('grafico') + 'Financeiro<span class="spacer"></span><a class="btn sm" href="#/financeiro">Abrir</a></h2><div class="db-fin"><div><small>Receita líquida</small><b>' + V.FIN.reais(n.fin.r.liquida, true) + '</b></div><div><small>Custos + despesas</small><b>' + V.FIN.reais(n.fin.r.custos + n.fin.r.despesas, true) + '</b></div><div><small>Resultado</small><b style="color:' + (n.fin.r.resultado >= 0 ? COR.ok : COR.bad) + '">' + V.FIN.reais(n.fin.r.resultado, true) + '</b></div></div>' + V.grafico({ tipo: 'linha', rotulos: ms.map(function (m) { return M[+m.slice(5) - 1]; }), series: [{ nome: 'Margem (%)', valores: ms.map(function (m) { return +V.FIN.dre([m]).margem.toFixed(1); }), cor: '#2F8A5F' }, { nome: 'Glosas (%)', valores: ms.map(function (m) { return +V.FIN.dre([m]).glosaPct.toFixed(1); }), cor: '#C0392B' }] }) + '</div>'; }

    main.insertAdjacentHTML('beforeend', '<div class="db-cab card"><div><small class="estr-kicker">' + esc(V.S.org.nome || '') + ' · ' + V.data(V.iso()) + '</small><h2>' + oi + ', ' + esc(eu.nome.split(' ')[0]) + '</h2><p class="muted" style="margin:0">' + esc(nivel) + '</p></div><div class="row db-acoes"><button class="btn ai-btn" data-resumo>' + ic('ia') + 'Resumo da IA</button><button class="btn gold" data-xl>' + ic('planilha') + 'Baixar dashboard (Excel)</button>' + X.botoesSaida('').replace('PDF</button>', 'Baixar dashboard (PDF)</button>') + (V.ESTR && V.ESTR.anexos().dash ? '<button class="btn gold" data-baixar-dash title="' + esc(V.ESTR.anexos().dash.nome) + '">' + ic('baixar') + 'Baixar dashboard anexado</button>' : '') + (V.ESTR && V.ESTR.podeAnexar() ? '<button class="btn" data-anexar="dash">' + ic('subir') + (V.ESTR.anexos().dash ? 'Trocar dashboard anexado' : 'Anexar dashboard') + '</button>' : '') + '</div></div>' +
      '<div class="db-tiles">' + tiles.join('') + '</div>' +
      (kpiCards ? '<h2 class="sec-title">' + ic('alvo') + (s.dir ? 'KPIs estratégicos' : 'Seus KPIs') + '<span class="spacer"></span><a class="btn sm" href="#/estrategia?aba=kpis">Todos os KPIs</a></h2><div class="db-kpis">' + kpiCards + '</div>' : '') +
      '<div class="dash" style="margin-top:14px">' + (eu.papel !== 'colaborador' ? '<div class="card s6"><h2>' + ic('projetos') + 'Projetos<span class="spacer"></span><small class="muted">os em risco primeiro</small></h2>' + (projHtml || '<div class="empty">Sem projetos ativos.</div>') + '</div>' : '') +
      '<div class="card s6"><h2>' + ic('alerta') + 'Atenção agora</h2>' + (urg || '<div class="empty">' + ic('check') + 'Nenhuma ação atrasada.</div>') + (n.atrasadas.length > 6 ? '<a class="btn sm" href="#/busca?sit=atrasada" style="margin-top:8px">Ver as ' + n.atrasadas.length + ' atrasadas</a>' : '') + '</div>' +
      finHtml + (eu.papel !== 'colaborador' ? '<div class="card s' + (finHtml ? 6 : 12) + '"><h2>' + ic('equipe') + 'Ações por área</h2>' + areaHtml + '</div>' : '') + '</div>');
    V.$$('[data-k]', main).forEach(function (b) { b.onclick = function () { V.ESTR.detalheKpi(b.dataset.k); }; });
    main.querySelector('[data-xl]').onclick = function () { V.toast('Montando o Excel…'); DB.excel(n); };
    if (V.ESTR && V.ESTR.ligarAnexos) V.ESTR.ligarAnexos(main);
    main.querySelector('[data-resumo]').onclick = function () { V.assistenteCom('Faça o resumo executivo do Dashboard em até 6 linhas: o que está bom, o que piorou, os 3 pontos que pedem decisão agora (com nome do projeto, KPI ou área) e uma recomendação. Use só os dados do VISION: ' + resumoTexto(n), [], 'gh-anthropics-knowledge-work-plugins-operations-skills-status-report'); };
    X.saida(main.querySelector('.db-acoes'), function () { return { titulo: 'Dashboard — ' + (V.S.org.nome || 'VISION'), subtitulo: nivel + ' · ' + V.data(V.iso()), html: relatorio(n) }; });
  };
  function resumoTexto(n) {
    return JSON.stringify({ kpis_no_alvo: n.kOk, kpis_atencao: n.kWarn, kpis_fora: n.kBad, alinhamento: n.alinhamento, acoes_abertas: n.abertas.length, atrasadas: n.atrasadas.length, vencendo: n.vencendo.length, projetos_em_risco: n.riscos.filter(function (x) { return x.r.cls === 'bad'; }).map(function (x) { return x.p.nome; }),
      kpis_fora_da_meta: n.s.kpis.filter(function (k) { return V.ESTR.farol(k).cls === 'bad'; }).map(function (k) { return k.nome; }), financeiro: n.fin ? { mes: n.fin.mes, margem: +n.fin.r.margem.toFixed(1), margem_orcada: +n.fin.o.margem.toFixed(1), glosas: +n.fin.r.glosaPct.toFixed(1) } : null, areas: n.areas.slice(0, 6) });
  }
  function relatorio(n) {
    var t = function (c, l) { return X.tabelaHtml([c].concat(l)); };
    return '<h2>Números principais</h2>' + t(['Indicador', 'Valor'], [['Alinhamento estratégico', n.alinhamento == null ? '—' : n.alinhamento + '%'], ['KPIs no alvo / atenção / fora', n.kOk + ' / ' + n.kWarn + ' / ' + n.kBad], ['Ações em aberto / atrasadas', n.abertas.length + ' / ' + n.atrasadas.length], ['Projetos em risco', n.riscos.filter(function (x) { return x.r.cls === 'bad'; }).length + ' de ' + n.riscos.length]].concat(n.fin ? [['Resultado do mês', V.FIN.reais(n.fin.r.resultado)], ['Margem operacional', pct(n.fin.r.margem) + ' (orçado ' + pct(n.fin.o.margem) + ')'], ['Índice de glosas', pct(n.fin.r.glosaPct)]] : [])) +
      (n.s.kpis.length ? '<h2>KPIs</h2>' + t(['KPI', 'Último', 'Meta', 'Farol'], n.s.kpis.map(function (k) { var f = V.ESTR.farol(k); return [k.nome, f.ultimo ? String(f.ultimo.valor) + (k.unidade === '%' ? '%' : ' ' + (k.unidade || '')) : '—', String(k.meta) + (k.unidade === '%' ? '%' : ''), f.nome]; })) : '') +
      '<h2>Projetos</h2>' + t(['Projeto', 'Situação', 'Progresso', 'Atrasadas'], n.riscos.map(function (x) { return [x.p.nome, x.r.nome, x.r.progresso + '%', String(x.r.atrasadas)]; })) +
      '<h2>Ações por área</h2>' + t(['Área', 'Em aberto', 'Atrasadas', 'No prazo'], n.areas.map(function (a) { return [a.area, String(a.abertas), String(a.atrasadas), a.noPrazo + '%']; })) +
      (n.atrasadas.length ? '<h2>Ações atrasadas</h2>' + t(['Ação', 'Responsável', 'Projeto', 'Dias de atraso'], n.atrasadas.slice(0, 20).map(function (t2) { return [t2.titulo, V.nome(t2.responsavelId), (V.projeto(t2.projetoId) || {}).nome || '—', String(-V.diasAte(t2.prazo))]; })) : '');
  }
  DB.excel = function (n) {
    n = n || DB.numeros(); var XV = X.XV;
    return XV.carregar().then(function (ExcelJS) {
      var wb = new ExcelJS.Workbook(); wb.creator = 'VISION';
      var cards = [];
      if (n.alinhamento != null) cards.push({ valor: n.alinhamento + '%', rotulo: 'ALINHAMENTO ESTRATÉGICO', cor: XV.C.ouro });
      cards.push({ valor: n.kOk, rotulo: 'KPIs NO ALVO', cor: 'FF2F8A5F' }, { valor: n.kWarn, rotulo: 'KPIs EM ATENÇÃO', cor: 'FFC98A12' }, { valor: n.kBad, rotulo: 'KPIs FORA DA META', cor: 'FFC0392B' });
      cards.push({ valor: n.atrasadas.length + '/' + n.abertas.length, rotulo: 'AÇÕES ATRASADAS / ABERTAS', cor: n.atrasadas.length ? 'FFC0392B' : 'FF2F8A5F' }, { valor: n.riscos.filter(function (x) { return x.r.cls === 'bad'; }).length + '/' + n.riscos.length, rotulo: 'PROJETOS EM RISCO', cor: XV.C.marinho });
      if (n.fin) cards.push({ valor: V.FIN.reais(n.fin.r.resultado, true), rotulo: 'RESULTADO ' + n.fin.mes, cor: XV.C.azul }, { valor: pct(n.fin.r.margem), rotulo: 'MARGEM OPERACIONAL', cor: n.fin.r.margem >= n.fin.o.margem ? 'FF2F8A5F' : 'FFC98A12' }, { valor: pct(n.fin.r.glosaPct), rotulo: 'ÍNDICE DE GLOSAS', cor: n.fin.r.glosaPct <= n.fin.o.glosaPct ? 'FF2F8A5F' : 'FFC0392B' });
      XV.capa(wb, { titulo: 'Dashboard', subtitulo: (V.S.org.nome || '') + ' · ' + V.data(V.iso()), textos: [['ESCOPO', V.ehGestor() ? 'Toda a instituição (Diretoria)' : 'Área de ' + V.eu.nome]], cartoes: cards, abas: [['KPIs', 'Farol de cada KPI'], ['Projetos', 'Situação e progresso'], ['Áreas', 'Ações por área'], ['Atrasadas', 'Ações com data vencida']] });
      if (n.s.kpis.length) XV.tabela(wb, 'KPIs', ['KPI', 'Eixo', 'Último valor', 'Período', 'Meta', 'Farol', 'Responsável'], n.s.kpis.map(function (k) { var f = V.ESTR.farol(k); return [k.nome, (V.ESTR.eixoDoKpi(k) || {}).nome || '—', f.ultimo ? +f.ultimo.valor : '', f.ultimo ? f.ultimo.periodo : '', k.meta, f.nome, V.nome(k.responsavelId)]; }), { titulo: 'KPIs', cor: 'FF2F8A5F' });
      XV.tabela(wb, 'Projetos', ['Projeto', 'Situação', 'Progresso', 'Tempo decorrido (%)', 'Ações abertas', 'Atrasadas', 'Chefe'], n.riscos.map(function (x) { return [x.p.nome, x.r.nome === 'No ritmo' ? 'No prazo' : x.r.nome === 'Em risco' ? 'Atrasada' : 'Atenção', x.r.progresso / 100, x.r.esperado == null ? '' : x.r.esperado, x.r.abertas, x.r.atrasadas, V.nome(x.p.chefeId)]; }), { titulo: 'Projetos', cor: 'FF7A4FB3' });
      XV.tabela(wb, 'Áreas', ['Área', 'Em aberto', 'Atrasadas', 'Vencem logo', 'Sem atualização', 'No prazo (%)', 'Concluídas'], n.areas.map(function (a) { return [a.area, a.abertas, a.atrasadas, a.vencendo, a.paradas, a.noPrazo, a.concluidas]; }), { titulo: 'Ações por área', cor: XV.C.azul });
      XV.tabela(wb, 'Atrasadas', ['Ação', 'Responsável', 'Projeto', 'Data limite', 'Dias de atraso', 'Situação'], n.atrasadas.map(function (t) { return [t.titulo, V.nome(t.responsavelId), (V.projeto(t.projetoId) || {}).nome || '—', t.prazo || '', -V.diasAte(t.prazo), 'Atrasada']; }), { titulo: 'Ações atrasadas', cor: 'FFC0392B' });
      return XV.salvar(wb, 'VISION - dashboard ' + V.iso());
    }).then(function () { V.toast('Excel do dashboard baixado.'); }).catch(function (e) { V.toast('Não consegui gerar o Excel: ' + e.message); });
  };
})();

/* VISION — Buscar ações: texto livre + filtros combináveis (urgência, situação, projeto, responsável, período).
   Os filtros ficam no endereço (#/busca?...), então o retorno e o botão voltar trazem a busca de volta. */
(function () {
  'use strict';
  var V = window.V, X = V.X, esc = V.esc, ic = V.ic, T = V.telas, B = V.BUSCA = {};
  var sem = function (s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  var aberta = function (t) { return t.status !== 'concluida' && t.status !== 'cancelada'; };
  var SITS = [
    ['atrasada', 'Atrasadas', 'b-bad', function (t) { return aberta(t) && !V.APROV.emEspera(t) && V.dataValida(t.prazo) && V.diasAte(t.prazo) < 0; }],
    ['vence', 'Perto de vencer', 'b-warn', function (t, f) { var d = V.dataValida(t.prazo) ? V.diasAte(t.prazo) : null; return aberta(t) && !V.APROV.emEspera(t) && d !== null && d >= 0 && d <= f.dias; }],
    ['parada', 'Sem atualização', 'b-late', function (t) { var s = V.diasDesde(V.ultimaAtualizacao(t)); return aberta(t) && s !== null && s >= V.S.config.cobranca.diasSemAtualizacao; }],
    ['noprazo', 'No prazo', 'b-info', function (t, f) { var d = V.dataValida(t.prazo) ? V.diasAte(t.prazo) : null; return aberta(t) && !V.APROV.emEspera(t) && (d === null || d > f.dias); }],
    ['semprazo', 'Sem data limite', '', function (t) { return aberta(t) && !t.prazo; }],
    ['espera', 'Aguardando aprovação', 'b-warn', function (t) { return V.APROV.emEspera(t); }],
    ['concluida', 'Concluídas', 'b-ok', function (t) { return t.status === 'concluida'; }],
    ['cancelada', 'Canceladas', '', function (t) { return t.status === 'cancelada'; }]
  ];
  var PRIOS = [['critica', 'Crítica', 'b-bad'], ['alta', 'Alta', 'b-late'], ['media', 'Média', 'b-warn'], ['baixa', 'Baixa', 'b-ok']];
  var ORDENS = [['prazo', 'Data limite (mais próxima)'], ['urgencia', 'Urgência (crítica primeiro)'], ['atraso', 'Mais atrasadas'], ['atualizacao', 'Atualizada há mais tempo'], ['titulo', 'Nome (A–Z)']];
  var PESO_P = { critica: 0, alta: 1, media: 2, baixa: 3 };

  function lerFiltros(params) {
    var l = function (k) { return String((params && params[k]) || '').split(',').filter(Boolean); };
    return { q: (params && params.q) || '', prio: l('prio'), sit: l('sit'), proj: l('proj'), resp: l('resp'), de: (params && params.de) || '', ate: (params && params.ate) || '', dias: Math.max(1, Math.min(90, +((params && params.dias) || 7))), ord: (params && params.ord) || 'prazo', arq: (params && params.arq) === '1', minhas: (params && params.minhas) === '1' };
  }
  function endereco(f) {
    var p = [];
    if (f.q) p.push('q=' + encodeURIComponent(f.q)); ['prio', 'sit', 'proj', 'resp'].forEach(function (k) { if (f[k].length) p.push(k + '=' + f[k].map(encodeURIComponent).join(',')); });
    if (f.de) p.push('de=' + f.de); if (f.ate) p.push('ate=' + f.ate); if (f.dias !== 7) p.push('dias=' + f.dias); if (f.ord !== 'prazo') p.push('ord=' + f.ord); if (f.arq) p.push('arq=1'); if (f.minhas) p.push('minhas=1');
    return '#/busca' + (p.length ? '?' + p.join('&') : '');
  }
  /* texto: todas as palavras precisam aparecer (título, descrição, 5W2H, atualizações, responsável, projeto) */
  function textoDe(t) {
    var w = t.w5h2 || {};
    return sem([t.titulo, t.descricao, (V.projeto(t.projetoId) || {}).nome, V.nome(t.responsavelId), (t.corresponsaveis || []).map(V.nome).join(' '), w.what, w.why, w.where, w.when, w.who, w.how, w.howMuch, (t.atualizacoes || []).map(function (a) { return a.texto; }).join(' '), (t.anexos || []).map(function (a) { return a.nome; }).join(' ')].join(' '));
  }
  B.filtrar = function (f, base) {
    var palavras = sem(f.q).split(/\s+/).filter(Boolean), sits = SITS.filter(function (s) { return f.sit.indexOf(s[0]) >= 0; });
    return base.filter(function (t) {
      if (f.prio.length && f.prio.indexOf(t.prioridade || 'media') < 0) return false;
      if (f.proj.length && f.proj.indexOf(t.projetoId || '-') < 0) return false;
      if (f.resp.length && f.resp.indexOf(t.responsavelId) < 0 && !(t.corresponsaveis || []).some(function (c) { return f.resp.indexOf(c) >= 0; })) return false;
      if (f.minhas && t.responsavelId !== V.eu.id && (t.corresponsaveis || []).indexOf(V.eu.id) < 0) return false;
      if (f.de && !(t.prazo && t.prazo >= f.de)) return false;
      if (f.ate && !(t.prazo && t.prazo <= f.ate)) return false;
      if (sits.length && !sits.some(function (s) { return s[3](t, f); })) return false;
      if (palavras.length) { var tx = textoDe(t); if (!palavras.every(function (p) { return tx.indexOf(p) >= 0; })) return false; }
      return true;
    });
  };
  function ordenar(l, ord) {
    var pz = function (t) { return V.dataValida(t.prazo) ? t.prazo : '9999'; }, fim = function (t) { return t.status === 'concluida' || t.status === 'cancelada' ? 1 : 0; };
    var por = {
      prazo: function (a, b) { return fim(a) - fim(b) || pz(a).localeCompare(pz(b)); },
      urgencia: function (a, b) { return fim(a) - fim(b) || (PESO_P[a.prioridade] || 2) - (PESO_P[b.prioridade] || 2) || pz(a).localeCompare(pz(b)); },
      atraso: function (a, b) { return fim(a) - fim(b) || pz(a).localeCompare(pz(b)); },
      atualizacao: function (a, b) { return fim(a) - fim(b) || String(V.ultimaAtualizacao(a) || '').localeCompare(String(V.ultimaAtualizacao(b) || '')); },
      titulo: function (a, b) { return String(a.titulo).localeCompare(String(b.titulo), 'pt-BR'); }
    };
    return l.slice().sort(por[ord] || por.prazo);
  }
  function marca(texto, q) {
    var h = esc(texto), ps = sem(q).split(/\s+/).filter(function (p) { return p.length > 1; }); if (!ps.length) return h;
    var s = sem(texto), faixas = [];
    ps.forEach(function (p) { var i = s.indexOf(p); while (i >= 0) { faixas.push([i, i + p.length]); i = s.indexOf(p, i + p.length); } });
    if (!faixas.length || sem(texto).length !== String(texto).length) return h;
    faixas.sort(function (a, b) { return a[0] - b[0]; }); var out = '', ult = 0;
    faixas.forEach(function (f) { if (f[0] < ult) return; out += esc(texto.slice(ult, f[0])) + '<mark>' + esc(texto.slice(f[0], f[1])) + '</mark>'; ult = f[1]; });
    return out + esc(texto.slice(ult));
  }

  T.busca = function (main, params) {
    var f = lerFiltros(params), gestor = V.ehGestor(), limite = 200;
    var base = function () { return V.tarefasVisiveis(f.arq && gestor); };
    var projs = V.projetosVisiveis(gestor && f.arq).slice().sort(function (a, b) { return a.nome.localeCompare(b.nome); });
    var pessoas = V.usuariosVisiveis().slice().sort(function (a, b) { return a.nome.localeCompare(b.nome); });
    main.insertAdjacentHTML('beforeend', '<div class="busca-acoes">' +
      '<div class="card busca-topo"><label class="search-box busca-grande"><span class="sr">Buscar ações</span>' + ic('busca') + '<input class="input" data-q type="search" placeholder="Buscar por palavra: ação, responsável, projeto, 5W2H, atualização…" value="' + esc(f.q) + '" autocomplete="off"></label>' +
      '<div class="busca-linha"><span class="busca-rot">Urgência</span><div class="chips" data-g="prio">' + PRIOS.map(function (p) { return '<button class="chip" data-v="' + p[0] + '"><i class="pt ' + p[2] + '"></i>' + p[1] + ' <b data-n></b></button>'; }).join('') + '</div></div>' +
      '<div class="busca-linha"><span class="busca-rot">Situação</span><div class="chips" data-g="sit">' + SITS.map(function (s) { return '<button class="chip" data-v="' + s[0] + '">' + s[1] + (s[0] === 'vence' ? ' (até <select data-dias aria-label="Dias">' + [3, 7, 15, 30].map(function (n) { return '<option value="' + n + '"' + (n === f.dias ? ' selected' : '') + '>' + n + '</option>'; }).join('') + (([3, 7, 15, 30].indexOf(f.dias) < 0) ? '<option selected value="' + f.dias + '">' + f.dias + '</option>' : '') + '</select> dias)' : '') + ' <b data-n></b></button>'; }).join('') + '</div></div>' +
      '<details class="busca-mais"' + (f.proj.length || f.resp.length || f.de || f.ate || f.minhas || f.arq ? ' open' : '') + '><summary>' + ic('lista', 'ic-sm') + 'Projeto, responsável e período</summary><div class="grid g3" style="margin-top:10px">' +
        '<div class="field"><span>Projetos</span><div class="busca-lista">' + projs.map(function (p) { return '<label><input type="checkbox" data-proj value="' + p.id + '"' + (f.proj.indexOf(p.id) >= 0 ? ' checked' : '') + '><i class="pt" style="background:' + esc(p.cor || '#164C72') + '"></i>' + esc(p.nome) + (V.finalizado(p) ? ' <small class="muted">(finalizado)</small>' : '') + '</label>'; }).join('') + '<label><input type="checkbox" data-proj value="-"' + (f.proj.indexOf('-') >= 0 ? ' checked' : '') + '><i class="pt"></i><i>Sem projeto</i></label></div></div>' +
        '<div class="field"><span>Responsáveis</span><div class="busca-lista">' + pessoas.map(function (u) { return '<label><input type="checkbox" data-resp value="' + u.id + '"' + (f.resp.indexOf(u.id) >= 0 ? ' checked' : '') + '>' + esc(u.nome) + '</label>'; }).join('') + '</div><label class="row" style="gap:6px;margin-top:6px"><input type="checkbox" data-minhas' + (f.minhas ? ' checked' : '') + '> Só as minhas</label></div>' +
        '<div class="field"><span>Data limite entre</span><input class="input" type="date" data-de value="' + esc(f.de) + '"><span style="margin-top:6px">e</span><input class="input" type="date" data-ate value="' + esc(f.ate) + '">' + (gestor ? '<label class="row" style="gap:6px;margin-top:8px"><input type="checkbox" data-arq' + (f.arq ? ' checked' : '') + '> Incluir projetos finalizados</label>' : '') + '</div>' +
      '</div></details>' +
      '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><label class="row" style="gap:6px"><span class="muted" style="font-size:13px">Ordenar por</span><select class="input" data-ord style="width:auto">' + ORDENS.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === f.ord ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label><span class="spacer"></span><button class="btn sm ghost" data-limpar>' + ic('x', 'ic-sm') + 'Limpar filtros</button>' + X.botoesSaida() + '<button class="btn sm" data-xl>' + ic('planilha', 'ic-sm') + 'Excel</button></div></div>' +
      '<div class="busca-resumo" data-resumo aria-live="polite"></div><div data-res></div></div>');
    var q = function (s) { return main.querySelector(s); }, res = q('[data-res]'), atual = [];
    function grava() { var e = endereco(f); if (location.hash !== e) history.replaceState(null, '', e); }
    function contar() {
      /* quantas ações cada botão traria, mantendo os outros filtros */
      var b = base();
      V.$$('[data-g="prio"] [data-v]', main).forEach(function (c) { var g = Object.assign({}, f, { prio: [c.dataset.v] }); c.querySelector('[data-n]').textContent = B.filtrar(g, b).length; });
      V.$$('[data-g="sit"] [data-v]', main).forEach(function (c) { var g = Object.assign({}, f, { sit: [c.dataset.v] }); c.querySelector('[data-n]').textContent = B.filtrar(g, b).length; });
    }
    function desenhar() {
      V.$$('[data-g] [data-v]', main).forEach(function (c) { var on = f[c.parentNode.dataset.g].indexOf(c.dataset.v) >= 0; c.setAttribute('aria-pressed', on); });
      atual = ordenar(B.filtrar(f, base()), f.ord); contar(); grava();
      var ativos = [f.q ? 'texto' : '', f.prio.length ? 'urgência' : '', f.sit.length ? 'situação' : '', f.proj.length ? 'projeto' : '', f.resp.length || f.minhas ? 'responsável' : '', f.de || f.ate ? 'período' : ''].filter(Boolean);
      q('[data-resumo]').innerHTML = '<b>' + atual.length + '</b> ' + (atual.length === 1 ? 'ação encontrada' : 'ações encontradas') + (ativos.length ? ' · filtros: ' + ativos.join(', ') : ' · todas as ações que você pode ver');
      if (!atual.length) { res.innerHTML = '<div class="card empty">' + ic('busca') + 'Nenhuma ação com esses filtros.' + (ativos.length ? ' <button class="btn sm" data-limpar2>Limpar filtros</button>' : '') + '</div>'; var l2 = res.querySelector('[data-limpar2]'); if (l2) l2.onclick = limpar; return; }
      var mostra = atual.slice(0, limite);
      res.innerHTML = '<div class="table-wrap"><table class="tb"><thead><tr><th>Ação</th><th>Responsável</th><th>Data limite</th><th>Urgência</th><th>Situação</th><th>Progresso</th></tr></thead><tbody>' + mostra.map(function (t) {
        var p = V.projeto(t.projetoId), s = V.situacao(t);
        return '<tr data-tarefa="' + t.id + '"><td><div class="t-title">' + marca(t.titulo, f.q) + '</div><div class="t-sub">' + (p ? '<span class="pt" style="background:' + esc(p.cor || '#164C72') + '"></span>Projeto: ' + marca(p.nome, f.q) : 'Sem projeto') + (V.guardada(t) ? ' · <span class="badge">na pasta do projeto</span>' : '') + ' ' + V.W5H2.icone('tarefa', t.id) + (V.arquivada(t) ? ' · <span class="badge b-gold">finalizado</span>' : '') + '</div></td>' +
          '<td><div class="row" style="flex-wrap:nowrap">' + V.avatar(t.responsavelId, 'sm') + '<span>' + marca(V.nome(t.responsavelId), f.q) + '</span></div></td><td class="num">' + (t.prazo ? V.data(t.prazo) : '<span class="muted">—</span>') + '</td><td>' + V.badgePrio(t.prioridade).replace('Prioridade: ', '') + '</td><td>' + (s.id === 'ok' || s.id === 'cancel' ? V.badgeStatus(t.status) : '<span class="badge ' + s.cls + '">' + esc(s.nome) + '</span>') + '</td><td style="min-width:110px">' + V.barra(t.status === 'concluida' ? 100 : (t.progresso || 0), t.status === 'concluida') + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (atual.length > limite ? '<div class="row" style="justify-content:center;margin-top:10px"><button class="btn" data-mais>Mostrar mais ' + Math.min(200, atual.length - limite) + ' de ' + (atual.length - limite) + '</button></div>' : '');
      var m = res.querySelector('[data-mais]'); if (m) m.onclick = function () { limite += 200; desenhar(); };
    }
    function limpar() { f = lerFiltros({}); limite = 200; q('[data-q]').value = ''; V.$$('[data-proj],[data-resp]', main).forEach(function (c) { c.checked = false; }); ['de', 'ate'].forEach(function (k) { q('[data-' + k + ']').value = ''; }); var mi = q('[data-minhas]'); if (mi) mi.checked = false; var ar = q('[data-arq]'); if (ar) ar.checked = false; q('[data-ord]').value = 'prazo'; desenharDepois(); }
    var desenharDepois = function () { limite = 200; desenhar(); };
    q('[data-q]').addEventListener('input', V.debounce(function () { f.q = this.value.trim(); desenharDepois(); }, 160));
    q('[data-q]').addEventListener('keydown', function (e) { if (e.key === 'Escape') { this.value = ''; f.q = ''; desenharDepois(); } });
    V.$$('[data-g] [data-v]', main).forEach(function (c) { c.onclick = function (e) { if (e.target.closest('select')) return; var g = c.parentNode.dataset.g, i = f[g].indexOf(c.dataset.v); if (i >= 0) f[g].splice(i, 1); else f[g].push(c.dataset.v); desenharDepois(); }; });
    var sd = q('[data-dias]'); sd.onclick = function (e) { e.stopPropagation(); }; sd.onchange = function () { f.dias = +sd.value; if (f.sit.indexOf('vence') < 0) f.sit.push('vence'); desenharDepois(); };
    V.$$('[data-proj]', main).forEach(function (c) { c.onchange = function () { f.proj = V.$$('[data-proj]:checked', main).map(function (x) { return x.value; }); desenharDepois(); }; });
    V.$$('[data-resp]', main).forEach(function (c) { c.onchange = function () { f.resp = V.$$('[data-resp]:checked', main).map(function (x) { return x.value; }); desenharDepois(); }; });
    var mi = q('[data-minhas]'); if (mi) mi.onchange = function () { f.minhas = mi.checked; desenharDepois(); };
    var ar = q('[data-arq]'); if (ar) ar.onchange = function () { f.arq = ar.checked; grava(); V.rota(); };
    ['de', 'ate'].forEach(function (k) { q('[data-' + k + ']').onchange = function () { f[k] = V.dataValida(this.value) ? this.value : ''; desenharDepois(); }; });
    q('[data-ord]').onchange = function () { f.ord = this.value; desenharDepois(); };
    q('[data-limpar]').onclick = limpar;
    q('[data-xl]').onclick = function () { X.excel('VISION - busca de ações ' + V.iso(), [{ nome: 'Ações', linhas: X.tarefasParaLinhas(atual) }]); };
    X.saida(q('.busca-topo'), function () { return { titulo: 'Busca de ações', subtitulo: atual.length + ' ação(ões) · ' + q('[data-resumo]').textContent.split('·').slice(1).join('·').trim() + ' · ' + V.data(V.iso()), html: X.tabelaHtml([['Ação', 'Projeto', 'Responsável', 'Data limite', 'Urgência', 'Situação', 'Progresso']].concat(atual.map(function (t) { return [t.titulo, (V.projeto(t.projetoId) || {}).nome || '—', V.nome(t.responsavelId), t.prazo ? V.data(t.prazo) : '—', V.prioNome(t.prioridade), V.situacao(t).nome, (t.status === 'concluida' ? 100 : t.progresso || 0) + '%']; }))) }; });
    desenhar();
    setTimeout(function () { var i = q('[data-q]'); if (i && !('ontouchstart' in window)) i.focus(); }, 60);
  };
  /* atalho de teclado: Ctrl+K abre a busca de qualquer tela */
  document.addEventListener('keydown', function (e) { if (V.eu && (e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); location.hash = '#/busca'; } });
})();

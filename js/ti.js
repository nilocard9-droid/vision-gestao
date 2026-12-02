/* VISION — área da TI (Configurações › TI e manutenção) e "Suporte de TI" para todos (Meu perfil).
   Dados em V.S.config.ti = { checklist: [{ id, nome, freq, ultima: { em, por } }], chamados: [{ id, titulo, descricao, setor, prioridade, status, autorId, em, resposta, atendidoPor, fechadoEm }] }.
   Qualquer pessoa abre chamado; só a TI atende, muda status e mexe na rotina de manutenção (o servidor confere). */
(function () {
  'use strict';
  var V = window.V, X = V.X, esc = V.esc, ic = V.ic, TI = V.TI = {};
  var FREQ = { diaria: ['Diária', 1], semanal: ['Semanal', 7], mensal: ['Mensal', 30], trimestral: ['Trimestral', 90] };
  var PRIO = [['urgente', 'Urgente', 'b-bad'], ['alta', 'Alta', 'b-late'], ['media', 'Média', 'b-warn'], ['baixa', 'Baixa', '']];
  var ST = [['aberto', 'Aberto', 'b-warn'], ['andamento', 'Em atendimento', 'b-info'], ['aguardando', 'Aguardando usuário', ''], ['resolvido', 'Resolvido', 'b-ok']];
  var PADRAO = [
    ['Conferir se o backup automático das 02:00 rodou (pasta e log)', 'diaria'], ['Verificar se o servidor do VISION está no ar e respondendo', 'diaria'],
    ['Atualizações do Windows e antivírus do servidor', 'semanal'], ['Espaço livre em disco do servidor e da pasta de backup', 'semanal'], ['Conferir o registro de envios de e-mail (falhas)', 'semanal'],
    ['Testar a restauração de um backup em outra pasta', 'mensal'], ['Validade do certificado HTTPS', 'mensal'], ['Revisar usuários ativos e desligar quem saiu', 'mensal'], ['Revisar a auditoria de acessos', 'mensal'], ['Conferir chave de IA e consumo junto ao provedor', 'mensal'],
    ['Revisar rede: switch, roteador, Wi-Fi e cabeamento das áreas críticas', 'trimestral'], ['Inventário de computadores, impressoras e nobreaks', 'trimestral']
  ];
  function dados() {
    var c = V.S.config; c.ti = c.ti || {};
    if (!Array.isArray(c.ti.checklist)) c.ti.checklist = PADRAO.map(function (x) { return { id: V.uid(), nome: x[0], freq: x[1], ultima: null }; });
    if (!Array.isArray(c.ti.chamados)) c.ti.chamados = [];
    return c.ti;
  }
  TI.atrasada = function (it) { var d = FREQ[it.freq] ? FREQ[it.freq][1] : 30; return !it.ultima || (Date.now() - new Date(it.ultima.em).getTime()) > d * 864e5; };
  var badge = function (lista, v) { var x = lista.find(function (y) { return y[0] === v; }) || lista[lista.length - 1]; return '<span class="badge ' + x[2] + '">' + x[1] + '</span>'; };
  var versao = function () { var s = document.querySelector('script[src*="app.js"]'); var m = s && /v=([0-9.]+)/.exec(s.src); return m ? m[1] : '—'; };

  /* ---------- Configurações › TI e manutenção (só TI) ---------- */
  TI.tela = function (c) {
    var d = dados(), abertos = d.chamados.filter(function (x) { return x.status !== 'resolvido'; }), atras = d.checklist.filter(TI.atrasada);
    c.innerHTML = '<div class="kpis"><div class="card kpi ' + (V.SRV && V.SRV.ativo ? 'ok' : '') + '"><div class="lbl">' + ic('escudo') + 'Modo</div><div class="val" style="font-size:20px">' + (V.SRV && V.SRV.ativo ? 'Servidor' : V.modoDemo ? 'Demonstração' : 'Local (navegador)') + '</div><div class="sub">versão do app ' + esc(versao()) + '</div></div>' +
        '<div class="card kpi ' + (abertos.length ? 'alerta' : 'ok') + '"><div class="lbl">' + ic('sino') + 'Chamados abertos</div><div class="val num">' + abertos.length + '</div><div class="sub">' + d.chamados.length + ' no total</div></div>' +
        '<div class="card kpi ' + (atras.length ? 'alerta' : 'ok') + '"><div class="lbl">' + ic('relogio') + 'Manutenção em atraso</div><div class="val num">' + atras.length + '</div><div class="sub">de ' + d.checklist.length + ' rotinas</div></div>' +
        '<div class="card kpi"><div class="lbl">' + ic('arquivo') + 'Dados</div><div class="val" style="font-size:20px" data-uso>…</div><div class="sub">' + V.S.usuarios.length + ' pessoas · ' + V.S.projetos.length + ' projetos · ' + V.S.tarefas.length + ' ações</div></div></div>' +
      '<div class="dash" style="margin-top:14px">' +
        '<div class="card s6"><h2>' + ic('fluxo') + 'Rede e conexões</h2><p class="muted" style="margin-top:0">Endereço deste acesso: <b>' + esc(location.origin) + '</b>' + (location.protocol === 'https:' ? ' · <span class="badge b-ok">HTTPS</span>' : ' · <span class="badge b-warn">sem HTTPS</span>') + '</p><div data-testes class="ti-testes"></div><div class="row" style="gap:8px;margin-top:10px"><button class="btn sm primary" data-testar>' + ic('atualizar', 'ic-sm') + 'Testar conexões</button><button class="btn sm" data-diag>' + ic('baixar', 'ic-sm') + 'Baixar diagnóstico</button></div><small class="muted">O diagnóstico não leva nomes, e-mails nem conteúdo: só versões, contagens e resultados dos testes.</small></div>' +
        '<div class="card s6"><h2>' + ic('config') + 'Manutenção do app</h2><div class="ti-acoes">' +
          '<button class="btn" data-recarregar>' + ic('atualizar') + 'Recarregar versão nova</button><button class="btn" data-limpar-cache>' + ic('lixo') + 'Limpar cache</button>' +
          '<a class="btn" href="#/config/backup">' + ic('escudo') + 'Backup e dados</a><a class="btn" href="#/config/auditoria">' + ic('olho') + 'Auditoria de acessos</a><a class="btn" href="#/config/cobranca">' + ic('email') + 'Testar e-mail (SMTP)</a><a class="btn" href="#/config/ia">' + ic('chave') + 'Chave de IA</a></div>' +
          '<p class="muted" style="font-size:12.5px;margin:10px 0 0">Servidor: o instalador cria as tarefas "VISION - Servidor" (sobe com o Windows) e "VISION - Backup" (02:00). Log em <code>&lt;pasta de dados&gt;\\servidor.log</code>.</p></div>' +
        '<div class="card s12"><h2>' + ic('lista') + 'Rotina de manutenção preventiva<span class="spacer"></span><button class="btn sm" data-nova-rotina>' + ic('mais', 'ic-sm') + 'Nova rotina</button></h2><div class="table-wrap"><table class="tb"><thead><tr><th>Rotina</th><th>Frequência</th><th>Última vez</th><th>Situação</th><th></th></tr></thead><tbody>' +
          d.checklist.slice().sort(function (a, b) { return (TI.atrasada(b) ? 1 : 0) - (TI.atrasada(a) ? 1 : 0) || Object.keys(FREQ).indexOf(a.freq) - Object.keys(FREQ).indexOf(b.freq); }).map(function (it) {
            return '<tr><td>' + esc(it.nome) + '</td><td>' + esc((FREQ[it.freq] || ['—'])[0]) + '</td><td><small>' + (it.ultima ? V.dataHora(it.ultima.em) + ' · ' + esc(V.nome(it.ultima.por)) : 'nunca') + '</small></td><td>' + (TI.atrasada(it) ? '<span class="badge b-bad">em atraso</span>' : '<span class="badge b-ok">em dia</span>') + '</td><td class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn sm" data-feito="' + esc(it.id) + '">' + ic('check', 'ic-sm') + 'Feito</button><button class="btn sm ghost" data-del-rotina="' + esc(it.id) + '" aria-label="Excluir">' + ic('lixo', 'ic-sm') + '</button></td></tr>';
          }).join('') + '</tbody></table></div></div>' +
        '<div class="card s12"><h2>' + ic('sino') + 'Chamados de TI<span class="spacer"></span><button class="btn sm primary" data-novo-chamado>' + ic('mais', 'ic-sm') + 'Registrar chamado</button></h2>' + listaChamados(d.chamados, true) + '</div></div>';
    ligar(c);
    try { navigator.storage && navigator.storage.estimate && navigator.storage.estimate().then(function (e) { var u = c.querySelector('[data-uso]'); if (u) u.textContent = (e.usage / 1048576).toFixed(1).replace('.', ',') + ' MB'; }); } catch (e) { /* ok */ }
    testar(c);
  };
  function listaChamados(l, ti) {
    if (!l.length) return '<div class="empty">' + ic('check') + 'Nenhum chamado.</div>';
    return '<div class="table-wrap"><table class="tb"><thead><tr><th>Chamado</th><th>Aberto por</th><th>Quando</th><th>Prioridade</th><th>Situação</th>' + (ti ? '<th></th>' : '') + '</tr></thead><tbody>' +
      l.slice().sort(function (a, b) { return (a.status === 'resolvido' ? 1 : 0) - (b.status === 'resolvido' ? 1 : 0) || PRIO.findIndex(function (p) { return p[0] === a.prioridade; }) - PRIO.findIndex(function (p) { return p[0] === b.prioridade; }) || String(b.em).localeCompare(String(a.em)); }).slice(0, 200).map(function (x) {
        return '<tr><td><b>' + esc(x.titulo) + '</b>' + (x.descricao ? '<div class="t-sub">' + esc(x.descricao).slice(0, 200) + '</div>' : '') + (x.resposta ? '<div class="t-sub" style="color:var(--ok)">TI: ' + esc(x.resposta) + '</div>' : '') + '</td><td><small>' + esc(V.nome(x.autorId)) + (x.setor ? '<br><span class="muted">' + esc(x.setor) + '</span>' : '') + '</small></td><td class="num"><small>' + V.dataHora(x.em) + '</small></td><td>' + badge(PRIO, x.prioridade) + '</td><td>' + badge(ST, x.status) + '</td>' + (ti ? '<td><button class="btn sm" data-atender="' + esc(x.id) + '">' + ic('editar', 'ic-sm') + 'Atender</button></td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function salvar(acao, alvo) { V.salvar(); V.registrar(acao, alvo || ''); }
  function ligar(c) {
    var d = dados(), re = function () { TI.tela(c); };
    V.$$('[data-feito]', c).forEach(function (b) { b.onclick = function () { var it = d.checklist.find(function (x) { return x.id === b.dataset.feito; }); it.ultima = { em: new Date().toISOString(), por: V.eu.id }; salvar('Manutenção feita', it.nome); V.toast('Registrado.'); re(); }; });
    V.$$('[data-del-rotina]', c).forEach(function (b) { b.onclick = function () { V.confirmar('Excluir esta rotina de manutenção?', 'Excluir').then(function (ok) { if (!ok) return; d.checklist = d.checklist.filter(function (x) { return x.id !== b.dataset.delRotina; }); V.S.config.ti.checklist = d.checklist; salvar('Rotina de manutenção excluída'); re(); }); }; });
    c.querySelector('[data-nova-rotina]').onclick = function () {
      V.janela({ titulo: 'Nova rotina de manutenção', corpo: '<label class="field"><span>Rotina *</span><input class="input" data-n placeholder="Ex.: Limpar filtros do nobreak do CPD"></label><label class="field"><span>Frequência</span><select class="input" data-f>' + Object.keys(FREQ).map(function (k) { return '<option value="' + k + '">' + FREQ[k][0] + '</option>'; }).join('') + '</select></label>',
        rodape: '<button class="btn" data-c>Cancelar</button><button class="btn primary" data-s>' + ic('check') + 'Salvar</button>',
        aoAbrir: function (el, fechar) { el.querySelector('[data-c]').onclick = fechar; el.querySelector('[data-s]').onclick = function () { var n = el.querySelector('[data-n]').value.trim(); if (!n) { V.toast('Escreva a rotina.'); return; } d.checklist.push({ id: V.uid(), nome: n.slice(0, 160), freq: el.querySelector('[data-f]').value, ultima: null }); salvar('Rotina de manutenção criada', n); fechar(); re(); }; } });
    };
    c.querySelector('[data-novo-chamado]').onclick = function () { TI.abrirChamado(re); };
    V.$$('[data-atender]', c).forEach(function (b) { b.onclick = function () { atender(d.chamados.find(function (x) { return x.id === b.dataset.atender; }), re); }; });
    c.querySelector('[data-testar]').onclick = function () { testar(c); };
    c.querySelector('[data-diag]').onclick = function () { diagnostico(c); };
    c.querySelector('[data-recarregar]').onclick = function () { V.confirmar('Recarregar o VISION buscando a versão mais nova (sem cache)?', 'Recarregar').then(function (ok) { if (ok) location.reload(); }); };
    c.querySelector('[data-limpar-cache]').onclick = function () { var p = window.caches ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }) : Promise.resolve(); p.then(function () { V.toast('Cache limpo. Recarregando…'); setTimeout(function () { location.reload(); }, 600); }); };
  }
  /* testes de rede: servidor do VISION, internet (bibliotecas), provedor de IA, e-mail */
  var ultimos = [];
  function testar(c) {
    var box = c.querySelector('[data-testes]'); if (!box) return;
    var linha = function (nome, st, det) { return '<div class="ti-teste"><span class="badge ' + (st === 'ok' ? 'b-ok' : st === 'warn' ? 'b-warn' : st === 'bad' ? 'b-bad' : '') + '">' + (st === 'ok' ? 'OK' : st === 'warn' ? 'atenção' : st === 'bad' ? 'falhou' : '…') + '</span><b>' + nome + '</b><small class="muted">' + esc(det || '') + '</small></div>'; };
    var mede = function (url, opts) { var t0 = performance.now(); return fetch(url, Object.assign({ cache: 'no-store' }, opts || {})).then(function (r) { return { ok: r.ok || r.type === 'opaque', ms: Math.round(performance.now() - t0) }; }, function () { return { ok: false, ms: Math.round(performance.now() - t0) }; }); };
    box.innerHTML = linha('Testando…', '', '');
    var IA = V.IA, prov = IA && IA.provedor ? IA.provedor() : 'anthropic', urlIA = { anthropic: 'https://api.anthropic.com/', openai: 'https://api.openai.com/', gemini: 'https://generativelanguage.googleapis.com/' }[prov] || 'https://api.anthropic.com/';
    Promise.all([
      V.SRV && V.SRV.ativo ? mede('/api/ping') : Promise.resolve(null),
      mede('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', { method: 'HEAD', mode: 'no-cors' }),
      mede(urlIA, { method: 'HEAD', mode: 'no-cors' })
    ]).then(function (r) {
      ultimos = [
        ['Servidor do VISION', r[0] ? (r[0].ok ? (r[0].ms > 800 ? 'warn' : 'ok') : 'bad') : 'warn', r[0] ? r[0].ms + ' ms' : 'modo sem servidor (dados só neste navegador)'],
        ['Internet (bibliotecas Excel/PDF)', r[1].ok ? (r[1].ms > 1500 ? 'warn' : 'ok') : 'bad', r[1].ok ? r[1].ms + ' ms' : 'sem acesso: Excel e PDF usam versão simples'],
        ['Provedor de IA (' + prov + ')', r[2].ok ? 'ok' : 'bad', r[2].ok ? r[2].ms + ' ms' + (IA && IA.pronta && IA.pronta() ? ' · chave cadastrada' : ' · sem chave cadastrada') : 'bloqueado pela rede/firewall?'],
        ['E-mail automático', V.AUTO && V.AUTO.configurado() ? 'ok' : 'warn', V.AUTO && V.AUTO.configurado() ? (V.AUTO.usaSmtp() ? 'SMTP da instituição' : 'EmailJS') : 'não configurado'],
        ['Navegador', navigator.onLine ? 'ok' : 'bad', (navigator.onLine ? 'online' : 'offline') + ' · ' + (navigator.userAgent.match(/(Edg|Chrome|Firefox|Safari)\/[\d.]+/) || ['—'])[0]]
      ];
      /* botões de ação ao lado de cada teste: configurar e testar de verdade */
      var acoes = {
        'Servidor do VISION': r[0] ? [] : [['Como instalar o servidor', 'instalar']],
        'E-mail automático': [['Configurar', '#/config/cobranca'], ['Enviar e-mail de teste', 'email']],
        'Navegador': []
      };
      acoes['Provedor de IA (' + prov + ')'] = [['Configurar chave', '#/config/ia'], ['Testar a IA', 'ia']];
      box.innerHTML = ultimos.map(function (x) {
        var bs = (acoes[x[0]] || []).map(function (q) { return q[1].charAt(0) === '#' ? '<a class="btn sm" href="' + q[1] + '">' + ic('config', 'ic-sm') + q[0] + '</a>' : '<button class="btn sm primary" data-acao-ti="' + q[1] + '">' + ic(q[1] === 'instalar' ? 'olho' : 'atualizar', 'ic-sm') + q[0] + '</button>'; }).join('');
        return linha(x[0], x[1], x[2]).replace(/<\/div>$/, bs ? '<span class="ti-teste-acoes">' + bs + '</span></div>' : '</div>');
      }).join('');
      V.$$('[data-acao-ti]', box).forEach(function (bt) { bt.onclick = function () { acaoTeste(bt, c); }; });
    });
  }
  function acaoTeste(bt, c) {
    var q = bt.dataset.acaoTi, fim = function () { bt.disabled = false; };
    if (q === 'instalar') {
      V.janela({ titulo: 'Servidor do VISION', corpo: '<p style="margin-top:0">Sem servidor, os dados ficam só neste navegador. Para todos usarem os mesmos dados:</p><ol style="line-height:1.6"><li><b>Provisório (este computador):</b> abra <code>Abrir VISION na rede.cmd</code>, na pasta do projeto, e libere a porta 8443 no firewall (PowerShell como Administrador).</li><li><b>Oficial (servidor do hospital):</b> instale o Node.js 24 LTS e rode <code>servidor\\instalar.ps1</code> como Administrador, com o certificado .pfx do domínio interno. Ele cria o início automático, o backup das 02:00 e a regra de firewall da rede interna.</li></ol><p class="muted" style="font-size:13px">Depois da instalação, faça a configuração inicial pelo endereço que o instalador mostrar.</p>' });
      return;
    }
    if (q === 'email') {
      if (!(V.AUTO && V.AUTO.configurado())) { V.toast('Configure o envio primeiro.'); location.hash = '#/config/cobranca'; return; }
      if (V.modoDemo) { V.toast('Na demonstração o envio de e-mail fica desligado.'); return; }
      if (!V.eu.email) { V.toast('Cadastre o seu e-mail em Meu perfil para receber o teste.'); return; }
      bt.disabled = true; V.toast('Enviando teste para ' + V.eu.email + '…');
      V.AUTO.enviar({ tipo: 'teste', para: [V.eu.email], assunto: '[VISION] Teste de e-mail (TI)', corpo: 'Olá,\n\nEste é um teste de envio automático feito pela área de TI do VISION em ' + V.dataHora(new Date().toISOString()) + '.\nSe você recebeu, o envio está funcionando.\n\n— VISION' })
        .then(function () { V.toast('E-mail de teste enviado. Confira a caixa de entrada (e o spam).'); }, function (e) { V.toast('Falhou: ' + e.message); })
        .then(function () { fim(); testar(c); });
      return;
    }
    if (q === 'ia') {
      if (!(V.IA && V.IA.pronta())) { V.toast('Cadastre a chave de IA primeiro.'); location.hash = '#/config/ia'; return; }
      bt.disabled = true; V.toast('Testando a IA…'); var t0 = Date.now();
      V.IA.conversar({ sistema: 'Teste de conexão. Responda apenas: OK.', mensagens: [{ papel: 'user', partes: [{ tipo: 'texto', texto: 'Responda apenas OK.' }] }] })
        .then(function (r) { V.toast('IA respondeu em ' + ((Date.now() - t0) / 1000).toFixed(1).replace('.', ',') + ' s: ' + String(r || '').slice(0, 40)); }, function (e) { V.toast('A IA não respondeu: ' + e.message); })
        .then(fim);
    }
  }
  function diagnostico() {
    var j = { app: 'VISION', versao: versao(), em: new Date().toISOString(), modo: V.SRV && V.SRV.ativo ? 'servidor' : V.modoDemo ? 'demonstracao' : 'local', https: location.protocol === 'https:', navegador: navigator.userAgent,
      contagens: { pessoas: V.S.usuarios.length, projetos: V.S.projetos.length, acoes: V.S.tarefas.length, reunioes: V.S.reunioes.length },
      ia: { provedor: V.IA && V.IA.provedor ? V.IA.provedor() : '', chave: V.IA && V.IA.pronta ? V.IA.pronta() : false }, email: V.AUTO && V.AUTO.configurado() ? (V.AUTO.usaSmtp() ? 'smtp' : 'emailjs') : 'nao configurado',
      testes: ultimos.map(function (x) { return { teste: x[0], situacao: x[1], detalhe: x[2] }; }), manutencao_em_atraso: dados().checklist.filter(TI.atrasada).map(function (x) { return x.nome; }) };
    V.baixar('VISION-diagnostico-' + V.iso() + '.json', JSON.stringify(j, null, 2), 'application/json'); V.registrar('Diagnóstico de TI baixado', '');
  }
  function atender(x, re) {
    V.janela({ titulo: 'Chamado: ' + x.titulo, corpo: '<p class="muted" style="margin-top:0">Aberto por <b>' + esc(V.nome(x.autorId)) + '</b> em ' + V.dataHora(x.em) + '</p>' + (x.descricao ? '<p style="white-space:pre-wrap">' + esc(x.descricao) + '</p>' : '') +
      '<div class="grid g2"><label class="field"><span>Situação</span><select class="input" data-st>' + ST.map(function (s) { return '<option value="' + s[0] + '"' + (s[0] === x.status ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></label><label class="field"><span>Prioridade</span><select class="input" data-pr>' + PRIO.map(function (p) { return '<option value="' + p[0] + '"' + (p[0] === x.prioridade ? ' selected' : '') + '>' + p[1] + '</option>'; }).join('') + '</select></label></div>' +
      '<label class="field"><span>Resposta / solução (quem abriu vê)</span><textarea class="input" rows="3" data-resp>' + esc(x.resposta || '') + '</textarea></label>',
      rodape: '<button class="btn" data-c>Cancelar</button><button class="btn primary" data-s>' + ic('check') + 'Salvar</button>',
      aoAbrir: function (el, fechar) { el.querySelector('[data-c]').onclick = fechar; el.querySelector('[data-s]').onclick = function () { x.status = el.querySelector('[data-st]').value; x.prioridade = el.querySelector('[data-pr]').value; x.resposta = el.querySelector('[data-resp]').value.trim().slice(0, 2000); x.atendidoPor = V.eu.id; if (x.status === 'resolvido') x.fechadoEm = new Date().toISOString(); salvar('Chamado de TI atualizado', x.titulo); fechar(); re(); }; } });
  }
  /* qualquer pessoa: abrir chamado */
  TI.abrirChamado = function (depois) {
    V.janela({ titulo: 'Abrir chamado de TI', corpo: '<label class="field"><span>O que aconteceu? *</span><input class="input" data-t maxlength="140" placeholder="Ex.: Impressora da recepção não imprime"></label><label class="field"><span>Detalhes</span><textarea class="input" rows="3" data-d maxlength="2000" placeholder="Onde, desde quando, mensagem de erro…"></textarea></label>' +
      '<div class="grid g2"><label class="field"><span>Setor / local</span><input class="input" data-s2 maxlength="60" value="' + esc(V.eu.setor || '') + '"></label><label class="field"><span>Prioridade</span><select class="input" data-p>' + PRIO.map(function (p) { return '<option value="' + p[0] + '"' + (p[0] === 'media' ? ' selected' : '') + '>' + p[1] + '</option>'; }).join('') + '</select></label></div>' +
      '<p class="muted" style="font-size:12.5px;margin:6px 0 0">Não coloque dados de pacientes no chamado.</p>',
      rodape: '<button class="btn" data-c>Cancelar</button><button class="btn primary" data-ok>' + ic('enviar') + 'Abrir chamado</button>',
      aoAbrir: function (el, fechar) {
        el.querySelector('[data-c]').onclick = fechar;
        el.querySelector('[data-ok]').onclick = function () {
          var t = el.querySelector('[data-t]').value.trim(); if (!t) { V.toast('Descreva o problema.'); return; }
          var desc = el.querySelector('[data-d]').value.trim();
          V.LGPD.conferirTexto(t + ' ' + desc).then(function (ok) {
            if (!ok) return;
            dados().chamados.push({ id: V.uid(), titulo: t.slice(0, 140), descricao: desc.slice(0, 2000), setor: el.querySelector('[data-s2]').value.trim().slice(0, 60), prioridade: el.querySelector('[data-p]').value, status: 'aberto', autorId: V.eu.id, em: new Date().toISOString() });
            salvar('Chamado de TI aberto', t); fechar(); V.toast('Chamado aberto. A TI foi avisada no VISION.'); if (depois) depois();
          });
        };
      } });
  };
  TI.cartaoSuporte = function () {
    var meus = dados().chamados.filter(function (x) { return x.autorId === V.eu.id; });
    return '<div class="card" style="max-width:760px;margin-top:14px"><h2>' + ic('sino') + 'Suporte de TI<span class="spacer"></span><button class="btn sm primary" data-abrir-chamado>' + ic('mais', 'ic-sm') + 'Abrir chamado</button></h2>' + (meus.length ? listaChamados(meus, false) : '<small class="muted">Computador, impressora, rede, acesso ao sistema: abra um chamado e acompanhe aqui.</small>') + '</div>';
  };
  TI.ligarSuporte = function (c, re) { var b = c.querySelector('[data-abrir-chamado]'); if (b) b.onclick = function () { TI.abrirChamado(re); }; };
})();

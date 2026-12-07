/* VISION — casca do app: primeiro acesso, login, menu, rotas e configurações. */
(function () {
  'use strict';
  var V = window.V, esc = V.esc, ic = V.ic, T = V.telas, IA = V.IA, X = V.X;
  var app = document.getElementById('app');
  var SESSAO = 'vision-sessao';

  function logoInst(cls) { return V.S.org.logo ? '<img class="' + (cls || '') + '" src="' + esc(V.S.org.logo) + '" alt="' + esc(V.S.org.nome) + '">' : '<img class="logo-light ' + (cls || '') + '" src="img/logo-uhsf.png" alt="' + esc(V.S.org.nome || 'Instituição') + '"><img class="logo-dark ' + (cls || '') + '" src="img/logo-uhsf-dark.png" alt="">'; }
  function seloVision() { return '<div class="selo selo-hsf"><img class="logo-light" src="img/logo-hsf.png" alt="Hospital São Francisco"><img class="logo-dark" src="img/logo-hsf-dark.png" alt="Hospital São Francisco"><span class="reflexo" style="--logo:url(img/logo-hsf.png)"></span></div><p class="marca-sub"><b>VISION</b> — Gestão Estratégica</p><div class="ornamento" aria-hidden="true"><i></i><b></b><i></i></div>'; }
  function brilho() { setTimeout(function () { var s = V.$('.selo'); if (s) s.classList.add('brilha'); }, 900); }
  function botaoTema() { return '<button class="icon-btn tema" data-tema aria-label="Alternar tema claro/escuro" title="Alternar tema"><span class="lua">' + ic('lua') + '</span><span class="sol">' + ic('sol') + '</span></button>'; }
  function alternarTema() {
    var r = document.documentElement, escuro = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    r.dataset.theme = escuro ? 'light' : 'dark'; try { localStorage.setItem('vision-tema', r.dataset.theme); } catch (e) { /* ok */ }
  }

  /* ================= primeiro acesso ================= */
  function telaPrimeiroAcesso() {
    app.innerHTML = '<div class="login intro"><div class="inst-corner">' + botaoTema() + '</div><div class="login-card" style="width:min(100%,520px)">' + seloVision() +
      '' +
      '<form class="card login-form" data-f><h2 style="margin:0">Configuração inicial</h2><p class="muted" style="margin:0">Cadastre a instituição e o responsável de TI (administrador do sistema). Depois, em Equipe, cadastre os Diretores, coordenadores e colaboradores.</p>' +
      '<label class="field"><span>Instituição / empresa gerida</span><input class="input" name="org" value="Hospital São Francisco" required></label>' +
      '<div class="grid g2"><label class="field"><span>Seu nome</span><input class="input" name="nome" required></label><label class="field"><span>Cargo</span><input class="input" name="cargo" placeholder="Diretor(a) / Gestor(a)"></label></div>' +
      '<div class="grid g2"><label class="field"><span>E-mail</span><input class="input" type="email" name="email"></label><label class="field"><span>Senha (mín. 8, letras e números)</span><input class="input" type="password" name="senha" autocomplete="new-password" required></label></div>' +
      '<button class="btn primary block" type="submit">' + ic('check') + 'Criar e entrar</button>' +
      '<hr class="gold" style="margin:4px 0"><button class="btn gold block" type="button" data-demo>' + ic('raio') + 'Explorar plataforma de demonstração</button>' +
      '</form></div></div>';
    brilho(); V.$('[data-tema]').onclick = alternarTema; ligarDemo();
    var f = V.$('[data-f]');
    f.onsubmit = function (e) {
      e.preventDefault(); var d = new FormData(f); if (!V.senhaForte(d.get('senha'))) { V.toast(V.REGRA_SENHA); return; }
      V.S.org.nome = String(d.get('org')).trim();
      var u = { id: V.uid(), nome: String(d.get('nome')).trim(), cargo: String(d.get('cargo')).trim(), email: String(d.get('email')).trim(), papel: 'admin', setor: 'Diretoria', cor: '#164C72', ativo: true, criadoEm: new Date().toISOString() };
      V.definirSenha(u, String(d.get('senha'))).then(function () {
        if (V.SRV && V.SRV.ativo) return V.SRV.setup(u).then(function () { entrar(V.usuario(u.id) || u); }).catch(function (e) { V.toast(e.message); });
        V.S.usuarios.push(u); V.salvar(); entrar(u);
      });
    };
  }

  /* ================= cadastro na tela de entrada ================= */
  /* perfil de acesso (o que a pessoa solicita) e cargos sugeridos para cada perfil */
  var PERFIS_CAD = [
    ['gestor', 'Diretor', ['Presidente', 'Superintendente', 'Diretor Executivo', 'Diretor Técnico', 'Controladoria']],
    ['coordenador', 'Gerente', ['Gerente', 'Coordenador(a) de Enfermagem', 'Coordenador(a) do Pronto-Socorro', 'Coordenador(a) Administrativo', 'Supervisor(a)']],
    ['colaborador', 'Colaborador', ['Enfermeiro(a)', 'Técnico(a) de Enfermagem', 'Médico(a)', 'Farmacêutico(a)', 'Assistente Administrativo', 'Analista']],
    ['admin', 'TI', ['Analista de TI', 'Técnico(a) de Suporte', 'Coordenador(a) de TI']]
  ];
  V.PERFIS_CAD = PERFIS_CAD;
  function cadastro() {
    var setores = ((V.S.org || {}).setores || []).map(function (x) { return typeof x === 'string' ? x : (x && x.nome) || ''; }).filter(Boolean);
    V.janela({ titulo: 'Cadastro no VISION', semFoco: false,
      corpo: '<form data-cad class="grid" style="gap:12px"><p class="muted" style="margin:0">Preencha seus dados. O VISION gera uma <b>senha provisória</b> (vale 24 horas). No primeiro acesso você cria a sua <b>senha definitiva</b> (mínimo de 8 caracteres) e aceita o termo de ciência.</p>' +
        '<label class="field"><span>Nome completo *</span><input class="input" name="nome" autocomplete="name" required></label>' +
        '<label class="field"><span>E-mail institucional *</span><input class="input" type="email" name="email" autocomplete="email" required></label>' +
        '<div class="grid g2"><label class="field"><span>Perfil de acesso *</span><select class="input" name="perfil" required><option value="">— escolha —</option>' + PERFIS_CAD.map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join('') + '</select></label>' +
        '<label class="field"><span>Cargo *</span><input class="input" name="cargo" list="cad-cargos" placeholder="escolha o perfil primeiro" required><datalist id="cad-cargos"></datalist></label></div>' +
        '<label class="field"><span>Setor</span>' + (setores.length ? '<select class="input" name="setor"><option value="">— escolha —</option>' + setores.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('') + '</select>' : '<input class="input" name="setor">') + '</label>' +
        '<small class="muted">O perfil escolhido é uma <b>solicitação</b>: você entra como <b>Colaborador</b> até a Direção ou a TI confirmar o seu nível de acesso.</small></form>',
      rodape: '<button class="btn" data-n>Cancelar</button><button class="btn primary" data-s>' + ic('check') + 'Gerar senha provisória</button>',
      aoAbrir: function (el, fechar) {
        var f = el.querySelector('[data-cad]'), bt = el.querySelector('[data-s]');
        el.querySelector('[data-n]').onclick = fechar;
        var selP = f.querySelector('[name=perfil]'), inC = f.querySelector('[name=cargo]'), dl = f.querySelector('#cad-cargos');
        selP.onchange = function () { var x = PERFIS_CAD.find(function (y) { return y[0] === selP.value; }); dl.innerHTML = x ? x[2].map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') : ''; inC.placeholder = x ? 'ex.: ' + x[2][0] : 'escolha o perfil primeiro'; };
        var enviar = function () {
          var d = new FormData(f), o = { nome: String(d.get('nome') || '').trim().replace(/\s+/g, ' '), email: String(d.get('email') || '').trim().toLowerCase(), perfil: String(d.get('perfil') || ''), cargo: String(d.get('cargo') || '').trim(), setor: String(d.get('setor') || '').trim() };
          if (o.nome.length < 5 || o.nome.indexOf(' ') < 0) { V.toast('Informe nome e sobrenome.'); return; }
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email)) { V.toast('Informe um e-mail válido.'); return; }
          if (!PERFIS_CAD.some(function (y) { return y[0] === o.perfil; })) { V.toast('Escolha o perfil de acesso.'); return; }
          if (!o.cargo) { V.toast('Informe o cargo.'); return; }
          bt.disabled = true;
          var feito = function (r) { fechar(); V.registrar && V.eu && V.registrar('Autocadastro', o.nome); mostrarProvisoria(r.id, o.nome, r.senha, r.validade); };
          var erro = function (e) { bt.disabled = false; V.toast((e && e.message) || 'Não consegui cadastrar.'); };
          if (V.SRV && V.SRV.ativo) { V.SRV.cadastrar(o).then(feito, erro); return; }
          if (V.S.usuarios.some(function (u) { return String(u.email || '').toLowerCase() === o.email; })) { erro(new Error('Já existe cadastro com este e-mail. Entre pelo seu nome.')); return; }
          var senha = V.gerarProvisoria(), validade = new Date(Date.now() + 24 * 3600e3).toISOString();
          var u = { id: V.uid(), nome: o.nome, email: o.email, cargo: o.cargo, setor: o.setor, papel: 'colaborador', perfilSolicitado: o.perfil, chefeId: '', ativo: true, cor: '#164C72', criadoEm: new Date().toISOString(), senhaProvisoria: true, provisoriaAte: validade, credenciadoEm: null, autoCadastro: true };
          V.definirSenha(u, senha).then(function () { V.S.usuarios.push(u); V.salvar(); feito({ id: u.id, senha: senha, validade: validade }); }, erro);
        };
        bt.onclick = enviar; f.onsubmit = function (e) { e.preventDefault(); enviar(); };
      } });
  }
  function mostrarProvisoria(id, nome, senha, validade) {
    V.janela({ titulo: 'Cadastro feito', semFoco: true,
      corpo: '<p style="margin-top:0">Olá, <b>' + esc(nome.split(' ')[0]) + '</b>. Esta é a sua <b>senha provisória</b>:</p>' +
        '<div class="senha-prov"><code data-sp>' + esc(senha) + '</code><button class="btn sm" data-copiar>' + ic('copiar') + 'Copiar</button></div>' +
        '<p class="muted">Vale até <b>' + esc(V.dataHora ? V.dataHora(validade) : validade) + '</b>. Anote agora: ela não aparece de novo.</p>' +
        '<ol class="passos-cad"><li>Clique em <b>Entrar agora</b>, escolha o seu nome e digite a senha provisória.</li><li>Crie a sua <b>senha definitiva</b> (mínimo de 8 caracteres, com letras e números).</li><li>Leia e aceite o <b>termo de ciência e responsabilidade</b> do VISION.</li></ol>',
      rodape: '<button class="btn primary" data-entrar>' + ic('seta') + 'Entrar agora</button>',
      aoAbrir: function (el, fechar) {
        el.querySelector('[data-copiar]').onclick = function () { V.copiar(senha); };
        el.querySelector('[data-entrar]').onclick = function () { fechar(); try { localStorage.setItem('vision-ultimo', id); } catch (e) { /* ok */ } telaLogin(); };
      } });
  }

  /* ================= login ================= */
  function telaLogin() {
    var janelas = V.$('#modal-root'); if (janelas) janelas.textContent = ''; // nada da pessoa anterior fica na tela
    var us = V.S.usuarios.filter(function (u) { return u.ativo !== false; }), sel = null;
    try { sel = localStorage.getItem('vision-ultimo'); } catch (e) { /* ok */ }
    if (!us.some(function (u) { return u.id === sel; })) sel = null;
    app.innerHTML = '<div class="login intro"><div class="inst-corner"><div class="inst">' + logoInst() + '<span><small>Instituição</small>' + esc(V.S.org.nome) + '</span></div>' + botaoTema() + '</div>' +
      '<div class="login-card">' + seloVision() + '' +
      '<form class="card login-form" data-f>' + '' + '<div class="field"><span>Quem está acessando?</span><label class="search-box" style="max-width:none"><span class="sr">Buscar usuário</span>' + ic('busca') + '<input class="input" data-busca placeholder="Buscar pelo nome"></label></div>' +
      '<div class="user-pick" data-lista></div><label class="field"' + (V.PUBLICO && V.modoDemo ? ' hidden' : '') + '><span>Senha</span><input class="input" type="password" name="senha" autocomplete="current-password"></label>' +
      '<button class="btn primary block" type="submit">' + ic('seta') + 'Entrar</button>' +
      '<button class="btn block" type="button" data-cadastrar>' + ic('usuario') + 'Cadastrar</button>' +
      (V.PUBLICO ? '' : V.modoDemo ? '<button class="btn block" type="button" data-sair-demo>' + ic('sair') + 'Sair da demonstração</button>' : '<hr class="gold" style="margin:4px 0"><button class="btn gold block" type="button" data-demo>' + ic('raio') + 'Explorar plataforma de demonstração</button>') +
      '</form><small class="muted">Site público: os dados ficam só neste navegador e não passam para outros computadores. Não registre dados reais do hospital nem de pacientes.</small></div></div>';
    brilho(); V.$('[data-tema]').onclick = alternarTema; ligarDemo();
    var lista = V.$('[data-lista]'), busca = V.$('[data-busca]');
    function desenhar() {
      var q = busca.value.toLowerCase();
      lista.innerHTML = us.filter(function (u) { return !q || u.nome.toLowerCase().indexOf(q) >= 0; }).map(function (u) { return '<button type="button" data-u="' + u.id + '" aria-pressed="' + (u.id === sel) + '">' + V.avatar(u.id, 'sm') + '<span><b>' + esc(u.nome) + '</b><small>' + esc(V.nomeNivel(u)) + (u.cargo ? ' · ' + esc(u.cargo) : '') + '</small></span></button>'; }).join('');
      V.$$('[data-u]', lista).forEach(function (b) { b.onclick = function () { sel = b.dataset.u; desenhar(); if (!(V.PUBLICO && V.modoDemo)) V.$('[name=senha]').focus(); }; });
    }
    busca.oninput = desenhar; desenhar();
    V.$('[data-cadastrar]').onclick = cadastro;
    V.$('[data-f]').onsubmit = function (e) {
      e.preventDefault(); var u = V.usuario(sel); if (!u) { V.toast('Escolha o usuário.'); return; }
      var digitada = V.$('[name=senha]').value; V.erroLogin = null;
      V.conferirSenha(u, digitada).then(function (ok) {
        if (!ok) { V.toast(V.erroLogin || 'Senha incorreta.'); V.$('[name=senha]').select(); return; }
        var eu = V.usuario(u.id) || u;
        if (eu.senhaProvisoria && V.MEMBROS) { V.eu = eu; V.MEMBROS.credenciamento(eu, digitada, function (x) { entrar(V.usuario(x.id) || x); }, sair); return; }
        entrar(eu);
      });
    };
    if (sel && !(V.PUBLICO && V.modoDemo)) setTimeout(function () { V.$('[name=senha]').focus(); }, 50);
  }
  function entrar(u) {
    V.eu = u; u.ultimoAcesso = new Date().toISOString();
    try { sessionStorage.setItem(SESSAO, u.id); localStorage.setItem('vision-ultimo', u.id); } catch (e) { /* ok */ }
    V.registrar('Entrou no sistema'); montarCasca();
    if (!location.hash || location.hash === '#/' || location.hash === '#') location.hash = V.ehGestor(u) ? '#/estrategia' : '#/painel'; else V.rota(); // Direção (100%) começa no Planejamento Estratégico
    V.LGPD.exigirCiencia(lembretes);
    setTimeout(function () { V.AUTO.verificar(); }, 4000);
  }
  function sair() { try { sessionStorage.removeItem('vision-trilha'); sessionStorage.removeItem(SESSAO); } catch (e) { /* ok */ } V.registrar('Saiu do sistema'); if (V.SRV && V.SRV.ativo) { V.salvar(); setTimeout(V.SRV.sair, 600); } V.eu = null; location.hash = ''; telaLogin(); }
  /* ao entrar: avisa o usuário das próprias pendências */
  function lembretes() {
    var minhas = V.S.tarefas.filter(function (t) { return (t.responsavelId === V.eu.id || (V.vencida(t) && V.podeJustificar(t))) && V.pendente(t); });
    var cobradas = minhas.filter(function (t) { return (t.cobrancas || []).some(function (c) { return !V.eu.ultimoAviso || c.em > V.eu.ultimoAviso; }); });
    V.eu.ultimoAviso = new Date().toISOString(); V.salvar();
    if (!minhas.length) return;
    var dono = V.eu.id;
    setTimeout(function () {
      if (!V.eu || V.eu.id !== dono) return; // saiu ou trocou de usuário nesse meio-tempo
      V.janela({ titulo: 'Suas pendências', semFoco: true,
        corpo: (cobradas.length ? '<div class="notice warn">' + ic('sino') + '<div>Você recebeu <b>' + cobradas.length + ' cobrança(s)</b> desde o último acesso.</div></div>' : '') +
          (V.S.tarefas.filter(function (t) { return V.vencida(t) && V.podeJustificar(t); }).length ? '<div class="notice bad">' + ic('alerta') + '<div><b>' + V.S.tarefas.filter(function (t) { return V.vencida(t) && V.podeJustificar(t); }).length + ' ação(ões) dos seus projetos com data limite vencida</b> exigem que você, como líder, registre justificativa e nova data. Clique em cada uma para regularizar.</div></div>' : '') + '<p style="margin:0">Estas ações precisam da sua atualização:</p><div class="att-list">' +
          minhas.slice(0, 8).map(function (t) { return '<div class="att" data-tarefa="' + t.id + '"><div class="tt"><b>' + esc(t.titulo) + '</b><small>' + V.tagProjeto(t) + ' · prazo ' + V.data(t.prazo) + '</small></div>' + V.badgeSit(t) + '</div>'; }).join('') + '</div>',
        rodape: '<a class="btn primary" href="#/tarefas?f=atrasada" data-ir>' + ic('tarefas') + 'Ver ações atrasadas</a>', aoAbrir: function (el, f) { el.querySelector('[data-ir]').onclick = f; V.$$('[data-tarefa]', el).forEach(function (a) { a.addEventListener('click', f); }); } });
    }, 600);
  }

  /* ================= casca ================= */
  var MENU = [
    { id: 'estrategia', nome: 'Planejamento Estratégico', ic: 'alvo' }, { id: 'dashboard', nome: 'Dashboard', ic: 'olho' }, { id: 'financeiro', nome: 'Financeiro', ic: 'grafico', dir: true }, { id: 'painel', nome: 'Painel', ic: 'painel' }, { id: 'projetos', nome: 'Projetos', ic: 'projetos' }, { id: 'tarefas', nome: 'Ações', ic: 'tarefas' }, /* lista geral: visão do andamento */
    { id: 'reunioes', nome: 'Reuniões e ATAs', ic: 'reuniao' }, { id: 'cobrancas', nome: 'Cobranças', ic: 'sino', badge: true }, { id: 'equipe', nome: 'Equipe', ic: 'equipe' },
    { id: 'aprovacoes', nome: 'Validação', ic: 'escudo', aprov: true },
    { id: 'estruturar', nome: 'Estruturar com IA', ic: 'raio', dir: true },
    { id: 'ia', nome: 'VISION IA', ic: 'ia', cls: 'nav-ia' }
  ];
  function navHtml() {
    var n = V.tarefasVisiveis().filter(function (t) { return V.pendente(t) && (V.eu.papel !== 'colaborador' || t.responsavelId === V.eu.id); }).length;
    return '<a class="rail-brand" href="#/painel" aria-label="VISION — Gestão Estratégica — página inicial" title="Página inicial"><img class="logo-light" src="img/logo-hsf.png" alt="Hospital São Francisco"><img class="logo-dark" src="img/logo-hsf-dark.png" alt=""></a><p class="rail-title"><b>VISION</b> — Gestão Estratégica</p>' +
      '<nav class="rail-nav" aria-label="Menu principal"><h2>Gestão</h2>' + MENU.filter(function (m) { return (!m.aprov || V.eu.papel !== 'colaborador') && (!m.dir || (m.id === 'financeiro' ? V.veTudo() : V.ehGestor())); }).map(function (m) { var na = m.aprov ? V.APROV.contagem() : 0; return (m.id === 'ia' ? '<h2>Inteligência</h2>' : '') + '<a href="#/' + m.id + '" data-nav="' + m.id + '" class="' + (m.cls || '') + '">' + ic(m.ic) + '<span>' + m.nome + '</span>' + (m.badge && n ? '<span class="badge b-count">' + n + '</span>' : '') + (na ? '<span class="badge b-count" style="background:var(--warn)">' + na + '</span>' : '') + '</a>'; }).join('') +
      '<h2>Sistema</h2><a href="#/config" data-nav="config">' + ic('config') + '<span>Configurações</span></a></nav>' +
      '<div class="rail-user">' + V.avatar(V.eu.id) + '<div class="who"><b>' + esc(V.eu.nome) + '</b><small>' + esc(V.nomeNivel(V.eu)) + '</small></div><button class="icon-btn" data-sair aria-label="Sair" title="Sair">' + ic('sair') + '</button></div>';
  }
  function montarCasca() {
    app.innerHTML = (V.modoDemo && !V.PUBLICO ? '<div class="faixa-demo">' + ic('raio', 'ic-sm') + '<b>Modo demonstração</b><span>dados fictícios, separados da base real</span><button class="btn sm" data-sair-demo2>Sair da demonstração</button></div>' : '') + '<div class="shell"><aside class="rail" data-rail>' + navHtml() + '</aside><main class="main" id="main" tabindex="-1"></main></div>' +
      '<nav class="tabbar" aria-label="Atalhos"><a href="#/painel" data-nav="painel">' + ic('painel') + 'Painel</a><a href="#/projetos" data-nav="projetos">' + ic('projetos') + 'Projetos</a><a href="#/tarefas" data-nav="tarefas">' + ic('tarefas') + 'Ações</a><a href="#/ia" data-nav="ia">' + ic('ia') + 'IA</a><button data-menu>' + ic('menu') + 'Menu</button></nav>' +
      '<div class="drawer-nav" data-drawer><div class="scrim"></div><aside class="rail">' + navHtml() + '</aside></div>';
    V.$$('[data-sair]').forEach(function (b) { b.onclick = sair; });
    var sd2 = V.$('[data-sair-demo2]'); if (sd2) sd2.onclick = sairDemo;
    var dr = V.$('[data-drawer]');
    V.$('[data-menu]').onclick = function () { dr.classList.add('open'); };
    dr.querySelector('.scrim').onclick = function () { dr.classList.remove('open'); };
    dr.addEventListener('click', function (e) { if (e.target.closest('a')) dr.classList.remove('open'); });
  }
  function atualizarNav() { V.$$('[data-rail], [data-drawer] .rail').forEach(function (r) { r.innerHTML = navHtml(); }); V.$$('[data-sair]').forEach(function (b) { b.onclick = sair; }); }

  var TITULOS = { estruturar: ['Estruturar com IA', 'Coloque seus arquivos: o VISION monta a estrutura e aponta o que falta completar'], dashboard: ['Dashboard', 'A saúde da instituição em uma tela'], financeiro: ['Painel Financeiro', 'Receita, custos, resultado, orçado × realizado, DRE e planilhas — restrito à Diretoria'], estrategia: ['Planejamento Estratégico', 'Balanced Scorecard, KPIs por setor e desdobramento até as ações'], busca: ['Buscar ações', 'Filtre por urgência, situação, projeto, responsável e período'], aprovacoes: ['Validação de projetos', 'Projetos e ações aguardando a validação da direção'], painel: ['Painel', 'Indicadores e situação das ações'], tarefas: ['Ações', 'Acompanhamento, 5W2H e atualizações das ações'], projetos: ['Projetos', 'Chefes, coordenadores e andamento'],
    reunioes: ['Reuniões e ATAs', 'Gravação, transcrição e ATA automática'], cobrancas: ['Cobranças', 'Prazos vencidos e ações sem atualização'], equipe: ['Equipe', 'Organograma e perfis de acesso'],
    ia: ['VISION IA', 'Análises, gráficos, planilhas, PDFs e fluxogramas'], config: ['Configurações', 'Instituição, IA, regras e backup'] };

  /* ----- retorno: quem entra numa ferramenta da IA tem um ícone para voltar exatamente ao ponto em que estava ----- */
  var TRILHA = 'vision-trilha', voltando = null, fichaMarcada = null, marcaY = null;
  /* o navegador zera a rolagem ao trocar de tela: guarda a posição no momento do clique/tecla */
  ['click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { marcaY = { h: location.hash, y: window.scrollY }; }, true); });
  function lerTrilha() { try { var t = JSON.parse(sessionStorage.getItem(TRILHA) || '[]'); return Array.isArray(t) ? t.filter(function (x) { return x && x.u === V.eu.id && /^#\//.test(x.h); }) : []; } catch (e) { return []; } }
  function gravarTrilha(t) { try { sessionStorage.setItem(TRILHA, JSON.stringify(t.slice(-30))); } catch (e) { /* ok */ } }
  function ehIA(h) { return /^#\/(ia|config\/(ia|integracoes)|config)(\?|$)/.test(h || ''); }
  function nomeTela(h) {
    var c = h.replace(/^#\/?/, '').split('?')[0].split('/'), x;
    if (c[0] === 'projetos' && c[1] && (x = V.projeto(c[1]))) return x.nome;
    if (c[0] === 'reunioes' && c[1] && (x = V.S.reunioes.find(function (r) { return r.id === c[1]; }))) return x.titulo;
    if (c[0] === 'config') return 'Configurações';
    return (TITULOS[c[0]] || TITULOS.painel)[0];
  }
  /* guarda a ficha aberta (ação e aba) para reabri-la no retorno */
  V.marcarRetorno = function (ficha) { fichaMarcada = ficha || null; };
  function registrarPasso(velho, novo, y) {
    var ficha = fichaMarcada; fichaMarcada = null;
    if (!V.eu || !/^#\/[a-z]/.test(velho || '') || velho === novo) return;
    var t = lerTrilha(), ult = t[t.length - 1];
    if (ult && ult.h === novo && !ehIA(novo)) { t.pop(); gravarTrilha(t); return; } // saiu da IA e voltou por conta própria
    if (marcaY && marcaY.h === velho) y = marcaY.y;
    t.push({ u: V.eu.id, h: velho, y: Math.round(y || 0), f: ficha }); gravarTrilha(t);
  }
  function destinoRetorno() {
    var t = lerTrilha(), ult = t[t.length - 1];
    return ult && (ehIA(location.hash) || ehIA(ult.h)) ? ult : null;
  }
  function voltarDaIA() {
    var t = lerTrilha(), d = t.pop(); if (!d) return;
    gravarTrilha(t); voltando = d; if (location.hash === d.h) chegar(); else location.hash = d.h;
  }
  function chegar() {
    var d = voltando; voltando = null; if (!d) return;
    requestAnimationFrame(function () { requestAnimationFrame(function () { window.scrollTo(0, d.y || 0); if (d.f && V.tarefa(d.f.id) && V.tarefasVisiveis(true).indexOf(V.tarefa(d.f.id)) >= 0) T.abrirTarefa(d.f.id, d.f.aba); }); });
  }
  V.pilhaTelas = [];
  V.rota = function () {
    if (!V.eu) return;
    var h = location.hash.replace(/^#\/?/, ''), partes = h.split('?'), cam = partes[0].split('/'), params = {};
    (partes[1] || '').split('&').forEach(function (kv) { if (kv) { var p = kv.split('='); params[p[0]] = decodeURIComponent(p[1] || ''); } });
    var tela = cam[0] || 'painel', id = cam[1];
    if (!TITULOS[tela]) tela = 'painel';
    var main = V.$('#main'); if (!main) { montarCasca(); main = V.$('#main'); }
    atualizarNav();
    var navAtual = tela === 'busca' ? 'tarefas' : tela;
    V.$$('[data-nav]').forEach(function (a) { if (a.dataset.nav === navAtual) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    V.contextoProjeto = tela === 'projetos' && id ? id : null;
    var tit = TITULOS[tela], titulo = tit[0], sub = tit[1];
    if (tela === 'projetos' && id) { var p = V.projeto(id); if (p) { titulo = p.nome; sub = 'Projeto · chefe ' + V.nome(p.chefeId); } }
    if (tela === 'reunioes' && id) { var r = V.S.reunioes.find(function (x) { return x.id === id; }); if (r) { titulo = r.titulo; sub = 'Sala da reunião'; } }
    var ret = destinoRetorno(), retNome = ret ? nomeTela(ret.h) + (ret.f && V.tarefa(ret.f.id) ? ' › ' + V.tarefa(ret.f.id).titulo : '') : '';
    var antes = !ret && V.pilhaTelas.length ? V.pilhaTelas[V.pilhaTelas.length - 1] : '', antesNome = antes ? nomeTela(antes) : '';
    main.innerHTML = '<header class="topbar">' + (ret ? '<button class="seta-volta voltar-ia" data-voltar-ia title="Voltar para ' + esc(retNome) + '" aria-label="Voltar para ' + esc(retNome) + '">' + ic('retorno') + '</button>' : antes ? '<button class="seta-volta" data-voltar-tela title="Voltar para ' + esc(antesNome) + '" aria-label="Voltar para ' + esc(antesNome) + '">' + ic('retorno') + '</button>' : '') + '<a class="mono" href="#/painel" aria-label="VISION — página inicial" title="Página inicial"><img class="logo-light" src="img/emblema-vision.png" alt=""><img class="logo-dark" src="img/emblema-vision-dark.png" alt=""></a><h1>' + esc(titulo) + '<small>' + esc(sub) + '</small></h1>' +
      '<div class="inst" title="Instituição gerida">' + logoInst() + '<span><small>Instituição</small>' + esc(V.S.org.nome) + '</span></div>' + '<button class="btn acao-ia-btn" data-acao-ia title="Abrir o VISION IA">' + ic('raio') + '<span>VISION IA</span></button>' +
      '<a class="icon-btn busca-topo-btn" href="#/busca" title="Buscar ações (Ctrl+K)" aria-label="Buscar ações">' + ic('busca') + '</a><a class="chip-ia-btn" href="#/ia" data-chip-link>' + IA.chip() + '</a>' + botaoTema() + '</header>';
    if (ret) main.querySelector('[data-voltar-ia]').onclick = voltarDaIA;
    if (antes) main.querySelector('[data-voltar-tela]').onclick = function () { history.back(); };
    main.querySelector('[data-tema]').onclick = alternarTema;
    main.querySelector('[data-acao-ia]').onclick = function () { acaoIA(tela, id); };
    if (V.ESTR && V.ESTR.avisoSimulacao) main.insertAdjacentHTML('beforeend', V.ESTR.avisoSimulacao());
    main.querySelector('[data-chip-link]').onclick = function (e) { if (IA.estado() !== 'on') { e.preventDefault(); location.hash = '#/config/ia'; } };
    document.title = titulo + ' — VISION';
    try {
      if (tela === 'projetos' && id) T.projeto(main, params, id);
      else if (tela === 'reunioes' && id) T.reuniao(main, params, id);
      else if (tela === 'config') telaConfig(main, id);
      else T[tela](main, params);
    } catch (e) { console.error(e); main.insertAdjacentHTML('beforeend', '<div class="notice bad">' + ic('alerta') + '<div>Erro ao abrir a tela: ' + esc(e.message) + '</div></div>'); }
    if (params.t) T.abrirTarefa(params.t);
  };
  window.addEventListener('hashchange', function (e) {
    var velho = (e.oldURL || '').indexOf('#') >= 0 ? e.oldURL.slice(e.oldURL.indexOf('#')) : '';
    /* pilha de telas para a seta de voltar */
    if (V.pilhaTelas.length && V.pilhaTelas[V.pilhaTelas.length - 1] === location.hash) V.pilhaTelas.pop();
    else if (velho && velho !== '#/' && velho !== location.hash) { V.pilhaTelas.push(velho); if (V.pilhaTelas.length > 60) V.pilhaTelas.shift(); }
    if (voltando && location.hash === voltando.h) { V.rota(); window.scrollTo(0, 0); chegar(); return; }
    voltando = null; registrarPasso(velho, location.hash, window.scrollY); V.rota(); window.scrollTo(0, 0);
  });
  /* clique em qualquer elemento com data-tarefa abre o detalhe */
  document.addEventListener('click', function (e) {
    if (!V.eu || e.target.closest('[data-nao-abre]')) return;
    var el = e.target.closest('[data-tarefa]'); if (!el || e.target.closest('input,select,a:not([data-tarefa])')) return;
    var aberto = V.$('#modal-root .sheet'); if (aberto && aberto.contains(el)) return;
    if (el.closest('.modal')) { /* fecha o modal antes de abrir o detalhe */ }
    T.abrirTarefa(el.dataset.tarefa);
  });
  /* logo VISION (lateral e topo) sempre leva à página inicial, mesmo já estando nela */
  document.addEventListener('click', function (e) {
    var l = e.target.closest('.rail-brand, .topbar .mono'); if (!l || !V.eu) return;
    e.preventDefault(); V.$$('#modal-root .sheet-root').forEach(function (r) { r.parentNode.removeChild(r); });
    var dr = V.$('[data-drawer]'); if (dr) dr.classList.remove('open');
    var casa = V.ehGestor() ? '#/estrategia' : '#/painel'; if (location.hash === casa) V.rota(); else location.hash = casa; window.scrollTo(0, 0);
  });
  document.addEventListener('keydown', function (e) { if (e.key === '/' && V.eu && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { var s = V.$('.search-box input'); if (s) { e.preventDefault(); s.focus(); } } });

  /* ================= configurações ================= */
  /* central de e-mails automáticos (Configurações › E-mails e cobranças) */
  function centralEmails() {
    var A = V.AUTO, reg = ((V.S.config.envio || {}).registro || []), desde = Date.now() - 30 * 864e5, ger = V.podeAdministrar();
    var conta = function (t) { return reg.filter(function (r) { return r.tipo === t && r.ok && new Date(r.em).getTime() >= desde; }).length; };
    var status = !A.configurado() ? '<span class="badge b-bad">envio não configurado</span>' : V.modoDemo ? '<span class="badge b-warn">desligado neste ambiente</span>' : '<span class="badge b-ok">ativo · ' + (A.usaSmtp() ? 'SMTP da instituição' : 'EmailJS') + '</span>';
    return '<div class="card s12" data-central><h2>' + ic('email') + 'Central de e-mails automáticos <span class="spacer"></span>' + status + '</h2><p class="muted" style="margin-top:0">O que o VISION envia sozinho, quando e para quem. Desligue o que não quiser; o registro mostra cada envio.</p>' +
      '<div class="table-wrap"><table class="tb"><thead><tr><th>E-mail</th><th>Quando sai</th><th>Para quem</th><th>30 dias</th><th>Ligado</th></tr></thead><tbody>' + A.TIPOS.map(function (t) {
        return '<tr><td><b>' + esc(t.nome) + '</b>' + (t.auto ? '' : ' <span class="badge">sob comando</span>') + '</td><td><small>' + esc(t.quando) + '</small></td><td><small>' + esc(t.para) + '</small></td><td class="num">' + conta(t.id) + '</td><td>' + (t.id === 'manual' ? '<small class="muted">sempre</small>' : '<label class="switch"><input type="checkbox" data-auto="' + t.id + '"' + (A.ligado(t.id) ? ' checked' : '') + (ger ? '' : ' disabled') + '><span></span></label>') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<h3 style="margin:14px 0 6px;font-size:15px">' + ic('relogio', 'ic-sm') + ' Registro de envios <small class="muted">(últimos ' + Math.min(30, reg.length) + ' de ' + reg.length + ')</small></h3>' +
      (reg.length ? '<div class="table-wrap" style="max-height:280px;overflow:auto"><table class="tb"><thead><tr><th>Quando</th><th>Tipo</th><th>Assunto</th><th>Para</th><th>Resultado</th></tr></thead><tbody>' + reg.slice(0, 30).map(function (r) { var t = A.TIPOS.find(function (x) { return x.id === r.tipo; }); return '<tr><td class="num"><small>' + V.dataHora(r.em) + '</small></td><td><small>' + esc(t ? t.nome : r.tipo) + '</small></td><td><small>' + esc(r.assunto) + '</small></td><td><small>' + esc(r.destino) + (r.para > 3 ? ' +' + (r.para - 3) : '') + '</small></td><td>' + (r.ok ? '<span class="badge b-ok">enviado</span>' : '<span class="badge b-bad" title="' + esc(r.erro) + '">falhou</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">' + ic('email') + 'Nenhum envio registrado ainda.</div>') + '</div>';
  }
  function ligarCentral(c) {
    V.$$('[data-auto]', c).forEach(function (cb) { cb.onchange = function () { var e = V.S.config.envio = V.S.config.envio || {}; e.auto = Object.assign({}, e.auto, {}); e.auto[cb.dataset.auto] = cb.checked; V.salvar(); V.registrar('E-mail automático ' + (cb.checked ? 'ligado' : 'desligado'), cb.dataset.auto); V.toast(cb.checked ? 'Ligado.' : 'Desligado: esse e-mail não sai mais sozinho.'); }; });
  }
  function telaConfig(main, aba) {
    var adm = V.ehAdmin(), ia = V.S.config.ia, prov = IA.PROVEDORES;
    aba = aba || 'ia';
    var abas = [['ia', 'Inteligência Artificial'], ['perfil', 'Meu perfil'], ['cobranca', 'E-mails e cobranças']].concat(adm ? [['ti', 'TI e manutenção'], ['org', 'Instituição'], ['integracoes', 'Integrações'], ['lgpd', 'Privacidade (LGPD)'], ['backup', 'Backup e dados'], ['auditoria', 'Auditoria']] : []);
    main.insertAdjacentHTML('beforeend', '<div class="tabs" role="tablist" style="margin-bottom:16px">' + abas.map(function (a) { return '<button role="tab" aria-selected="' + (a[0] === aba) + '" data-aba="' + a[0] + '">' + a[1] + '</button>'; }).join('') + '</div><div data-c></div>');
    V.$$('[data-aba]', main).forEach(function (b) { b.onclick = function () { location.hash = '#/config/' + b.dataset.aba; }; });
    var c = main.querySelector('[data-c]');
    if (aba === 'ia') {
      var chaveOrg = IA.mascara(ia.chaves[ia.provedor]), chaveEu = IA.mascara((V.eu.chaves || {})[V.eu.provedor]);
      var gestorIA = V.podeAdministrar(), nomeProv = function (k) { return k ? prov[k].nome : ''; };
      c.innerHTML = '<div class="dash"><div class="card s7"><h2>' + ic('chave') + 'Chave de IA</h2>' +
        '<p class="muted" style="margin-top:0">Cole <b>uma única chave</b>. O VISION reconhece sozinho de qual IA ela é (Claude, ChatGPT ou Gemini) e usa essa IA em todo o app: análises, ações, projetos, relatórios, ATAs e transcrição.</p>' +
        '<div class="grid">' +
        (gestorIA ? '<label class="field"><span>Chave de API — usada por todos os usuários</span><input class="input" type="password" autocomplete="off" data-chave-org value="' + esc(chaveOrg) + '" placeholder="sk-ant-…  ·  sk-…  ·  AIza… / AQ.…"></label><div data-det-org></div>' + (chaveEu ? '<div class="notice warn">' + ic('usuario') + '<div>Há uma chave cadastrada como <b>pessoal</b>: só você usa. <button class="btn sm gold" data-compartilhar>' + ic('check', 'ic-sm') + 'Liberar para todos os usuários</button></div></div>' : '') : '<div class="notice">' + ic(ia.chaves[ia.provedor] ? 'check' : 'alerta') + '<div>' + (ia.chaves[ia.provedor] ? 'A IA já está liberada para você, com a chave da instituição (<b>' + esc(prov[ia.provedor].nome) + '</b>). Não precisa configurar nada.' : 'A instituição ainda não cadastrou a chave de IA. Peça a um diretor.') + '</div></div>') +
        '<details' + (chaveEu ? ' open' : '') + '><summary style="cursor:pointer;font-weight:600">Usar uma chave só minha (opcional)</summary><label class="field" style="margin-top:8px"><span>Minha chave pessoal — vale só para você, no lugar da chave de todos</span><input class="input" type="password" autocomplete="off" data-chave-eu value="' + esc(chaveEu) + '" placeholder="deixe em branco para usar a chave de todos"></label><div data-det-eu></div></details>' +
        '<p class="muted" style="margin:0;font-size:13px">Onde obter: <a href="' + prov.anthropic.site + '" target="_blank" rel="noopener">Claude</a> · <a href="' + prov.openai.site + '" target="_blank" rel="noopener">ChatGPT (OpenAI)</a> · <a href="' + prov.gemini.site + '" target="_blank" rel="noopener">Gemini (Google)</a></p>' +
        '<details' + (gestorIA ? '' : ' hidden') + '><summary style="cursor:pointer;font-weight:600">Opções avançadas</summary><div class="grid" style="margin-top:10px">' +
        '<label class="field"><span>Modelo (preenchido automaticamente)</span><input class="input" data-modelo list="ml-todos" placeholder="padrão da IA detectada"><datalist id="ml-todos">' + Object.keys(prov).map(function (k) { return prov[k].modelos.map(function (m) { return '<option value="' + m + '">'; }).join(''); }).join('') + '</datalist></label>' +
        '<div class="grid g2" data-so-claude><label class="field"><span>Profundidade de raciocínio</span><select class="input" data-esforco>' + V.opcoes([{ id: 'low', nome: 'Rápida (low)' }, { id: 'medium', nome: 'Equilibrada (medium)' }, { id: 'high', nome: 'Profunda (high)' }, { id: 'xhigh', nome: 'Máxima qualidade (xhigh)' }], IA.esforco()) + '</select></label>' +
        '<label class="field"><span>Conferir respostas com os dados</span><select class="input" data-conf><option value="1"' + (ia.conferir !== false ? ' selected' : '') + '>Sempre (recomendado)</option><option value="0"' + (ia.conferir === false ? ' selected' : '') + '>Não conferir</option></select></label><label class="field"><span>Modelo reserva automático</span><select class="input" data-fb><option value="1"' + (ia.fallback !== false ? ' selected' : '') + '>Ativado</option><option value="0"' + (ia.fallback === false ? ' selected' : '') + '>Desativado</option></select></label></div>' +
        '<div class="grid g2"><label class="field"><span>Transcrição das reuniões</span><select class="input" data-tprov>' + V.opcoes([{ id: 'auto', nome: 'Automática pela mesma IA (recomendado)' }, { id: 'local', nome: 'No próprio computador (nada sai do hospital)' }, { id: 'navegador', nome: 'Ao vivo pelo navegador (o áudio vai ao Google/Microsoft)' }], ['local', 'navegador'].indexOf(V.S.config.transcricao.provedor) >= 0 ? V.S.config.transcricao.provedor : 'auto') + '</select></label>' +
        '<label class="field"><span>Modelo de transcrição (ChatGPT)</span><input class="input" data-tmod list="tmods" value="' + esc(V.S.config.transcricao.modeloOpenai || 'gpt-4o-transcribe') + '"><datalist id="tmods"><option value="gpt-4o-transcribe"><option value="gpt-4o-mini-transcribe"><option value="whisper-1"></datalist></label></div>' +
        '<div class="grid g2"><label class="field"><span>Transcritor no computador</span><select class="input" data-tlocal>' + V.opcoes([{ id: 'small', nome: 'Mais fiel (baixa ~250 MB na 1ª vez)' }, { id: 'base', nome: 'Mais rápido (~80 MB, erra mais)' }], V.S.config.transcricao.modeloLocal === 'base' ? 'base' : 'small') + '</select></label>' +
        '<label class="field"><span>Ajustar o português da transcrição</span><select class="input" data-trev><option value="1"' + (V.S.config.transcricao.revisar !== false ? ' selected' : '') + '>Sim: pontuação, acentos e parágrafos (recomendado)</option><option value="0"' + (V.S.config.transcricao.revisar === false ? ' selected' : '') + '>Não: manter como gravado</option></select></label></div></div></details>' +
        '<div class="row end"><span class="muted" data-teste></span><button class="btn" data-testar>' + ic('raio') + 'Testar conexão</button><button class="btn primary" data-salvar>' + ic('check') + 'Salvar</button></div></div></div>' +
        '<div class="s5" style="display:grid;gap:14px;align-content:start"><div class="card"><h2>' + ic('ia') + 'IA em uso</h2><div data-resumo></div></div>' +
        '<div class="notice warn">' + ic('escudo') + '<div><b>Segurança da chave.</b> ' + (V.SRV && V.SRV.ativo ? 'Ela fica guardada só no servidor.' : 'Ela fica salva neste navegador.') + ' Tirar ou trocar a chave pede senha. Use uma chave com limite de gastos.</div></div></div></div>';
      var inOrg = c.querySelector('[data-chave-org]'), inEu = c.querySelector('[data-chave-eu]'), inMod = c.querySelector('[data-modelo]');
      var MASC = function (v, pessoal) { return /^••••/.test(v) ? (pessoal ? (V.eu.provedor || null) : ia.provedor) : null; };
      function det(input, alvo) {
        var el = c.querySelector(alvo); if (!el || !input) return null; var v = input.value.trim(), k = IA.detectar(v) || MASC(v, input === inEu);
        el.innerHTML = !v ? '' : k ? '<span class="badge b-ok">' + ic('check', 'ic-sm') + 'Chave reconhecida: ' + esc(nomeProv(k)) + '</span>' : '<span class="badge b-bad">' + ic('alerta', 'ic-sm') + 'Chave não reconhecida — confira se copiou inteira</span>';
        return k;
      }
      function provEfetivo() { var ke = inEu && inEu.value.trim() ? (IA.detectar(inEu.value) || MASC(inEu.value.trim(), true)) : null; var ko = inOrg ? (IA.detectar(inOrg.value) || MASC(inOrg.value.trim())) : ia.provedor; return ke || ko || ia.provedor; }
      function resumo() {
        ia = V.S.config.ia;
        var ko = det(inOrg, '[data-det-org]'); det(inEu, '[data-det-eu]');
        var k = provEfetivo(), mod = (inMod && inMod.value.trim()) || (k === ia.provedor && ia.modelos[k]) || prov[k].modelos[0];
        if (inMod && !inMod.value.trim()) inMod.placeholder = prov[k].modelos[0];
        var tsel = c.querySelector('[data-tprov]'), tr = tsel && tsel.value !== 'auto' ? tsel.value : (k === 'anthropic' ? 'local' : k);
        var so = c.querySelector('[data-so-claude]'); if (so) so.style.display = k === 'anthropic' ? '' : 'none';
        var tem = (inEu && inEu.value.trim()) || (inOrg ? inOrg.value.trim() : (ia.chaves[ia.provedor] || ''));
        c.querySelector('[data-resumo]').innerHTML = !tem ? '<p class="muted" style="margin:0">Nenhuma chave cadastrada. A IA está desligada.</p>' :
          '<div class="row" style="gap:12px">' + IA.chip() + '<div><b>' + esc(nomeProv(k)) + '</b><br><small class="muted">Modelo: ' + esc(mod) + '</small></div></div>' +
          '<ul class="list-plain" style="margin-top:10px;font-size:13.5px"><li>Análises, ações 5W2H, projetos, relatórios, gráficos e e-mails: <b>' + esc(nomeProv(k)) + '</b></li>' +
          '<li>Transcrição de reuniões: <b>' + (tr === 'navegador' ? 'ao vivo pelo navegador (o áudio vai ao Google/Microsoft)' : tr === 'local' ? 'no próprio computador' + (k === 'anthropic' ? ' (o Claude não recebe áudio)' : '') : esc(nomeProv(k))) + '</b></li><li>ATA automática: <b>' + esc(nomeProv(k)) + '</b></li></ul>' +
          (ko === null && inOrg && inOrg.value.trim() ? '<p style="color:var(--bad);margin:8px 0 0;font-size:13px">A chave da instituição não foi reconhecida.</p>' : '');
      }
      if (inMod) inMod.value = ia.modelos[ia.provedor] && ia.modelos[ia.provedor] !== prov[ia.provedor].modelos[0] ? ia.modelos[ia.provedor] : '';
      [inOrg, inEu, inMod, c.querySelector('[data-tprov]')].forEach(function (i) { if (i) i.addEventListener('input', resumo); if (i) i.addEventListener('change', resumo); });
      resumo();
      /* devolve Promise<boolean>; tirar ou trocar uma chave já cadastrada exige a senha */
      function guardar() {
        ia = V.S.config.ia; // o servidor devolve um objeto novo a cada gravação: nunca usar a referência antiga
        var v = inOrg ? IA.limparChave(inOrg.value) : '', k = inOrg ? (IA.detectar(v) || MASC(v)) : null, ve = IA.limparChave(inEu.value), ke = IA.detectar(ve) || MASC(ve, true);
        if (v && !k) { V.toast('Chave da instituição não reconhecida.'); return Promise.resolve(false); }
        if (ve && !ke) { V.toast('Sua chave pessoal não foi reconhecida.'); return Promise.resolve(false); }
        var novas = { anthropic: '', openai: '', gemini: '' }, minhas = {};
        if (k) novas[k] = /^••••/.test(v) ? (ia.chaves[k] || '') : v;
        if (ke) minhas[ke] = /^••••/.test(ve) ? ((V.eu.chaves || {})[ke] || '') : ve;
        var tiraOrg = !!inOrg && IA.perdeChave(ia.chaves, novas), tiraEu = IA.perdeChave(V.eu.chaves, minhas);
        var aplicar = function () {
          ia = V.S.config.ia;
          if (inOrg) {
            ia.chaves = novas; if (k) { ia.provedor = k; ia.modelos[k] = (inMod.value.trim()) || prov[k].modelos[0]; }
            var esfNovo = c.querySelector('[data-esforco]').value; if (esfNovo !== IA.esforco()) ia.esforcoEscolhido = true; ia.esforco = esfNovo; ia.fallback = c.querySelector('[data-fb]').value === '1'; ia.conferir = c.querySelector('[data-conf]').value === '1';
            V.S.config.transcricao.provedor = c.querySelector('[data-tprov]').value; V.S.config.transcricao.modeloOpenai = c.querySelector('[data-tmod]').value.trim() || 'gpt-4o-transcribe';
            V.S.config.transcricao.modeloLocal = c.querySelector('[data-tlocal]').value; V.S.config.transcricao.revisar = c.querySelector('[data-trev]').value === '1';
          }
          V.eu.chaves = minhas; V.eu.provedor = ke || '';
          if (inOrg) inOrg.value = IA.mascara(novas[k]); inEu.value = IA.mascara(minhas[ke]);
          V.salvar(); V.registrar(tiraOrg || tiraEu ? 'Chave de IA retirada ou trocada (com senha)' : 'Configuração de IA salva', nomeProv(IA.provedor())); IA.marcar(null); return true;
        };
        if (!tiraOrg && !tiraEu) return Promise.resolve(aplicar());
        return IA.pedirSenhaChave('Você vai ' + ((tiraOrg && !v) || (tiraEu && !ve) ? 'tirar' : 'trocar') + ' a chave ' + (tiraOrg ? 'da instituição' + (tiraEu ? ' e a sua chave pessoal' : '') : 'pessoal') + '. Digite a senha para confirmar.').then(function (ok) {
          if (ok) { if (tiraOrg && !v) IA.esquecerLocal(); return aplicar(); }
          if (inOrg) inOrg.value = IA.mascara(ia.chaves[ia.provedor]); inEu.value = IA.mascara((V.eu.chaves || {})[V.eu.provedor]); resumo(); V.toast('A chave foi mantida.'); return false;
        });
      }
      c.querySelector('[data-salvar]').onclick = function () { guardar().then(function (ok) { if (ok) { V.toast(IA.pronta() ? 'Salvo. IA em uso: ' + nomeProv(IA.provedor()) + '.' : 'Salvo. Nenhuma chave cadastrada.'); resumo(); } }); };
      var cmp = c.querySelector('[data-compartilhar]');
      if (cmp) cmp.onclick = function () {
        cmp.disabled = true;
        IA.compartilhar().then(function (ok) { if (ok) { V.toast('Pronto: a chave agora vale para todos os usuários.'); V.rota(); } else cmp.disabled = false; }).catch(function (e) { cmp.disabled = false; V.toast(e.message); });
      };
      c.querySelector('[data-testar]').onclick = function () {
        guardar().then(function (ok) {
          if (!ok) return; var out = c.querySelector('[data-teste]'); out.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
          IA.testar().then(function (t) { out.innerHTML = '<span style="color:var(--ok);font-weight:700">' + ic('check', 'ic-sm') + ' Conectado: ' + esc(nomeProv(IA.provedor())) + ' · ' + esc(IA.modelo()) + '</span>'; resumo(); })
            .catch(function (e) { out.innerHTML = '<span style="color:var(--bad)">' + esc(e.message) + '</span>'; resumo(); });
        });
      };
    } else if (aba === 'integracoes' && adm) {
      V.GITHUB.tela(c);
    } else if (aba === 'ti' && adm && V.TI) {
      V.TI.tela(c);
    } else if (aba === 'perfil') {
      c.innerHTML = '<div class="card" style="max-width:640px"><h2>' + ic('usuario') + 'Meu perfil</h2><div class="grid"><div class="row">' + V.avatar(V.eu.id, 'lg') + '<div><b>' + esc(V.eu.nome) + '</b><br><span class="badge b-gold">' + esc(V.nivelNome(V.eu)) + '</span> <small class="muted">' + esc(V.PAPEIS[V.eu.papel].desc) + '</small></div></div>' +
        '<div class="row" data-foto-perfil style="gap:16px;align-items:center"></div><div class="grid g2"><label class="field"><span>Nome</span><input class="input" name="nome" value="' + esc(V.eu.nome) + '"></label><label class="field"><span>Celular</span><input class="input" name="telefone" value="' + esc(V.eu.telefone || '') + '"></label><label class="field"><span>E-mail</span><input class="input" name="email" value="' + esc(V.eu.email || '') + '"></label><label class="field"><span>Cargo</span><input class="input" name="cargo" value="' + esc(V.eu.cargo || '') + '"></label><label class="field"><span>Chefe imediato</span><input class="input" disabled value="' + esc(V.nome(V.eu.chefeId)) + '"></label></div>' +
        '<h3 style="margin:8px 0 0;font-size:16px">Trocar senha</h3><div class="grid g2"><label class="field"><span>Senha atual</span><input class="input" type="password" name="atual" autocomplete="current-password"></label><label class="field"><span>Nova senha</span><input class="input" type="password" name="nova" autocomplete="new-password"></label></div>' +
        '<div class="row end"><button class="btn primary" data-s>' + ic('check') + 'Salvar</button></div></div></div>';
      c.querySelector('[data-s]').onclick = function () {
        var f = function (n) { return c.querySelector('[name=' + n + ']').value.trim(); };
        V.eu.nome = f('nome') || V.eu.nome; V.eu.email = f('email'); V.eu.cargo = f('cargo'); V.eu.telefone = f('telefone');
        var fim = function () { V.salvar(); V.toast('Perfil salvo.'); V.rota(); };
        if (f('nova') && V.SRV && V.SRV.ativo) { if (!V.senhaForte(f('nova'))) { V.toast(V.REGRA_SENHA); return; } V.SRV.trocarSenha(f('atual'), f('nova')).then(function () { V.registrar('Senha alterada'); fim(); }).catch(function (e) { V.toast(e.message); }); return; }
        if (f('nova')) { if (!V.senhaForte(f('nova'))) { V.toast(V.REGRA_SENHA); return; } V.conferirSenha(V.eu, f('atual')).then(function (ok) { if (!ok) { V.toast('Senha atual incorreta.'); return; } V.definirSenha(V.eu, f('nova')).then(function () { V.registrar('Senha alterada'); fim(); }); }); } else fim();
      };
      if (V.MEMBROS) V.MEMBROS.campoFoto(c.querySelector('[data-foto-perfil]'), V.eu, function () { V.salvar(); V.toast('Foto atualizada.'); atualizarNav(); });
      if (V.VOZ_UI) V.VOZ_UI.perfil(c);
      if (V.MEMORIA) V.MEMORIA.perfil(c);
      if (V.TI) { c.insertAdjacentHTML('beforeend', V.TI.cartaoSuporte()); V.TI.ligarSuporte(c, function () { V.rota(); }); }
    } else if (aba === 'cobranca') {
      var cb = V.S.config.cobranca, pode = V.podeAdministrar();
      c.innerHTML = '<div class="card" style="max-width:640px"><h2>' + ic('sino') + 'Regras de cobrança</h2><div class="grid g2"><label class="field"><span>Cobrar se sem atualização há (dias)</span><input class="input" type="number" min="1" name="dias" value="' + cb.diasSemAtualizacao + '"' + (pode ? '' : ' disabled') + '></label>' +
        '<label class="field"><span>Avisar quando faltar (dias) para o prazo</span><input class="input" type="number" min="0" name="antes" value="' + cb.avisoDiasAntes + '"' + (pode ? '' : ' disabled') + '></label></div>' +
        '<label class="field" style="margin-top:12px"><span>Assinatura dos e-mails</span><textarea class="input" name="ass" rows="3" placeholder="Nome&#10;Cargo&#10;Instituição">' + esc(cb.assinatura || '') + '</textarea></label>' +
        (pode ? '<div class="row end" style="margin-top:12px"><button class="btn primary" data-s>' + ic('check') + 'Salvar</button></div>' : '') + '</div>' +
        (pode ? painelEnvio() + '<div style="margin-top:14px">' + centralEmails() + '</div>' : '');
      var s = c.querySelector('[data-s]'); if (s) s.onclick = function () { cb = V.S.config.cobranca; cb.diasSemAtualizacao = Math.max(1, +c.querySelector('[name=dias]').value || 7); cb.avisoDiasAntes = Math.max(0, +c.querySelector('[name=antes]').value || 0); cb.assinatura = c.querySelector('[name=ass]').value; V.salvar(); V.toast('Regras salvas.'); };
      if (pode) ligarEnvio(c);
      if (pode) ligarCentral(c);
    } else if (aba === 'org' && adm) {
      c.innerHTML = '<div class="card" style="max-width:720px"><h2>' + ic('escudo') + 'Instituição gerida</h2><div class="grid"><label class="field"><span>Nome</span><input class="input" name="nome" value="' + esc(V.S.org.nome) + '"></label>' +
        '<div class="field"><span>Logo (aparece no canto, como referência da instituição)</span><div class="row"><div class="inst" style="padding:8px 14px">' + logoInst() + '</div><label class="btn">' + ic('subir') + 'Trocar logo<input type="file" accept="image/*" hidden data-logo></label>' + (V.S.org.logo ? '<button class="btn ghost" data-padrao>Usar padrão</button>' : '') + '</div></div>' +
        '<label class="field"><span>Setores (um por linha)</span><textarea class="input" name="setores" rows="5">' + esc((V.S.org.setores || []).join('\n')) + '</textarea></label><div class="row end"><button class="btn primary" data-s>' + ic('check') + 'Salvar</button></div></div></div>';
      c.querySelector('[data-logo]').onchange = function () { var f = this.files[0]; if (!f) return; if (f.size > 1.5 * 1048576) { V.toast('Use uma imagem de até 1,5 MB.'); return; } V.lerArquivo(f).then(function (u) { V.S.org.logo = u; V.salvar(); V.rota(); }); };
      var pd = c.querySelector('[data-padrao]'); if (pd) pd.onclick = function () { V.S.org.logo = null; V.salvar(); V.rota(); };
      c.querySelector('[data-s]').onclick = function () { V.S.org.nome = c.querySelector('[name=nome]').value.trim(); V.S.org.setores = c.querySelector('[name=setores]').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean); V.salvar(); V.toast('Instituição salva.'); V.rota(); };
    } else if (aba === 'backup' && adm && V.SRV && V.SRV.ativo) {
      c.innerHTML = '<div class="dash"><div class="card s6"><h2>' + ic('escudo') + 'Backup no servidor</h2><p class="muted" style="margin-top:0">Os dados ficam no servidor do hospital (pasta <code>dados</code>). A cópia diária é feita pela tarefa agendada <b>VISION - Backup</b> instalada pela TI.</p></div>' +
        '<div class="card s6"><h2>' + ic('subir') + 'Trazer dados do VISION local</h2><p class="muted" style="margin-top:0">Importa um backup (.json) feito no VISION usado antes neste computador, <b>substituindo</b> os dados do servidor.</p><label class="btn">' + ic('subir') + 'Escolher backup .json<input type="file" accept=".json,application/json" hidden data-imp-srv></label></div>' +
        '<div class="card s12"><h2>' + ic('planilha') + 'Exportar para Excel</h2><button class="btn" data-xlall>' + ic('planilha') + 'Tudo em Excel (ações, projetos, pessoas, reuniões)</button></div></div>';
      c.querySelector('[data-imp-srv]').onchange = function () {
        var f = this.files[0]; if (!f) return;
        V.lerArquivo(f, 'texto').then(function (t) { var j = JSON.parse(t); if (j.app !== 'VISION' || !j.estado) throw new Error('Arquivo não é um backup do VISION.');
          return V.confirmar('Substituir TODOS os dados do servidor pelo backup de ' + V.dataHora(j.em) + '? Todos os usuários serão afetados.', 'Importar').then(function (ok) { return ok && IA.temChave() ? IA.pedirSenhaChave('Isto substitui a chave de IA atual. Digite a senha para continuar.') : ok; }).then(function (ok) {
            if (!ok) return; return V.SRV.importar(j).then(function (r) { V.toast('Importado (' + r.arquivos + ' arquivo(s)).'); return V.SRV.carregarCompleto(); }).then(function () { V.rota(); });
          }); }).catch(function (e) { V.toast('Falha: ' + e.message); });
      };
      c.querySelector('[data-xlall]').onclick = function () { X.excel('VISION-completo-' + V.iso(), [{ nome: 'Ações', linhas: X.tarefasParaLinhas(V.S.tarefas) }]); };
    } else if (aba === 'backup' && adm) {
      c.innerHTML = '<div class="dash"><div class="card s6"><h2>' + ic('baixar') + 'Exportar backup</h2><p class="muted">Arquivo único com usuários, projetos, ações, reuniões, ATAs e anexos. Use também para levar os dados para outro computador.</p><div class="row"><label class="row" style="gap:6px"><input type="checkbox" data-semchaves checked> não incluir chaves de API</label><span class="spacer"></span><button class="btn primary" data-exp>' + ic('baixar') + 'Baixar backup</button></div></div>' +
        '<div class="card s6"><h2>' + ic('subir') + 'Restaurar backup</h2><p class="muted">Substitui todos os dados deste computador pelos do arquivo.</p><label class="btn">' + ic('subir') + 'Escolher arquivo .json<input type="file" accept=".json,application/json" hidden data-imp></label></div>' +
        '<div class="card s12"><h2>' + ic('planilha') + 'Exportar para Excel</h2><button class="btn" data-xlall>' + ic('planilha') + 'Tudo em Excel (ações, projetos, pessoas, reuniões)</button></div>' +
        '<div class="card s12" style="border-color:var(--bad)"><h2 style="color:var(--bad)">' + ic('alerta') + 'Apagar todos os dados</h2><p class="muted">Remove definitivamente tudo deste computador. Faça um backup antes.</p><button class="btn danger" data-zerar>' + ic('lixo') + 'Apagar tudo</button></div></div>';
      c.querySelector('[data-exp]').onclick = function () {
        var bExp = this; if (!c.querySelector('[data-semchaves]').checked && IA.temChave() && !bExp.dataset.ok) { IA.pedirSenhaChave('Este backup leva a chave de IA. Digite a senha para continuar.').then(function (ok) { if (ok) { bExp.dataset.ok = '1'; bExp.click(); } }); return; }
        delete bExp.dataset.ok;
        var b = this; b.disabled = true;
        V.arq.todos().then(function (arqs) {
          var ids = Object.keys(arqs);
          return Promise.all(ids.map(function (k) { return V.lerArquivo(arqs[k]).then(function (u) { return [k, { tipo: arqs[k].type, url: u }]; }); })).then(function (pares) {
            var dados = JSON.parse(JSON.stringify(V.S)); if (c.querySelector('[data-semchaves]').checked) { dados.config.ia.chaves = { anthropic: '', openai: '', gemini: '' }; dados.usuarios.forEach(function (u) { delete u.chaves; }); if (dados.config.envio) { dados.config.envio.chavePublica = ''; dados.config.envio.chavePrivada = ''; } }
            var arquivos = {}; pares.forEach(function (p) { arquivos[p[0]] = p[1]; });
            V.baixar('VISION-backup-' + V.iso() + '.json', JSON.stringify({ app: 'VISION', versao: 1, em: new Date().toISOString(), estado: dados, arquivos: arquivos }), 'application/json');
            V.registrar('Backup exportado');
          });
        }).finally(function () { b.disabled = false; });
      };
      c.querySelector('[data-imp]').onchange = function () {
        var f = this.files[0]; if (!f) return;
        V.lerArquivo(f, 'texto').then(function (t) {
          var j = JSON.parse(t); if (j.app !== 'VISION' || !j.estado) throw new Error('Arquivo não é um backup do VISION.');
          return V.confirmar('Substituir TODOS os dados deste computador pelo backup de ' + V.dataHora(j.em) + '?', 'Restaurar').then(function (ok) { return ok && IA.temChave() ? IA.pedirSenhaChave('Isto substitui a chave de IA atual. Digite a senha para continuar.') : ok; }).then(function (ok) {
            if (!ok) return;
            return Promise.all(Object.keys(j.arquivos || {}).map(function (k) { return fetch(j.arquivos[k].url).then(function (r) { return r.blob(); }).then(function (b) { return V.arq.salvar(k, b); }); })).then(function () {
              var chaves = V.S.config.ia.chaves; V.S = Object.assign(V.estadoVazio(), j.estado); if (!V.S.config.ia.chaves.anthropic && !V.S.config.ia.chaves.openai && !V.S.config.ia.chaves.gemini) V.S.config.ia.chaves = chaves;
              V.salvar(); V.toast('Backup restaurado.'); setTimeout(function () { location.hash = ''; location.reload(); }, 600);
            });
          });
        }).catch(function (e) { V.toast('Falha: ' + e.message); });
      };
      c.querySelector('[data-xlall]').onclick = function () {
        X.excel('VISION-completo-' + V.iso(), [
          { nome: 'Ações', linhas: X.tarefasParaLinhas(V.S.tarefas) },
          { nome: 'Projetos', linhas: [['Projeto', 'Chefe', 'Coordenadores', 'Status', 'Início', 'Fim', 'Progresso (%)']].concat(V.S.projetos.map(function (p) { return [p.nome, V.nome(p.chefeId), (p.coordenadores || []).map(V.nome).join(', '), p.status, p.inicio, p.fim, V.progressoProjeto(p.id)]; })) },
          { nome: 'Pessoas', linhas: [['Nome', 'E-mail', 'Cargo', 'Setor', 'Perfil', 'Chefe']].concat(V.S.usuarios.map(function (u) { return [u.nome, u.email, u.cargo, u.setor, V.nivelNome(u), V.nome(u.chefeId)]; })) },
          { nome: 'Reuniões', linhas: [['Reunião', 'Data', 'Local', 'Participantes', 'Ações']].concat(V.S.reunioes.map(function (r) { return [r.titulo, r.data, r.local, (r.participantes || []).map(V.nome).join(', '), (r.acoes || []).length]; })) }]);
      };
      c.querySelector('[data-zerar]').onclick = function () {
        var bZ = this; if (IA.temChave() && !bZ.dataset.ok) { IA.pedirSenhaChave('Apagar tudo também tira a chave de IA. Digite a senha para continuar.').then(function (ok) { if (ok) { bZ.dataset.ok = '1'; bZ.click(); } }); return; }
        delete bZ.dataset.ok;
        V.confirmar('Apagar definitivamente TODOS os dados do VISION neste computador? Não há como desfazer.', 'Apagar tudo').then(function (ok) {
          if (!ok) return; indexedDB.deleteDatabase(V.DB_NOME); IA.esquecerLocal(); try { sessionStorage.clear(); localStorage.removeItem('vision-ultimo'); } catch (e) { /* ok */ } setTimeout(function () { location.hash = ''; location.reload(); }, 300);
        });
      };
    } else if (aba === 'lgpd' && adm) {
      V.LGPD.tela(c);
    } else if (aba === 'auditoria' && adm) {
      c.innerHTML = '<div class="table-wrap"><table class="tb"><thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Alvo</th></tr></thead><tbody>' + V.S.log.slice(0, 300).map(function (l) { return '<tr style="cursor:default"><td class="num">' + V.dataHora(l.em) + '</td><td>' + esc(V.nome(l.por)) + '</td><td>' + esc(l.acao) + '</td><td>' + esc(l.alvo) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }
  }


  /* ================= botão VISION IA: abre a tela geral já sabendo de onde a pessoa veio ================= */
  function acaoIA(tela, id) {
    if (tela === 'ia' || tela === 'config') { V.abrirVisionIA(null); return; }
    var ctx = '', nomeCtx = '', sug = [];
    var p = tela === 'projetos' && id ? V.projeto(id) : null, r = tela === 'reunioes' && id ? V.S.reunioes.find(function (x) { return x.id === id; }) : null;
    if (p) {
      nomeCtx = 'Projeto: ' + p.nome; ctx = 'Contexto: o usuário está no projeto "' + p.nome + '" (id ' + p.id + '). Foque neste projeto.';
      sug = [['grafico', 'Gráfico de andamento deste projeto'], ['alvo', 'Sugerir próximas ações em 5W2H para este projeto'], ['pdf', 'Status report deste projeto em PDF'], ['alerta', 'Riscos e gargalos deste projeto, com quem cobrar'], ['fluxo', 'Fluxograma das etapas deste projeto']];
    } else if (r) {
      nomeCtx = 'Reunião: ' + r.titulo; ctx = 'Contexto: o usuário está na reunião "' + r.titulo + '" de ' + V.dataHora(r.data) + '. Pauta: ' + (r.pauta || '-') + '\nATA: ' + (r.ata || '(sem ATA)').slice(0, 6000) + '\nTranscrição (trecho): ' + (r.transcricao || '').slice(0, 6000);
      sug = [['alvo', 'Transformar as deliberações desta reunião em ações 5W2H'], ['email', 'E-mail aos participantes com o resumo e as ações'], ['pdf', 'Resumo executivo desta reunião em PDF'], ['projetos', 'Criar um projeto a partir desta reunião']];
    } else if (tela === 'tarefas' || tela === 'cobrancas') {
      nomeCtx = tela === 'tarefas' ? 'Ações' : 'Cobranças';
      sug = [['alvo', 'Plano 5W2H para recuperar as ações atrasadas'], ['email', 'E-mails de cobrança para os responsáveis atrasados'], ['planilha', 'Planilha Excel das ações abertas por responsável'], ['grafico', 'Gráfico de ações por situação e por responsável']];
    } else if (tela === 'equipe') {
      nomeCtx = 'Equipe'; sug = [['grafico', 'Gráfico de carga de trabalho por pessoa'], ['equipe', 'Sugerir redistribuição das ações entre a equipe'], ['planilha', 'Planilha da equipe com ações abertas e atrasadas']];
    } else {
      nomeCtx = 'Visão geral';
      sug = [['alvo', 'Sugerir as ações prioritárias desta semana'], ['projetos', 'Criar um novo projeto a partir de uma ideia'], ['pdf', 'Relatório executivo da instituição em PDF'], ['grafico', 'Gráfico de andamento de todos os projetos'], ['planilha', 'Planilha Excel com todas as ações abertas']];
    }
    V.abrirVisionIA({ nome: nomeCtx, ctx: ctx, sug: sug });
  }
  V.acaoIA = acaoIA;

  /* ================= envio automático de cobranças (EmailJS) ================= */
  function painelEnvio() {
    var e = V.AUTO.cfg(), adm = V.ehAdmin(), dis = adm ? '' : ' disabled', hist = e.historico || [];
    return '<div class="card" style="max-width:860px;margin-top:16px"><div class="card-head"><h2>' + ic('raio') + 'Envio automático de cobranças</h2>' +
      '<span class="badge ' + (e.ativo && V.AUTO.configurado() ? 'b-ok' : 'b-warn') + '">' + (e.ativo && V.AUTO.configurado() ? 'Ativo' : 'Desligado') + '</span></div>' +
      (V.modoDemo ? '<div class="notice warn">' + ic('alerta') + '<div>' + (V.PUBLICO ? 'Envio de e-mails desligado neste ambiente.' : 'Na demonstração nenhum e-mail é enviado.') + '</div></div>' : '') +
      '<p class="muted" style="margin-top:0">Todo dia, a partir do horário definido, o VISION envia <b>um e-mail por responsável</b> com as ações atrasadas, vencendo ou sem atualização. Ao criar uma <b>nova ação</b> ou um <b>novo projeto</b>, envia na hora o aviso com o <b>briefing em PDF</b>. Cada ação é cobrada no máximo a cada N dias. Funciona enquanto o VISION estiver aberto em algum computador desta base.</p>' +
      '<div class="grid g3"><label class="field"><span>Ligar envio automático</span><select class="input" name="ativo"' + dis + '><option value="0"' + (e.ativo ? '' : ' selected') + '>Desligado</option><option value="1"' + (e.ativo ? ' selected' : '') + '>Ligado</option></select></label>' +
      '<label class="field"><span>Horário diário</span><input class="input" type="time" name="horario" value="' + esc(e.horario) + '"' + dis + '></label>' +
      '<label class="field"><span>Repetir cobrança da mesma ação a cada (dias)</span><input class="input" type="number" min="1" name="intervalo" value="' + e.intervaloDias + '"' + dis + '></label>' +
      '<label class="field"><span>Cópia para o chefe imediato</span><select class="input" name="copia"' + dis + '><option value="1"' + (e.copiaChefe ? ' selected' : '') + '>Sim</option><option value="0"' + (e.copiaChefe ? '' : ' selected') + '>Não</option></select></label>' +
      '<label class="field"><span>E-mail quando a data limite vence</span><select class="input" name="avisarVencimento"' + dis + '><option value="1"' + (e.avisarVencimento !== false ? ' selected' : '') + '>Sim, pedindo justificativa</option><option value="0"' + (e.avisarVencimento === false ? ' selected' : '') + '>Não</option></select></label>' +
      '<label class="field"><span>Avisar responsável de nova ação</span><select class="input" name="avisarAcoes"' + dis + '><option value="1"' + (e.avisarAcoes ? ' selected' : '') + '>Sim, com briefing</option><option value="0"' + (e.avisarAcoes ? '' : ' selected') + '>Não</option></select></label>' +
      '<label class="field"><span>Avisar equipe de novo projeto</span><select class="input" name="avisarProjetos"' + dis + '><option value="1"' + (e.avisarProjetos ? ' selected' : '') + '>Sim, com briefing</option><option value="0"' + (e.avisarProjetos ? '' : ' selected') + '>Não</option></select></label>' +
      '<label class="field"><span>Anexar briefing em PDF</span><select class="input" name="anexarPdf"' + dis + '><option value="1"' + (e.anexarPdf !== false ? ' selected' : '') + '>Sim</option><option value="0"' + (e.anexarPdf === false ? ' selected' : '') + '>Não — só o texto</option></select></label>' +
      '<label class="field"><span>Texto redigido pela IA</span><select class="input" name="usarIA"' + dis + '><option value="0"' + (e.usarIA ? '' : ' selected') + '>Não — modelo padrão</option><option value="1"' + (e.usarIA ? ' selected' : '') + '>Sim — usa a chave de IA</option></select></label></div>' +
      '<h3 style="margin:16px 0 8px;font-size:16px">Como os e-mails saem</h3>' +
      '<div class="grid g2"><label class="field"><span>Forma de envio</span><select class="input" name="metodo"' + dis + '>' +
        '<option value="smtp"' + (e.metodo === 'smtp' ? ' selected' : '') + (V.SRV && V.SRV.ativo ? '' : ' disabled') + '>E-mail da instituição pelo servidor (SMTP) — grátis e sem limite mensal' + (V.SRV && V.SRV.ativo ? '' : ' (só com o servidor do hospital)') + '</option>' +
        '<option value="emailjs"' + (e.metodo !== 'smtp' ? ' selected' : '') + '>EmailJS (serviço externo, 200/mês no plano grátis)</option></select></label></div>' +
      '<div data-bloco-smtp' + (e.metodo === 'smtp' ? '' : ' hidden') + '><div class="grid g2" style="margin-top:10px">' +
        '<label class="field"><span>Provedor</span><select class="input" data-preset' + dis + '><option value="">— escolha para preencher —</option><option value="smtp.office365.com|587|starttls">Microsoft 365 / Outlook corporativo</option><option value="smtp.gmail.com|465|ssl">Google Workspace / Gmail</option><option value="smtp-mail.outlook.com|587|starttls">Outlook.com / Hotmail</option><option value="smtp.hostinger.com|465|ssl">Hostinger</option><option value="smtp.uhserver.com|465|ssl">UOL Host</option><option value="email-ssl.com.br|465|ssl">Locaweb</option></select></label>' +
        '<label class="field"><span>Servidor SMTP</span><input class="input" name="smtpHost" value="' + esc(e.smtpHost || '') + '" placeholder="smtp.office365.com"' + dis + '></label>' +
        '<label class="field"><span>Porta</span><input class="input" type="number" name="smtpPorta" value="' + esc(e.smtpPorta || 587) + '"' + dis + '></label>' +
        '<label class="field"><span>Segurança</span><select class="input" name="smtpSeguranca"' + dis + '><option value="starttls"' + (e.smtpSeguranca !== 'ssl' ? ' selected' : '') + '>STARTTLS (porta 587)</option><option value="ssl"' + (e.smtpSeguranca === 'ssl' ? ' selected' : '') + '>SSL/TLS (porta 465)</option></select></label>' +
        '<label class="field"><span>Usuário (e-mail da conta)</span><input class="input" name="smtpUsuario" value="' + esc(e.smtpUsuario || '') + '" placeholder="vision@suainstituicao.com.br" autocomplete="off"' + dis + '></label>' +
        '<label class="field"><span>Senha (de preferência senha de app)</span><input class="input" type="password" name="smtpSenha" value="' + esc(e.smtpSenha || '') + '" autocomplete="new-password"' + dis + '></label>' +
        '<label class="field"><span>Remetente (opcional)</span><input class="input" name="smtpRemetente" value="' + esc(e.smtpRemetente || '') + '" placeholder="igual ao usuário"' + dis + '></label>' +
        '<label class="field"><span>Nome do remetente</span><input class="input" name="smtpNome" value="' + esc(e.smtpNome || '') + '" placeholder="VISION · ' + esc(V.S.org.nome || '') + '"' + dis + '></label></div>' +
        '<div class="notice" style="margin-top:10px">' + ic('escudo') + '<div>A senha fica guardada só no servidor do hospital (os navegadores veem ••••). Peça à TI uma conta só para o VISION (ex.: <b>vision@suainstituicao.com.br</b>). No Microsoft 365 a TI precisa liberar o <b>SMTP AUTH</b> para essa conta; no Google, gerar uma <b>senha de app</b>. Cada pessoa pode enviar até 300 e-mails por hora; cada envio fica na auditoria (sem o texto).</div></div></div>' +
      '<div data-bloco-emailjs' + (e.metodo === 'smtp' ? ' hidden' : '') + '>' +
      '<h3 style="margin:16px 0 8px;font-size:16px">Conta de envio (EmailJS)</h3>' +
      '<div class="grid g2"><label class="field"><span>Service ID</span><input class="input" name="servico" value="' + esc(e.servico) + '" placeholder="service_xxxxxxx"' + dis + '></label>' +
      '<label class="field"><span>Template ID</span><input class="input" name="modelo" value="' + esc(e.modelo) + '" placeholder="template_xxxxxxx"' + dis + '></label>' +
      '<label class="field"><span>Public Key</span><input class="input" type="password" autocomplete="off" name="publica" value="' + esc(e.chavePublica) + '"' + dis + '></label>' +
      '<label class="field"><span>Private Key (opcional)</span><input class="input" type="password" autocomplete="off" name="privada" value="' + esc(e.chavePrivada) + '"' + dis + '></label></div>' +
      '<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:600">Como configurar (uma vez, cerca de 5 minutos)</summary><ol style="margin:8px 0 0;padding-left:20px;font-size:13.5px;line-height:1.6">' +
      '<li>Crie uma conta gratuita em <a href="https://www.emailjs.com" target="_blank" rel="noopener">emailjs.com</a> (200 e-mails/mês no plano grátis).</li>' +
      '<li><b>Email Services › Add New Service</b>: conecte o e-mail da instituição (Outlook/Microsoft 365 ou Gmail). Copie o <b>Service ID</b>.</li>' +
      '<li><b>Email Templates › Create New Template</b>: em <i>To Email</i> coloque <code>{{to_email}}</code>, em <i>CC</i> <code>{{cc_email}}</code>, em <i>Subject</i> <code>{{subject}}</code>, em <i>From Name</i> <code>{{from_name}}</code>, em <i>Reply To</i> <code>{{reply_to}}</code> e no corpo <code>{{message}}</code>. Salve e copie o <b>Template ID</b>.</li>' +
      '<li>Para o <b>briefing em PDF</b> ir anexado: no mesmo template, aba <b>Attachments › Add Attachment › Variable Attachment</b>, com <i>Parameter Name</i> <code>pdf_briefing</code>, <i>Filename</i> <code>{{pdf_nome}}</code> e tipo PDF. (Planos com limite de anexo menor: o VISION reenvia sem o PDF.)</li>' +
      '<li><b>Account › General</b>: copie a <b>Public Key</b>. Em <b>Account › Security</b>, você pode exigir a Private Key e colá-la aqui.</li>' +
      '<li>Clique em <b>Enviar teste</b>, confira sua caixa de entrada e ligue o envio automático.</li></ol></details></div>' +
      '<div class="row end" style="margin-top:14px"><span class="muted" data-res></span>' + (adm ? '<button class="btn" data-teste>' + ic('email') + 'Enviar teste para mim</button><button class="btn ai-btn" data-agora>' + ic('raio') + 'Executar agora</button><button class="btn primary" data-salvar-envio>' + ic('check') + 'Salvar envio</button>' : '<small class="muted">Somente o administrador altera o envio automático.</small>') + '</div>' +
      '<h3 style="margin:16px 0 8px;font-size:16px">Últimas execuções</h3>' +
      (hist.length ? '<div class="att-list">' + hist.slice(0, 8).map(function (h) { return '<div class="att" style="cursor:default"><div class="tt"><b>' + V.dataHora(h.em) + (h.manual ? ' · manual' : ' · automática') + '</b><small>' + h.enviados + ' e-mail(s) enviado(s)' + (h.falhas.length ? ' · falhas: ' + esc(h.falhas.join('; ')) : '') + '</small></div>' + (h.falhas.length ? '<span class="badge b-bad">falha</span>' : '<span class="badge b-ok">ok</span>') + '</div>'; }).join('') + '</div>' : '<p class="muted" style="margin:0">Nenhuma execução ainda.</p>') +
      '<p class="muted" style="margin:10px 0 0;font-size:12.5px">Agora há ' + V.AUTO.pendentes().length + ' ação(ões) pronta(s) para cobrança automática (com e-mail do responsável cadastrado).</p></div>';
  }
  function ligarEnvio(c) {
    var q = function (n) { return c.querySelector('[name=' + n + ']'); }, res = c.querySelector('[data-res]');
    function guardar() {
      var e = V.AUTO.cfg();
      e.ativo = q('ativo').value === '1'; e.horario = q('horario').value || '08:00'; e.intervaloDias = Math.max(1, +q('intervalo').value || 2);
      e.copiaChefe = q('copia').value === '1'; e.usarIA = q('usarIA').value === '1';
      e.avisarVencimento = q('avisarVencimento').value === '1'; e.avisarAcoes = q('avisarAcoes').value === '1'; e.avisarProjetos = q('avisarProjetos').value === '1'; e.anexarPdf = q('anexarPdf').value === '1';
      e.servico = q('servico').value.trim(); e.modelo = q('modelo').value.trim(); e.chavePublica = q('publica').value.trim(); e.chavePrivada = q('privada').value.trim();
      e.metodo = q('metodo').value; e.smtpHost = q('smtpHost').value.trim(); e.smtpPorta = +q('smtpPorta').value || (q('smtpSeguranca').value === 'ssl' ? 465 : 587); e.smtpSeguranca = q('smtpSeguranca').value;
      e.smtpUsuario = q('smtpUsuario').value.trim(); e.smtpSenha = q('smtpSenha').value; e.smtpRemetente = q('smtpRemetente').value.trim(); e.smtpNome = q('smtpNome').value.trim();
      if (e.ativo && !V.AUTO.configurado()) { e.ativo = false; V.toast(e.metodo === 'smtp' ? 'Preencha servidor, usuário e senha do e-mail para ligar.' : 'Preencha Service ID, Template ID e Public Key para ligar.'); }
      V.salvar(); V.registrar('Envio automático configurado', e.ativo ? 'ligado' : 'desligado');
    }
    var met = q('metodo'); if (met) met.onchange = function () { c.querySelector('[data-bloco-smtp]').hidden = met.value !== 'smtp'; c.querySelector('[data-bloco-emailjs]').hidden = met.value === 'smtp'; };
    var pre = c.querySelector('[data-preset]'); if (pre) pre.onchange = function () { if (!pre.value) return; var p = pre.value.split('|'); q('smtpHost').value = p[0]; q('smtpPorta').value = p[1]; q('smtpSeguranca').value = p[2]; };
    var sv = c.querySelector('[data-salvar-envio]'); if (!sv) return;
    sv.onclick = function () { guardar(); V.toast('Envio automático salvo.'); V.rota(); };
    c.querySelector('[data-teste]').onclick = function () {
      guardar(); if (!V.eu.email) { V.toast('Cadastre seu e-mail em Meu perfil.'); return; }
      res.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
      V.AUTO.enviar({ tipo: 'teste', para: [V.eu.email], assunto: '[VISION] Teste de envio automático', corpo: 'Olá, ' + V.eu.nome.split(' ')[0] + '.\n\nEste é um teste do envio automático de cobranças do VISION (' + V.S.org.nome + '). Se você recebeu, está tudo certo.\n\n— VISION' })
        .then(function () { res.innerHTML = '<span style="color:var(--ok);font-weight:700">Teste enviado para ' + esc(V.eu.email) + '.</span>'; })
        .catch(function (e) { res.innerHTML = '<span style="color:var(--bad)">' + esc(e.message) + '</span>'; });
    };
    c.querySelector('[data-agora]').onclick = function () {
      guardar(); var n = V.AUTO.pendentes().length;
      if (!n) { V.toast('Nenhuma ação precisa de cobrança agora.'); return; }
      V.confirmar('Enviar agora as cobranças de ' + n + ' ação(ões) por e-mail aos responsáveis?', 'Enviar').then(function (ok) {
        if (!ok) return; res.innerHTML = '<span class="typing"><i></i><i></i><i></i></span> Enviando…';
        V.AUTO.executar(true).then(function (r) { V.toast(r.enviados + ' e-mail(s) enviado(s)' + (r.falhas.length ? ', ' + r.falhas.length + ' falha(s)' : '') + '.'); V.rota(); })
          .catch(function (e) { res.innerHTML = '<span style="color:var(--bad)">' + esc(e.message) + '</span>'; });
      });
    };
  }

  /* ================= plataforma de demonstração (senha própria, base separada) ================= */
  var HASH_DEMO = '';
  function ligarDemo() {
    var b = V.$('[data-demo]');
    if (b) b.onclick = function () {
      if (V.PUBLICO) { try { sessionStorage.removeItem('vision-fora-demo'); sessionStorage.removeItem(SESSAO); } catch (e) { /* ok */ } location.hash = ''; location.reload(); return; }
      V.janela({ titulo: 'Plataforma de demonstração',
        corpo: '<p style="margin:0">Ambiente com pessoas, projetos, ações e reunião fictícios para conhecer o VISION. Fica separado dos dados reais.</p><label class="field"><span>Senha da demonstração</span><input class="input" type="password" data-sd autocomplete="off"></label>',
        rodape: '<button class="btn" data-n>Cancelar</button><button class="btn gold" data-s>' + ic('raio') + 'Entrar na demonstração</button>',
        aoAbrir: function (el, fechar) {
          var inp = el.querySelector('[data-sd]');
          var ir = function () {
            V.hash(inp.value, 'vision-demo').then(function (h) {
              if (h !== HASH_DEMO) { V.toast('Senha da demonstração incorreta.'); inp.select(); return; }
              try { sessionStorage.setItem('vision-modo', 'demo'); sessionStorage.removeItem(SESSAO); } catch (e) { /* ok */ }
              location.hash = ''; location.reload();
            });
          };
          el.querySelector('[data-n]').onclick = fechar; el.querySelector('[data-s]').onclick = ir;
          inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') ir(); });
        } });
    };
    var sd = V.$('[data-sair-demo]'); if (sd) sd.onclick = sairDemo;
  }
  function sairDemo() { try { if (V.PUBLICO) sessionStorage.setItem('vision-fora-demo', '1'); sessionStorage.removeItem('vision-modo'); sessionStorage.removeItem(SESSAO); } catch (e) { /* ok */ } location.hash = ''; location.reload(); }
  V.sairDemo = sairDemo;

  var DEMO_VERSAO = 27; // muda quando a demonstração muda: a base de demonstração é recriada
  var demoReal = null;
  /* (conteúdo interno removido) */
  function demoPadrao() {
    V.S = V.estadoVazio(); V.S.org.nome = 'Hospital São Francisco'; V.S.demo = true;
    var mk = function (nome, papel, cargo, setor, chefe, email) { return { id: V.uid(), nome: nome, papel: papel, cargo: cargo, setor: setor, chefeId: chefe || '', email: email, ativo: true, criadoEm: new Date().toISOString() }; };
    var dir = mk('Ricardo Almeida', 'gestor', 'Diretor Geral', 'Diretoria', '', 'diretoria@exemplo.com');
    var ges = mk('Helena Martins', 'gestor', 'Diretora de Qualidade e Assistência', 'Diretoria', dir.id, 'qualidade@exemplo.com');
    var c1 = mk('Rafael Souza', 'coordenador', 'Coordenador do Pronto-Socorro', 'Assistencial', dir.id, 'ps@exemplo.com');
    var c2 = mk('Marina Lopes', 'coordenador', 'Coordenadora de Enfermagem', 'Assistencial', ges.id, 'enfermagem@exemplo.com');
    var c3 = mk('Paulo Henrique', 'coordenador', 'Coordenador Administrativo', 'Administrativo', dir.id, 'adm@exemplo.com');
    var a1 = mk('Juliana Freitas', 'colaborador', 'Enfermeira assistencial', 'Assistencial', c2.id, 'juliana@exemplo.com');
    var a2 = mk('Carlos Mendes', 'colaborador', 'Médico plantonista', 'Assistencial', c1.id, 'carlos@exemplo.com');
    var a3 = mk('Beatriz Ramos', 'admin', 'Analista de TI', 'TI', c3.id, 'ti@exemplo.com');
    var a4 = mk('Tiago Alves', 'colaborador', 'Farmacêutico', 'Assistencial', c2.id, 'farmacia@exemplo.com');
    var glo = mk('Acesso Global de Testes', 'gestor', 'Conta de testes: vê e faz tudo (Diretor + TI)', 'Diretoria', '', 'testes@exemplo.com'); glo.global = true;
    var us = [glo, dir, ges, c1, c2, c3, a1, a2, a3, a4];
    us.forEach(function (u, i) { u.cor = V.cores[i % V.cores.length]; });
    return Promise.all(us.map(function (u) { u.sal = 'vision-demo'; u.senhaHash = HASH_DEMO || 'demo'; return Promise.resolve(); })).then(function () {
      V.S.usuarios = us;
      var d = function (n) { return V.iso(new Date(Date.now() + n * 864e5)); }, ts = function (n) { return new Date(Date.now() + n * 864e5).toISOString(); };
      var p1 = { id: V.uid(), nome: 'Acreditação ONA nível 2', descricao: 'Preparar a instituição para a visita de acreditação ONA nível 2: protocolos gerenciados, indicadores e gestão de riscos.', chefeId: ges.id, coordenadores: [c2.id, c3.id], membros: [a1.id, a3.id, a4.id], cor: '#164C72', status: 'ativo', inicio: d(-60), fim: d(120) };
      var p2 = { id: V.uid(), nome: 'Fluxo do Pronto-Socorro', descricao: 'Reduzir o tempo porta-médico para menos de 15 minutos e implantar a classificação de risco Manchester em 100% dos atendimentos.', chefeId: c1.id, coordenadores: [c2.id], membros: [a1.id, a2.id], cor: '#B88A4A', status: 'ativo', inicio: d(-30), fim: d(60) };
      var p3 = { id: V.uid(), nome: 'Prontuário eletrônico', descricao: 'Migração do prontuário em papel para o sistema eletrônico em todas as unidades.', chefeId: c3.id, coordenadores: [], membros: [a3.id], cor: '#2F8A5F', status: 'ativo', inicio: d(-90), fim: d(30) };
      var p4 = { id: V.uid(), nome: 'Gestão de glosas e faturamento', descricao: 'Reduzir o índice de glosas para 3% com auditoria prévia de contas, regras dos convênios na ponta e painel de glosas por convênio.', chefeId: c3.id, coordenadores: [], membros: [a3.id], cor: '#7A4FB3', status: 'ativo', inicio: d(-45), fim: d(120) };
      V.S.projetos = [p1, p2, p3, p4];
      var tk = function (proj, titulo, resp, prazo, status, prog, prio, criado, ultima, w) {
        var t = { id: V.uid(), projetoId: proj.id, titulo: titulo, responsavelId: resp.id, criadorId: proj.chefeId, prazo: d(prazo), inicio: d(criado), status: status, progresso: status === 'concluida' ? 100 : prog, prioridade: prio, criadoEm: ts(criado), anexos: [], cobrancas: [], w5h2: w || {},
          atualizacoes: [{ id: V.uid(), autorId: resp.id, em: ts(ultima), texto: status === 'concluida' ? 'Ação concluída e evidências anexadas.' : 'Em execução; ' + prog + '% concluído.', progresso: prog, status: status }, { id: V.uid(), autorId: proj.chefeId, em: ts(criado), texto: 'Ação criada e atribuída.', progresso: 0 }] };
        if (status === 'concluida') t.concluidaEm = ts(ultima); return t;
      };
      V.S.tarefas = [
        tk(p1, 'Revisar protocolo de prevenção de quedas', a1, -4, 'andamento', 60, 'alta', -40, -12, { what: 'Revisar e publicar o protocolo de prevenção de quedas', why: 'Requisito ONA e redução de eventos adversos', where: 'Unidades de internação', when: 'Até a próxima reunião da Qualidade', who: 'Enfermagem + Qualidade', how: 'Revisão bibliográfica, validação com equipe e treinamento', howMuch: 'Sem custo direto' }),
        tk(p1, 'Implantar indicadores de higiene das mãos', a4, 10, 'andamento', 35, 'media', -25, -2),
        tk(p1, 'Mapear riscos assistenciais por setor', c2, -1, 'aguardando', 80, 'critica', -50, -9),
        tk(p1, 'Treinar equipe em notificação de eventos', a1, 18, 'afazer', 0, 'media', -5, -5),
        tk(p1, 'Padronizar controle de documentos da Qualidade', a3, -15, 'concluida', 100, 'baixa', -55, -16),
        tk(p2, 'Implantar classificação de risco Manchester', a2, 6, 'andamento', 50, 'critica', -28, -1),
        tk(p2, 'Redimensionar escala de triagem nos horários de pico', c1, -6, 'andamento', 40, 'alta', -20, -10),
        tk(p2, 'Painel de tempo porta-médico em tempo real', a3, 3, 'afazer', 10, 'alta', -14, -8),
        tk(p2, 'Revisar fluxo de pacientes de baixa complexidade', a2, -20, 'concluida', 100, 'media', -30, -21),
        tk(p3, 'Parametrizar módulo de prescrição eletrônica', a3, -3, 'andamento', 70, 'critica', -60, -11),
        tk(p3, 'Treinar médicos no prontuário eletrônico', c3, 12, 'afazer', 0, 'alta', -10, -10),
        tk(p3, 'Digitalizar prontuários do último ano', a3, -35, 'concluida', 100, 'media', -80, -36),
        tk(p4, 'Implantar auditoria prévia de contas', c3, 20, 'andamento', 30, 'alta', -30, -4),
        tk(p4, 'Treinar o faturamento nas regras dos convênios', c3, -2, 'andamento', 55, 'media', -25, -9),
        tk(p4, 'Painel de glosas por convênio', a3, 25, 'afazer', 0, 'media', -10, -10),
        tk(p3, 'Integrar laboratório e imagem ao prontuário', a3, 40, 'andamento', 25, 'alta', -20, -6)
      ];
      /* planejamento estratégico do exemplo: tudo encadeado (eixo → objetivo BSC → KPI do setor → projeto → ação) */
      var est = V.ESTR.construir(V.ESTR.EXEMPLO, V.ESTR.vazio()); est.exemplo = false; V.S.config.estrategia = est; V.S.config.demoVersao = DEMO_VERSAO; V.S.config.financeiro = V.FIN.demo();
      var K = function (n) { return V.ESTR.kpiPorNome(est, n).id; };
      p1.kpiIds = [K('Requisitos ONA nível 2 atendidos'), K('Taxa de quedas por 1.000 pacientes-dia'), K('Adesão à higiene das mãos'), K('Erros de dispensação por 10 mil doses'), K('Profissionais treinados em segurança do paciente')];
      p2.kpiIds = [K('Tempo porta-médico (mediana)'), K('Atendimentos com classificação de risco Manchester')];
      p3.kpiIds = [K('Prescrições feitas no sistema eletrônico'), K('Sistemas integrados ao prontuário')];
      p4.kpiIds = [K('Índice de glosas'), K('Margem operacional')];
      var liga = { 'Revisar protocolo de prevenção de quedas': 'Taxa de quedas por 1.000 pacientes-dia', 'Implantar indicadores de higiene das mãos': 'Adesão à higiene das mãos', 'Mapear riscos assistenciais por setor': 'Requisitos ONA nível 2 atendidos', 'Treinar equipe em notificação de eventos': 'Profissionais treinados em segurança do paciente', 'Padronizar controle de documentos da Qualidade': 'Requisitos ONA nível 2 atendidos',
        'Implantar classificação de risco Manchester': 'Atendimentos com classificação de risco Manchester', 'Redimensionar escala de triagem nos horários de pico': 'Tempo porta-médico (mediana)', 'Painel de tempo porta-médico em tempo real': 'Tempo porta-médico (mediana)', 'Revisar fluxo de pacientes de baixa complexidade': 'Tempo porta-médico (mediana)',
        'Parametrizar módulo de prescrição eletrônica': 'Prescrições feitas no sistema eletrônico', 'Treinar médicos no prontuário eletrônico': 'Prescrições feitas no sistema eletrônico', 'Digitalizar prontuários do último ano': 'Prescrições feitas no sistema eletrônico', 'Integrar laboratório e imagem ao prontuário': 'Sistemas integrados ao prontuário',
        'Implantar auditoria prévia de contas': 'Índice de glosas', 'Treinar o faturamento nas regras dos convênios': 'Índice de glosas', 'Painel de glosas por convênio': 'Margem operacional' };
      V.S.tarefas.forEach(function (t) { if (liga[t.titulo]) t.kpiId = K(liga[t.titulo]); });
      V.S.tarefas.push(tk(p1, 'Revisar dupla checagem na dispensação de alta vigilância', a4, 14, 'andamento', 40, 'alta', -18, -3)); V.S.tarefas[V.S.tarefas.length - 1].kpiId = K('Erros de dispensação por 10 mil doses');
      V.S.tarefas[6].cobrancas = [{ id: V.uid(), em: ts(-3), autorId: dir.id, canal: 'e-mail', assunto: '[VISION] Atualização pendente: escala de triagem' }];
      V.S.reunioes = [{ id: V.uid(), titulo: 'Reunião mensal da Qualidade', data: ts(-7).slice(0, 16), local: 'Sala da Diretoria', projetoId: p1.id, participantes: [dir.id, ges.id, c2.id, c3.id], criadorId: ges.id, criadoEm: ts(-7), pauta: '1. Andamento da acreditação\n2. Indicadores de quedas\n3. Prontuário eletrônico',
        transcricao: 'Helena: Bom dia a todos. Vamos começar pelo andamento da acreditação. Marina, como está o mapeamento de riscos?\nMarina: Estamos com oitenta por cento, faltam a UTI e o centro cirúrgico. Consigo fechar até sexta.\nRicardo: Ótimo. E o protocolo de quedas?\nMarina: A Juliana está revisando, mas precisamos validar com a fisioterapia.\nHelena: Então fica combinado: Juliana valida com a fisioterapia até dia vinte.\nPaulo: Sobre o prontuário, a prescrição eletrônica ainda tem pendências de parametrização; a Beatriz precisa de apoio do fornecedor.\nRicardo: Paulo, você agenda uma reunião com o fornecedor esta semana.\nHelena: Perfeito. Próxima reunião em trinta dias.',
        ata: '', acoes: [] }];
      V.S.log = []; V.salvar();
    });
  }
  /* versão interna: demonstração com o plano estratégico real; site público: demonstração fictícia */
  function demo() { return !V.PUBLICO && demoReal ? demoReal() : demoPadrao(); }

  /* ================= início ================= */
  /* a chave de IA fica guardada neste computador a cada gravação (demo e versão oficial) */
  (function () { var s0 = V.salvar; V.salvar = function () { IA.guardarLocal(); return s0.apply(this, arguments); }; })();
  V.carregar().then(function () {
    if (IA.restaurarLocal()) V.salvar();
    if (V.modoDemo && (!V.S.usuarios.length || (V.S.config || {}).demoVersao !== DEMO_VERSAO)) { demo().then(function () { if (IA.restaurarLocal()) V.salvar(); telaLogin(); if (!V.PUBLICO) V.toast('Demonstração pronta. Senha dos usuários: a mesma da demonstração.'); }); return; }
    if (!V.S.usuarios.length) { telaPrimeiroAcesso(); return; }
    var id = null; try { id = sessionStorage.getItem(SESSAO); } catch (e) { /* ok */ }
    var u = id && V.usuario(id);
    if (u && u.ativo !== false) { V.eu = u; montarCasca(); if ((!location.hash || location.hash === '#/' || location.hash === '#') && V.ehGestor(u)) history.replaceState(null, '', '#/estrategia'); V.rota(); V.LGPD.exigirCiencia(); setTimeout(function () { V.AUTO.verificar(); }, 4000); } else telaLogin();
  }).catch(function (e) {
    app.innerHTML = '<div class="boot"><p style="color:#b8322a">Não foi possível abrir o banco de dados local: ' + esc(e.message) + '</p><p>Abra o arquivo no Microsoft Edge ou Google Chrome (fora do modo anônimo).</p></div>';
  });
})();

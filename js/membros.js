/* VISION — Área de membros: importação da planilha de pessoas, convites com senha provisória
   e credenciamento (foto, senha definitiva e dados pessoais) no primeiro acesso.
   A senha provisória NUNCA é guardada em texto: ela é gerada no momento do envio do convite,
   só o hash fica salvo, e vence em DIAS_VALIDADE dias. No primeiro acesso a pessoa é obrigada a trocá-la. */
(function () {
  'use strict';
  var esc = V.esc, ic = V.ic;
  var M = V.MEMBROS = {};
  var DIAS_VALIDADE = 7;
  var XLSX_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';

  /* ---------- situação do credenciamento ---------- */
  M.situacao = function (u) {
    if (u.ativo === false) return { id: 'inativo', nome: 'Desativado', cls: '' };
    if (u.senhaProvisoria) {
      if (u.provisoriaAte && u.provisoriaAte < new Date().toISOString()) return { id: 'expirado', nome: 'Convite expirado', cls: 'b-bad' };
      return { id: 'convidado', nome: 'Aguardando credenciamento', cls: 'b-warn' };
    }
    if (u.credenciadoEm || u.senhaHash || u.temSenha) return { id: 'credenciado', nome: 'Credenciado', cls: 'b-ok' };
    if (u.convite && u.convite.falha) return { id: 'falha', nome: 'Falha no envio', cls: 'b-bad' };
    return { id: 'pendente', nome: 'Sem convite', cls: '' };
  };
  M.provisoriaVencida = function (u) { return !!(u && u.senhaProvisoria && u.provisoriaAte && u.provisoriaAte < new Date().toISOString()); };

  /* senha provisória legível (sem 0/O, 1/l), com letras e números */
  M.gerarSenha = function () {
    var L = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz', N = '23456789', r = new Uint32Array(10); crypto.getRandomValues(r);
    var s = ''; for (var i = 0; i < 10; i++) s += (i === 4 || i === 8 ? N : i % 2 ? L.toLowerCase() : L)[r[i] % (i === 4 || i === 8 ? N : L).length];
    return s.slice(0, 5) + '-' + s.slice(5);
  };

  /* ---------- leitura da planilha ---------- */
  var norm = function (s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\(\*\)/g, '').trim(); };
  var COLUNAS = { nome: /^nome/, telefone: /celular|telefone|fone|whats/, email: /e-?mail/, cargo: /cargo|funcao/, setor: /centro\s*(de\s*)?custo|setor|departamento|unidade/ };
  function lerPlanilha(file) {
    return Promise.all([V.carregarScript(XLSX_CDN), V.lerArquivo(file, 'buffer')]).then(function (r) {
      var wb = XLSX.read(r[1], { type: 'array' }), ws = wb.Sheets[wb.SheetNames[0]];
      var linhas = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });
      var hi = linhas.findIndex(function (l) { return l.some(function (c) { return COLUNAS.nome.test(norm(c)); }); });
      if (hi < 0) throw new Error('Não encontrei a coluna "Nome" na planilha.');
      var mapa = {}; linhas[hi].forEach(function (c, i) { var n = norm(c); Object.keys(COLUNAS).forEach(function (k) { if (mapa[k] == null && COLUNAS[k].test(n)) mapa[k] = i; }); });
      return linhas.slice(hi + 1).map(function (l) {
        var o = {}; Object.keys(mapa).forEach(function (k) { o[k] = String(l[mapa[k]] || '').replace(/\s+/g, ' ').trim(); });
        if (o.email) o.email = o.email.toLowerCase().replace(/\s/g, '');
        return o;
      }).filter(function (o) { return o.nome && !/^quantidade$/i.test(o.nome); }).map(function (o, _, todos) { o.repetido = !!o.email && todos.filter(function (x) { return x.email === o.email; }).length > 1; return o; });
    });
  }
  var emailValido = function (e) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e || ''); };
  function existente(o) {
    /* o nome manda; o e-mail só serve quando é de uma pessoa só na planilha (setores dividem caixa de e-mail) */
    return V.S.usuarios.find(function (u) { return norm(u.nome) === norm(o.nome); }) || (o.email && !o.repetido ? V.S.usuarios.find(function (u) { return u.email && u.email.toLowerCase() === o.email; }) : undefined);
  }
  /* nível sugerido pelo cargo: diretoria/superintendência = diretor; coordenação/gerência = coordenador */
  function papelSugerido(cargo) {
    var c = norm(cargo);
    if (/super[a-z]*tend|diretor|administ\.? hospitalar/.test(c)) return 'gestor';
    if (/coorden|gerente|gestor|encarregad|supervis|lider/.test(c)) return 'coordenador';
    return 'coordenador';
  }

  M.lerPlanilha = lerPlanilha; M.previa = function (p) { previa(p); };
  M.importar = function () {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx,.xls,.csv,.ods';
    inp.onchange = function () {
      var f = inp.files[0]; if (!f) return;
      lerPlanilha(f).then(previa).catch(function (e) { V.toast('Falha ao ler a planilha: ' + e.message); });
    };
    inp.click();
  };

  function previa(pessoas) {
    var papeis = Object.keys(V.PAPEIS).filter(function (k) { return k !== 'admin' || V.ehAdmin(); }).sort(function (a, b) { return V.PAPEIS[b].nivel - V.PAPEIS[a].nivel; });
    var linhas = pessoas.map(function (o, i) { var ja = existente(o); return { i: i, o: o, ja: ja, papel: papelSugerido(o.cargo) }; });
    var novos = linhas.filter(function (l) { return !l.ja; }).length;
    V.janela({ titulo: 'Importar membros da planilha', largo: true,
      corpo: '<p class="muted" style="margin-top:0">' + pessoas.length + ' pessoa(s) encontradas · <b>' + novos + ' nova(s)</b> · ' + (pessoas.length - novos) + ' já cadastrada(s) (serão atualizadas: telefone, cargo e setor).</p>' +
        '<div class="notice">' + ic('escudo') + '<div>Importar <b>não envia e-mail</b>. Os convites com senha provisória são disparados depois, quando você quiser, em <b>Equipe › Membros › Enviar convites</b>.</div></div>' +
        '<div class="table-wrap" style="max-height:52vh;overflow:auto;margin-top:10px"><table class="tb"><thead><tr><th><input type="checkbox" data-todos checked aria-label="Marcar todos"></th><th>Nome</th><th>E-mail</th><th>Cargo · Setor</th><th>Nível de acesso</th></tr></thead><tbody>' +
        linhas.map(function (l) {
          var o = l.o, ok = emailValido(o.email);
          return '<tr style="cursor:default"><td><input type="checkbox" data-sel="' + l.i + '" checked></td><td><div class="t-title">' + esc(o.nome) + '</div><div class="t-sub">' + esc(o.telefone || '') + (l.ja ? ' · <span class="badge">já cadastrado</span>' : '') + '</div></td>' +
            '<td>' + (ok ? esc(o.email) + (o.repetido ? '<br><span class="badge b-warn">e-mail repetido</span>' : '') : '<span class="badge b-bad">' + (o.email ? 'e-mail inválido: ' + esc(o.email) : 'sem e-mail') + '</span>') + '</td><td>' + esc(o.cargo || '—') + '<div class="t-sub">' + esc(o.setor || '') + '</div></td>' +
            '<td>' + (l.ja ? '<span class="badge">N' + V.PAPEIS[l.ja.papel].nivel + ' · ' + esc(V.PAPEIS[l.ja.papel].nome) + '</span>' : '<select class="input" data-papel="' + l.i + '" style="min-width:150px">' + papeis.map(function (k) { return '<option value="' + k + '"' + (k === l.papel ? ' selected' : '') + '>N' + V.PAPEIS[k].nivel + ' · ' + esc(V.PAPEIS[k].nome) + '</option>'; }).join('') + '</select>') + '</td></tr>';
        }).join('') + '</tbody></table></div>',
      rodape: '<button class="btn" data-c>Cancelar</button><button class="btn primary" data-ok>' + ic('check') + 'Importar selecionados</button>',
      aoAbrir: function (el, fechar) {
        el.querySelector('[data-c]').onclick = fechar;
        el.querySelector('[data-todos]').onchange = function () { var v = this.checked; V.$$('[data-sel]', el).forEach(function (c) { c.checked = v; }); };
        el.querySelector('[data-ok]').onclick = function () {
          var criados = 0, atual = 0;
          linhas.forEach(function (l) {
            if (!el.querySelector('[data-sel="' + l.i + '"]').checked) return;
            var o = l.o;
            if (o.setor && (V.S.org.setores || []).indexOf(o.setor) < 0) { V.S.org.setores = V.S.org.setores || []; V.S.org.setores.push(o.setor); }
            if (l.ja) { ['telefone', 'cargo', 'setor'].forEach(function (k) { if (o[k]) l.ja[k] = o[k]; }); if (!l.ja.email && emailValido(o.email)) l.ja.email = o.email; atual++; return; }
            var sel = el.querySelector('[data-papel="' + l.i + '"]');
            V.S.usuarios.push({ id: V.uid(), nome: o.nome, email: emailValido(o.email) ? o.email : '', telefone: o.telefone || '', cargo: o.cargo || '', setor: o.setor || '',
              papel: sel ? sel.value : 'coordenador', chefeId: V.eu.id, cor: V.cores[V.S.usuarios.length % V.cores.length], ativo: true, criadoEm: new Date().toISOString(),
              origem: 'planilha', convite: { status: 'pendente' } });
            criados++;
          });
          V.salvar(); V.registrar('Membros importados da planilha', criados + ' novo(s), ' + atual + ' atualizado(s)');
          fechar(); V.toast(criados + ' membro(s) importado(s). Nenhum e-mail foi enviado.');
          location.hash = '#/equipe?aba=membros'; V.rota();
        };
      } });
  }

  /* ---------- convites ---------- */
  function textoConvite(u, senha, validade) {
    var url = location.origin + location.pathname;
    return 'Olá, ' + u.nome.split(' ')[0] + '!\n\n' +
      'Você foi cadastrado(a) no VISION — Gestão Estratégica' + (V.S.org.nome ? ' do ' + V.S.org.nome : '') + ', a plataforma de projetos, ações e reuniões da instituição.\n\n' +
      'Endereço de acesso: ' + url + '\n' +
      'Usuário: ' + u.nome + ' (escolha seu nome na tela de entrada)\n' +
      'Senha provisória: ' + senha + '\n' +
      'Validade da senha provisória: até ' + V.dataHora(validade) + '\n\n' +
      'No primeiro acesso você fará o seu credenciamento: foto de perfil, senha definitiva, e-mail e telefone. A senha provisória deixa de valer assim que você criar a sua.\n\n' +
      'Por segurança: não repasse esta senha a ninguém e apague este e-mail depois do primeiro acesso. Se não reconhece este cadastro, avise ' + (V.eu.email || 'o diretor responsável') + '.\n\n' +
      'Atenciosamente,\n' + V.eu.nome + (V.eu.cargo ? ' — ' + V.eu.cargo : '');
  }

  /* gera nova senha provisória para cada pessoa e envia o convite. Só roda quando um diretor manda. */
  M.enviarConvites = function (ids) {
    var alvos = ids.map(V.usuario).filter(function (u) { return u && u.ativo !== false && emailValido(u.email) && u.id !== V.eu.id; });
    if (!alvos.length) { V.toast('Nenhuma pessoa selecionada com e-mail válido.'); return Promise.resolve(); }
    var rep = alvos.filter(function (u) { return V.S.usuarios.some(function (x) { return x.id !== u.id && x.ativo !== false && x.email && x.email.toLowerCase() === u.email.toLowerCase(); }); });
    if (rep.length) { V.toast('E-mail compartilhado por mais de uma pessoa (' + rep.map(function (u) { return u.nome; }).join(', ') + '). Corrija antes: uma veria a senha da outra.'); return Promise.resolve(); }
    if (!V.AUTO.configurado()) { V.toast('Configure o envio de e-mails em Configurações › E-mails e cobranças antes de enviar convites.'); return Promise.resolve(); }
    return V.confirmar('Enviar convite com senha provisória para ' + alvos.length + ' pessoa(s)? Cada uma recebe uma senha nova (válida por ' + DIAS_VALIDADE + ' dias); senhas provisórias anteriores deixam de valer.', 'Enviar convites').then(function (ok) {
      if (!ok) return;
      var enviados = 0, falhas = [];
      V.toast('Enviando ' + alvos.length + ' convite(s)…');
      return alvos.reduce(function (p, u) {
        return p.then(function () {
          var senha = M.gerarSenha(), validade = new Date(Date.now() + DIAS_VALIDADE * 864e5).toISOString();
          var antes = { senhaHash: u.senhaHash, sal: u.sal };
          return V.definirSenha(u, senha).then(function () {
            return V.AUTO.enviar({ tipo: 'convite', para: u.email, assunto: '[VISION] Seu acesso — senha provisória e credenciamento', corpo: textoConvite(u, senha, validade) });
          }).then(function () {
            u.senhaProvisoria = true; u.provisoriaAte = validade; u.credenciadoEm = null;
            u.convite = { status: 'enviado', enviadoEm: new Date().toISOString(), porId: V.eu.id, envios: ((u.convite && u.convite.envios) || 0) + 1 };
            enviados++;
          }).catch(function (e) {
            if (antes.senhaHash) { u.senhaHash = antes.senhaHash; u.sal = antes.sal; } else { delete u.senhaHash; delete u.sal; }
            u.convite = Object.assign({}, u.convite, { falha: e.message, falhaEm: new Date().toISOString() });
            falhas.push(u.nome + ': ' + e.message);
          });
        });
      }, Promise.resolve()).then(function () {
        V.salvar(); V.registrar('Convites de acesso enviados', enviados + ' enviado(s)' + (falhas.length ? ', ' + falhas.length + ' falha(s)' : ''));
        if (falhas.length) V.janela({ titulo: 'Convites: ' + enviados + ' enviado(s), ' + falhas.length + ' falha(s)', corpo: '<ul>' + falhas.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>', rodape: '<button class="btn primary" data-c>Ok</button>', aoAbrir: function (el, f) { el.querySelector('[data-c]').onclick = f; } });
        else V.toast(enviados + ' convite(s) enviado(s).');
        V.rota();
      });
    });
  };

  /* ---------- aba Membros (Equipe) ---------- */
  M.tela = function (c) {
    var filtro = 'todos';
    var us = function () { return V.S.usuarios.filter(function (u) { return u.ativo !== false && u.id !== V.eu.id; }); };
    function desenhar() {
      var lista = us(), cont = {};
      lista.forEach(function (u) { var s = M.situacao(u).id; cont[s] = (cont[s] || 0) + 1; });
      var vis = lista.filter(function (u) { var s = M.situacao(u).id; return filtro === 'todos' || s === filtro || (filtro === 'pendente' && s === 'falha'); });
      var chip = function (id, nome) { return '<button class="chip" data-fil="' + id + '" aria-pressed="' + (filtro === id) + '">' + nome + ' <b>' + (id === 'todos' ? lista.length : (cont[id] || 0) + (id === 'pendente' ? (cont.falha || 0) : 0)) + '</b></button>'; };
      c.innerHTML = '<p class="page-intro">Cadastre os membros pela planilha, dispare os convites com senha provisória quando quiser e acompanhe quem já fez o credenciamento (foto, senha definitiva e dados pessoais).</p>' +
        '<div class="row" style="margin-bottom:12px;gap:8px;flex-wrap:wrap"><div class="chips">' + chip('todos', 'Todos') + chip('pendente', 'Sem convite') + chip('convidado', 'Aguardando') + chip('expirado', 'Expirados') + chip('credenciado', 'Credenciados') + '</div><span class="spacer"></span>' +
        '<button class="btn" data-imp>' + ic('upload') + 'Importar planilha</button><button class="btn primary" data-env disabled>' + ic('email') + 'Enviar convites</button></div>' +
        (V.AUTO.configurado() ? '' : '<div class="notice warn" style="margin-bottom:12px">' + ic('alerta') + '<div>O envio de e-mails ainda não está configurado. Os convites só podem ser disparados depois de configurar em <a href="#/config/cobranca">Configurações › E-mails e cobranças</a>.</div></div>') +
        '<div class="table-wrap"><table class="tb"><thead><tr><th><input type="checkbox" data-todos aria-label="Marcar todos"></th><th>Pessoa</th><th>Contato</th><th>Nível</th><th>Credenciamento</th></tr></thead><tbody>' +
        (vis.length ? vis.map(function (u) {
          var s = M.situacao(u), ok = emailValido(u.email);
          var det = s.id === 'convidado' ? 'enviado ' + V.dataHora(u.convite && u.convite.enviadoEm) + ' · vale até ' + V.dataHora(u.provisoriaAte) : s.id === 'expirado' ? 'venceu em ' + V.dataHora(u.provisoriaAte) : s.id === 'credenciado' && u.credenciadoEm ? 'em ' + V.dataHora(u.credenciadoEm) : s.id === 'falha' ? esc((u.convite.falha || '').slice(0, 80)) : '';
          return '<tr data-user="' + u.id + '"><td data-nao><input type="checkbox" data-sel="' + u.id + '"' + (ok ? '' : ' disabled title="Sem e-mail válido"') + '></td>' +
            '<td><div class="row" style="flex-wrap:nowrap">' + V.avatar(u.id, 'sm') + '<div><div class="t-title">' + esc(u.nome) + '</div><div class="t-sub">' + esc(u.cargo || '') + (u.setor ? ' · ' + esc(u.setor) : '') + '</div></div></div></td>' +
            '<td>' + (ok ? esc(u.email) : '<span class="badge b-bad">sem e-mail</span>') + '<div class="t-sub">' + esc(u.telefone || '') + '</div></td>' +
            '<td><span class="badge">N' + V.PAPEIS[u.papel].nivel + ' · ' + esc(V.PAPEIS[u.papel].nome) + '</span></td>' +
            '<td><span class="badge ' + s.cls + '">' + s.nome + '</span><div class="t-sub">' + det + '</div></td></tr>';
        }).join('') : '<tr><td colspan="5"><div class="empty">Ninguém nesta situação.</div></td></tr>') + '</tbody></table></div>';
      var env = c.querySelector('[data-env]');
      var marcados = function () { return V.$$('[data-sel]:checked', c).map(function (x) { return x.dataset.sel; }); };
      var atual = function () { var n = marcados().length; env.disabled = !n; env.innerHTML = ic('email') + 'Enviar convites' + (n ? ' (' + n + ')' : ''); };
      V.$$('[data-sel]', c).forEach(function (x) { x.onchange = atual; });
      c.querySelector('[data-todos]').onchange = function () { var v = this.checked; V.$$('[data-sel]:not(:disabled)', c).forEach(function (x) { x.checked = v; }); atual(); };
      V.$$('[data-fil]', c).forEach(function (b) { b.onclick = function () { filtro = b.dataset.fil; desenhar(); }; });
      V.$$('[data-nao]', c).forEach(function (td) { td.onclick = function (e) { e.stopPropagation(); }; });
      V.$$('tr[data-user]', c).forEach(function (r) { r.onclick = function () { V.telas.formUsuario(r.dataset.user); }; });
      c.querySelector('[data-imp]').onclick = M.importar;
      env.onclick = function () { M.enviarConvites(marcados()); };
    }
    desenhar();
  };

  /* ---------- foto de perfil: recorta quadrada e reduz para 192 px ---------- */
  M.lerFoto = function (file) {
    if (!/^image\//.test(file.type)) return Promise.reject(new Error('Escolha uma imagem (JPG ou PNG).'));
    if (file.size > 12 * 1048576) return Promise.reject(new Error('Imagem muito grande (máx. 12 MB).'));
    return V.lerArquivo(file).then(function (url) {
      return new Promise(function (ok, erro) {
        var img = new Image(); img.onerror = function () { erro(new Error('Não consegui abrir a imagem.')); };
        img.onload = function () {
          var lado = Math.min(img.width, img.height), T = 192, cv = document.createElement('canvas'); cv.width = cv.height = T;
          var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, T, T);
          g.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, T, T);
          ok(cv.toDataURL('image/jpeg', 0.85));
        };
        img.src = url;
      });
    });
  };
  /* bloco reutilizável: foto + botões trocar/remover */
  M.campoFoto = function (alvo, u, aoMudar) {
    function desenhar() {
      alvo.innerHTML = '<div class="foto-perfil">' + (u.foto ? '<img src="' + esc(u.foto) + '" alt="Foto de ' + esc(u.nome) + '">' : '<span class="foto-vazia" style="background:' + esc(u.cor || '#164C72') + '">' + esc(V.iniciais(u.nome)) + '</span>') + '</div>' +
        '<div class="grid" style="gap:6px"><label class="btn">' + ic('upload') + (u.foto ? 'Trocar foto' : 'Enviar foto') + '<input type="file" accept="image/*" data-foto hidden></label>' +
        (u.foto ? '<button class="btn ghost" type="button" data-sem-foto>' + ic('lixo') + 'Remover</button>' : '') + '<small class="muted">Rosto centralizado, fundo neutro.</small></div>';
      alvo.querySelector('[data-foto]').onchange = function () { var f = this.files[0]; if (!f) return; M.lerFoto(f).then(function (d) { u.foto = d; desenhar(); if (aoMudar) aoMudar(); }).catch(function (e) { V.toast(e.message); }); };
      var r = alvo.querySelector('[data-sem-foto]'); if (r) r.onclick = function () { u.foto = null; desenhar(); if (aoMudar) aoMudar(); };
    }
    alvo.classList.add('foto-campo'); desenhar();
  };

  /* ---------- credenciamento obrigatório no primeiro acesso ---------- */
  M.credenciamento = function (u, senhaAtual, concluir, sair) {
    var app = V.$('#app'), rascunho = { nome: u.nome, cor: u.cor, foto: u.foto || null };
    app.innerHTML = '<div class="login intro"><div class="login-card" style="width:min(100%,620px)">' +
      '<form class="card login-form" data-f><h2 style="margin:0">' + ic('escudo') + 'Credenciamento</h2>' +
      '<p class="muted" style="margin:0">Bem-vindo(a), <b>' + esc(u.nome.split(' ')[0]) + '</b>. Antes de entrar, complete seu cadastro e troque a senha provisória por uma senha só sua.</p>' +
      '<div class="row" data-foto-c style="gap:16px;align-items:center"></div>' +
      '<div class="grid g2"><label class="field"><span>Nome completo *</span><input class="input" name="nome" value="' + esc(u.nome) + '" required></label>' +
      '<label class="field"><span>E-mail *</span><input class="input" type="email" name="email" value="' + esc(u.email || '') + '" required></label>' +
      '<label class="field"><span>Celular / WhatsApp</span><input class="input" name="telefone" value="' + esc(u.telefone || '') + '" placeholder="(74) 99999-9999"></label>' +
      '<label class="field"><span>Cargo</span><input class="input" name="cargo" value="' + esc(u.cargo || '') + '"></label>' +
      '<label class="field"><span>Setor / centro de custo</span><input class="input" value="' + esc(u.setor || '—') + '" disabled></label>' +
      '<label class="field"><span>Nível de acesso</span><input class="input" value="N' + V.PAPEIS[u.papel].nivel + ' · ' + esc(V.PAPEIS[u.papel].nome) + '" disabled></label></div>' +
      '<h3 style="margin:6px 0 0;font-size:16px">Senha definitiva</h3><div class="grid g2"><label class="field"><span>Nova senha *</span><input class="input" type="password" name="nova" autocomplete="new-password" required></label>' +
      '<label class="field"><span>Repita a nova senha *</span><input class="input" type="password" name="conf" autocomplete="new-password" required></label></div><small class="muted">' + esc(V.REGRA_SENHA) + ' Não use a senha provisória.</small>' +
      '<label class="row" style="gap:8px;flex-wrap:nowrap;align-items:flex-start"><input type="checkbox" name="ciente" required style="margin-top:3px"><span>Li o <a href="#" data-aviso>aviso de privacidade</a> e entendo que meus dados (nome, contato, foto e atividades no sistema) são usados para a gestão de projetos e ações da instituição.</span></label>' +
      '<div class="row end" style="gap:8px"><button class="btn" type="button" data-sair>' + ic('sair') + 'Sair</button><button class="btn primary" type="submit">' + ic('check') + 'Concluir credenciamento</button></div></form></div></div>';
    M.campoFoto(V.$('[data-foto-c]'), rascunho);
    V.$('[data-sair]').onclick = sair;
    V.$('[data-aviso]').onclick = function (e) { e.preventDefault(); V.janela({ titulo: 'Aviso de privacidade', largo: true, corpo: '<div class="doc">' + V.md(V.LGPD.textoAviso()) + '</div>', rodape: '<button class="btn primary" data-c>Fechar</button>', aoAbrir: function (el, f) { el.querySelector('[data-c]').onclick = f; } }); };
    var f = V.$('[data-f]');
    f.onsubmit = function (e) {
      e.preventDefault(); var d = new FormData(f), nova = String(d.get('nova')), email = String(d.get('email')).trim().toLowerCase();
      if (!String(d.get('nome')).trim()) { V.toast('Informe o nome.'); return; }
      if (!emailValido(email)) { V.toast('Informe um e-mail válido.'); return; }
      if (nova !== String(d.get('conf'))) { V.toast('As duas senhas não conferem.'); return; }
      if (!V.senhaForte(nova)) { V.toast(V.REGRA_SENHA); return; }
      if (nova === senhaAtual) { V.toast('A nova senha precisa ser diferente da provisória.'); return; }
      var btn = f.querySelector('[type=submit]'); btn.disabled = true;
      var aplicar = function () {
        u.nome = String(d.get('nome')).trim(); u.email = email; u.telefone = String(d.get('telefone')).trim(); u.cargo = String(d.get('cargo')).trim(); u.foto = rascunho.foto;
        u.senhaProvisoria = false; u.provisoriaAte = null; u.credenciadoEm = new Date().toISOString();
        u.convite = Object.assign({}, u.convite, { status: 'credenciado' });
        u.lgpdCiencia = { versao: V.LGPD.cfg().versaoAviso, em: new Date().toISOString() };
        V.salvar(); V.registrar('Credenciamento concluído', u.nome); V.toast('Credenciamento concluído. Bem-vindo(a)!'); concluir(u);
      };
      if (V.SRV && V.SRV.ativo) V.SRV.trocarSenha(senhaAtual, nova).then(aplicar).catch(function (er) { btn.disabled = false; V.toast(er.message); });
      else V.definirSenha(u, nova).then(aplicar);
    };
  };
})();

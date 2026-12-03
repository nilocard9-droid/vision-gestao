/* VISION — modo servidor (rede do hospital).
   Quando o app é aberto pelo endereço do servidor (http/https), os dados passam a ficar no servidor:
   login conferido lá, regras de acesso aplicadas lá, mudanças sincronizadas entre os computadores,
   anexos guardados lá e as chamadas de IA/e-mail saem pelo servidor (as chaves nunca chegam ao navegador).
   Aberto como arquivo (file://) ou na demonstração, o app continua funcionando só neste computador. */
(function () {
  'use strict';
  var V = window.V;
  var SRV = V.SRV = { ativo: false, token: null, versao: 0, vazio: false, snap: {} };
  var COLS = ['usuarios', 'projetos', 'tarefas', 'reunioes', 'conversas', 'log'];
  var UNICOS = ['org', 'config'];
  var ALVOS = { anthropic: 'https://api.anthropic.com', openai: 'https://api.openai.com', gemini: 'https://generativelanguage.googleapis.com', emailjs: 'https://api.emailjs.com' };
  try { SRV.token = sessionStorage.getItem('vision-token'); } catch (e) { /* ok */ }

  if (!/^https?:$/.test(location.protocol) || V.modoDemo) return; // arquivo local ou demonstração: modo local

  /* todas as chamadas para /api levam o token; chamadas para IA/e-mail são desviadas para o servidor */
  var fetchOriginal = window.fetch.bind(window);
  window.fetch = function (url, op) {
    op = Object.assign({}, op || {});
    var u = typeof url === 'string' ? url : (url && url.url) || '';
    if (SRV.ativo) {
      Object.keys(ALVOS).forEach(function (prov) {
        if (u.indexOf(ALVOS[prov]) === 0) {
          u = '/api/proxy/' + prov + u.slice(ALVOS[prov].length);
          var h = Object.assign({}, op.headers || {}); delete h['x-api-key']; delete h.authorization; delete h['x-goog-api-key']; op.headers = h;
        }
      });
    }
    if (u.indexOf('/api/') === 0 && SRV.token) op.headers = Object.assign({}, op.headers || {}, { 'x-vision-token': SRV.token });
    return fetchOriginal(u || url, op).then(function (r) {
      if (r.status === 401 && u.indexOf('/api/') === 0 && u.indexOf('/api/login') < 0 && SRV.token) sessaoExpirou();
      return r;
    });
  };
  function api(caminho, op) {
    return fetch(caminho, op).then(function (r) { return r.text().then(function (t) { var j = {}; try { j = JSON.parse(t || '{}'); } catch (e) { /* texto */ } if (!r.ok) { var er = new Error(j.erro || (j.error && j.error.message) || ('Erro ' + r.status)); er.status = r.status; throw er; } return j; }); });
  }
  function postar(caminho, corpo) { return api(caminho, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo || {}) }); }
  function guardarToken(t) { SRV.token = t; try { if (t) sessionStorage.setItem('vision-token', t); else sessionStorage.removeItem('vision-token'); } catch (e) { /* ok */ } }
  function sessaoExpirou() {
    if (SRV.expirando) return; SRV.expirando = true; guardarToken(null);
    try { sessionStorage.removeItem('vision-sessao'); } catch (e) { /* ok */ }
    alert('Sua sessão expirou por segurança. Entre novamente.'); location.hash = ''; location.reload();
  }

  /* ----- estado ----- */
  function fotografar() {
    SRV.snap = {};
    COLS.forEach(function (c) { (V.S[c] || []).forEach(function (d) { SRV.snap[c + '|' + d.id] = JSON.stringify(d); }); });
    UNICOS.forEach(function (c) { SRV.snap[c + '|principal'] = JSON.stringify(V.S[c] || {}); });
  }
  function aplicarEstado(e) {
    var base = V.estadoVazio();
    V.S = Object.assign(base, e);
    V.S.config = Object.assign(base.config, e.config || {});
    V.S.config.ia = Object.assign(V.estadoVazio().config.ia, (e.config || {}).ia || {});
    fotografar();
  }
  SRV.carregarCompleto = function () {
    return api('/api/estado').then(function (j) {
      aplicarEstado(j.estado); SRV.versao = j.versao; SRV.euId = j.eu; if (V.eu) V.eu = V.usuario(V.eu.id) || V.eu; // não ficar com o objeto antigo
      try { sessionStorage.setItem('vision-sessao', j.eu); } catch (e) { /* ok */ }
      iniciarSincronia(); return V.S;
    });
  };
  var carregarLocal = V.carregar;
  V.carregar = function () {
    return fetchOriginal('/api/ping', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (p) {
      if (!p || !p.vision) { SRV.ativo = false; return carregarLocal(); } // não há servidor: modo local
      SRV.ativo = true; SRV.vazio = p.vazio; V.SERVIDOR = true;
      if (SRV.token) return SRV.carregarCompleto().catch(function () { guardarToken(null); return publico(); });
      return publico();
    });
  };
  function publico() {
    try { sessionStorage.removeItem('vision-sessao'); } catch (e) { /* ok */ }
    return api('/api/publico').then(function (j) {
      SRV.vazio = j.vazio; var e = V.estadoVazio(); e.org = Object.assign(e.org, j.org || {}); e.usuarios = j.usuarios || []; V.S = e; return V.S;
    });
  }

  /* login: a senha é conferida no servidor */
  var conferirLocal = V.conferirSenha;
  V.conferirSenha = function (u, senha) {
    if (!SRV.ativo) return conferirLocal(u, senha);
    return postar('/api/login', { id: u.id, senha: senha }).then(function (j) { guardarToken(j.token); return SRV.carregarCompleto().then(function () { return true; }); })
      .catch(function (e) { if (e.status === 423 || e.status === 410) V.erroLogin = e.message; return false; });
  };
  /* primeiro acesso: cria o administrador no servidor */
  SRV.cadastrar = function (d) { return postar('/api/cadastro', d).then(function (j) { return publico().then(function () { return j; }); }); };
  SRV.setup = function (u) {
    return postar('/api/setup', { org: V.S.org, config: V.S.config, usuario: u }).then(function (j) { guardarToken(j.token); return SRV.carregarCompleto(); });
  };
  SRV.trocarSenha = function (atual, nova) { return postar('/api/senha', { atual: atual, nova: nova }); };
  SRV.sair = function () { var t = SRV.token; guardarToken(null); pararSincronia(); if (t) fetchOriginal('/api/sair', { method: 'POST', headers: { 'x-vision-token': t } }).catch(function () { /* ok */ }); };
  SRV.trava = function (chave) { return postar('/api/trava/' + encodeURIComponent(chave), {}).then(function (j) { return !!j.ok; }, function () { return false; }); };
  SRV.importar = function (backup) { return postar('/api/importar', backup); };
  SRV.auditoria = function (filtro) { return api('/api/auditoria?' + new URLSearchParams(filtro || {}).toString()); };
  SRV.titular = function (uid) { return api('/api/titular/' + encodeURIComponent(uid)); };

  /* ----- gravação: envia só o que mudou ----- */
  var salvarLocal = V.salvar, enviando = false, pendente = false;
  function mudancas() {
    var out = [], vistos = {};
    COLS.forEach(function (c) {
      (V.S[c] || []).forEach(function (d) { var k = c + '|' + d.id, j = JSON.stringify(d); vistos[k] = 1; if (SRV.snap[k] !== j) out.push({ col: c, id: d.id, dados: d }); });
    });
    Object.keys(SRV.snap).forEach(function (k) { var p = k.split('|'); if (COLS.indexOf(p[0]) >= 0 && !vistos[k]) out.push({ col: p[0], id: p[1], dados: null }); });
    UNICOS.forEach(function (c) { if (!(V.ehAdmin() || c === 'config')) return; /* config: o servidor só aceita o que cada nível pode mudar */ var j = JSON.stringify(V.S[c] || {}); if (SRV.snap[c + '|principal'] !== j) out.push({ col: c, id: 'principal', dados: V.S[c] }); });
    return out;
  }
  function enviar() {
    if (!SRV.ativo || !SRV.token) return;
    if (enviando) { pendente = true; return; }
    var m = mudancas(); if (!m.length) return;
    enviando = true;
    m.forEach(function (x) { SRV.snap[x.col + '|' + x.id] = x.dados == null ? undefined : JSON.stringify(x.dados); if (x.dados == null) delete SRV.snap[x.col + '|' + x.id]; });
    postar('/api/salvar', { mudancas: m }).then(function (r) {
      SRV.versao = Math.max(SRV.versao, r.versao || 0);
      (r.aceitos || []).forEach(function (a) { if (a.dados) aplicarDoc(a.col, a.id, a.dados); });
      if ((r.rejeitados || []).length) { V.toast('Não salvo: ' + r.rejeitados[0].motivo + '. Recarregando os dados do servidor.'); return SRV.carregarCompleto().then(function () { V.rota(); }); }
    }).catch(function (e) {
      m.forEach(function (x) { delete SRV.snap[x.col + '|' + x.id]; }); // tenta de novo na próxima gravação
      if (e.status !== 401) V.toast('Sem conexão com o servidor do VISION. As mudanças serão reenviadas.');
    }).then(function () { enviando = false; if (pendente) { pendente = false; enviar(); } });
  }
  var timerSalvar;
  V.salvar = function () { if (!SRV.ativo) return salvarLocal(); clearTimeout(timerSalvar); timerSalvar = setTimeout(enviar, 300); };

  /* ----- sincronização: busca o que outros computadores mudaram ----- */
  function aplicarDoc(col, id, dados) {
    if (UNICOS.indexOf(col) >= 0) { if (dados) { V.S[col] = dados; SRV.snap[col + '|principal'] = JSON.stringify(dados); } return; }
    var arr = V.S[col] = V.S[col] || [], i = arr.findIndex(function (x) { return x.id === id; });
    if (dados) { if (i >= 0) { Object.keys(arr[i]).forEach(function (k) { delete arr[i][k]; }); Object.assign(arr[i], dados); } else arr.push(dados); SRV.snap[col + '|' + id] = JSON.stringify(dados); }
    else { if (i >= 0) arr.splice(i, 1); delete SRV.snap[col + '|' + id]; }
  }
  var timerSinc = null;
  function sincronizar() {
    if (!SRV.token || enviando || mudancas().length) return;
    api('/api/mudancas?desde=' + SRV.versao).then(function (r) {
      if (!r.docs || !r.docs.length) { SRV.versao = r.versao; return; }
      r.docs.forEach(function (d) { aplicarDoc(d.col, d.id, d.dados); }); SRV.versao = r.versao;
      if (V.eu) { var eu = V.usuario(V.eu.id); if (eu) V.eu = eu; }
      var ocupado = document.querySelector('#modal-root .sheet-root') || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
      if (!ocupado && V.eu) V.rota(); else SRV.redesenharDepois = true;
    }).catch(function () { /* tenta de novo */ });
  }
  SRV.sincronizarJa = function () { if (SRV.ativo && SRV.token) sincronizar(); }; // celular voltou para o app: busca na hora
  function iniciarSincronia() { if (!timerSinc) timerSinc = setInterval(function () { sincronizar(); if (SRV.redesenharDepois && !document.querySelector('#modal-root .sheet-root')) { SRV.redesenharDepois = false; if (V.eu) V.rota(); } }, 5000); }
  function pararSincronia() { clearInterval(timerSinc); timerSinc = null; }

  /* ----- anexos e áudios no servidor (atalhos de pasta do PC continuam locais) ----- */
  var arqLocal = V.arq;
  V.arq = {
    salvar: function (id, blob) { if (!SRV.ativo || /^pasta-ia-/.test(id)) return arqLocal.salvar(id, blob); return fetch('/api/arquivo/' + encodeURIComponent(id), { method: 'PUT', headers: { 'content-type': blob.type || 'application/octet-stream' }, body: blob }).then(function (r) { if (!r.ok) throw new Error('Falha ao enviar o arquivo (' + r.status + ')'); }); },
    ler: function (id) { if (!SRV.ativo || /^pasta-ia-/.test(id)) return arqLocal.ler(id); return fetch('/api/arquivo/' + encodeURIComponent(id)).then(function (r) { return r.ok ? r.blob() : null; }); },
    apagar: function (id) { if (!SRV.ativo || /^pasta-ia-/.test(id)) return arqLocal.apagar(id); return fetch('/api/arquivo/' + encodeURIComponent(id), { method: 'DELETE' }); },
    todos: function () { return SRV.ativo ? Promise.resolve({}) : arqLocal.todos(); }
  };

  /* ----- fim de sessão por inatividade (30 min) ----- */
  var ultimoUso = Date.now();
  ['click', 'keydown', 'mousemove', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, function () { ultimoUso = Date.now(); }, { passive: true }); });
  setInterval(function () { if (SRV.ativo && SRV.token && Date.now() - ultimoUso > 30 * 60e3) sessaoExpirou(); }, 60e3);
})();

/* VISION — núcleo: utilidades, ícones, banco local (IndexedDB), sessão, permissões, markdown, janelas. */
(function () {
  'use strict';
  var V = window.V = {};

  /* ---------- utilidades ---------- */
  V.uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); };
  V.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  V.$ = function (sel, root) { return (root || document).querySelector(sel); };
  V.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  V.hoje = function () { var d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  V.iso = function (d) { d = d ? new Date(d) : new Date(); var z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); };
  V.data = function (s) { if (!s) return '—'; var d = new Date(s.length <= 10 ? s + 'T00:00:00' : s); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).replace('.', ''); };
  V.dataHora = function (s) { if (!s) return '—'; var d = new Date(s); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
  V.dataValida = function (s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || '') && +s.slice(0, 4) >= 2000 && +s.slice(0, 4) <= 2100 && !isNaN(new Date(s + 'T00:00:00')); };
  V.diasAte = function (s) { if (!s) return null; var d = new Date(s + 'T00:00:00'); return Math.round((d - V.hoje()) / 86400000); };
  V.diasDesde = function (s) { if (!s) return null; return Math.floor((Date.now() - new Date(s).getTime()) / 86400000); };
  V.iniciais = function (n) { var p = String(n || '?').trim().split(/\s+/); return ((p[0] || '')[0] + ((p.length > 1 ? p[p.length - 1][0] : '') || '')).toUpperCase(); };
  V.tamanho = function (b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; };
  V.debounce = function (fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; };
  V.baixar = function (nome, conteudo, tipo) {
    var blob = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo || 'text/plain;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  V.lerArquivo = function (file, modo) {
    return new Promise(function (ok, erro) {
      var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { erro(r.error); };
      if (modo === 'texto') r.readAsText(file); else if (modo === 'buffer') r.readAsArrayBuffer(file); else r.readAsDataURL(file);
    });
  };
  V.carregarScript = (function () {
    var cache = {};
    return function (url) {
      if (!cache[url]) cache[url] = new Promise(function (ok, erro) {
        var s = document.createElement('script'); s.src = url; s.onload = ok;
        s.onerror = function () { delete cache[url]; erro(new Error('Não foi possível carregar ' + url.split('/').pop() + ' (verifique a internet).')); };
        document.head.appendChild(s);
      });
      return cache[url];
    };
  })();
  V.cores = ['#164C72', '#B88A4A', '#2F8A5F', '#7A4E9C', '#C2553A', '#2C8C9E', '#8C6431', '#4F6E8F', '#A23E6C', '#5E7D2E'];

  /* ---------- ícones (traço fino, mesma linguagem do Escores) ---------- */
  var P = {
    painel: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    tarefas: '<path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>',
    projetos: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M3 10h18"/>',
    equipe: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c.7-3.2 3.1-5 6-5s5.3 1.8 6 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14.2c2.3.2 3.9 1.6 4.5 4"/>',
    reuniao: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/><path d="M8.5 21h7"/>',
    sino: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Z"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/>',
    ia: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z"/><path d="M5 3.5l.6 1.4L7 5.5l-1.4.6L5 7.5l-.6-1.4L3 5.5l1.4-.6Z"/>',
    config: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
    sair: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5"/><path d="M5 12h11"/>',
    mais: '<path d="M12 5v14M5 12h14"/>',
    busca: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    clipe: '<path d="M20.5 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/>',
    enviar: '<path d="M21 3 10.5 13.5"/><path d="M21 3l-6.5 18-4-7.5L3 9.5Z"/>',
    upload: '<path d="M12 20V9"/><path d="m7 13.5 5-5 5 5"/><path d="M4.5 4h15"/>',
    baixar: '<path d="M12 4v11"/><path d="m7 10.5 5 5 5-5"/><path d="M4.5 20h15"/>',
    subir: '<path d="M12 20V9"/><path d="m7 13.5 5-5 5 5"/><path d="M4.5 4h15"/>',
    arquivo: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/>',
    grafico: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    fluxo: '<rect x="8.5" y="2.5" width="7" height="5" rx="1"/><rect x="2.5" y="16.5" width="7" height="5" rx="1"/><rect x="14.5" y="16.5" width="7" height="5" rx="1"/><path d="M12 7.5v4.5M6 16.5V12h12v4.5"/>',
    email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
    lixo: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
    editar: '<path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    seta: '<path d="m9 6 6 6-6 6"/>',
    retorno: '<path d="M19.5 12H5"/><path d="m11 5.5-6.5 6.5 6.5 6.5"/>',
    voltar: '<path d="m15 6-6 6 6 6"/>',
    alerta: '<path d="M12 3.5 2.5 20h19Z"/><path d="M12 10v4.5M12 17.5v.1"/>',
    sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    lua: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/>',
    kanban: '<rect x="3" y="3.5" width="5" height="17" rx="1.5"/><rect x="9.5" y="3.5" width="5" height="11" rx="1.5"/><rect x="16" y="3.5" width="5" height="14" rx="1.5"/>',
    lista: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    gantt: '<path d="M3 4v16h18"/><path d="M7 8h7M10 12h8M8 16h5"/>',
    play: '<path d="M7 4.5v15l12-7.5Z"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    usuario: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.2 4.1-6.5 8-6.5s7 2.3 8 6.5"/>',
    escudo: '<path d="M12 2.8 4.5 5.6v5.6c0 4.6 3.1 8.6 7.5 10 4.4-1.4 7.5-5.4 7.5-10V5.6Z"/><path d="m8.6 12.2 2.4 2.4 4.6-4.8"/>',
    alvo: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    planilha: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9h17M3.5 14.5h17M9 3.5v17"/>',
    pdf: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M8.5 13.5h7M8.5 17h5"/>',
    copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    chave: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
    atualizar: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><path d="M4 3.5V8h4.5"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M20 20.5V16h-4.5"/>',
    hierarquia: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M12 7.5v4M5 16.5V14h14v2.5M12 11.5V14"/>',
    olho: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    raio: '<path d="M13 2 4.5 13.5H12L11 22l8.5-11.5H12Z"/>'
  };
  V.ic = function (nome, cls) { return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[nome] || '') + '</svg>'; };

  /* ---------- banco local (IndexedDB) ---------- */
  /* 'vision-dados' = base de produção (zerada em 19/11/2026); a base antiga 'vision-db' (testes e demonstração) é apagada. */
  /* A demonstração usa uma base separada ('vision-demo'); a base real ('vision-dados') nunca é tocada por ela. */
  V.PUBLICO = true; // o site público (publicar/montar.js) liga isto: abre direto na demonstração, sem senha
  V.modoDemo = V.PUBLICO; try { V.modoDemo = V.PUBLICO ? sessionStorage.getItem('vision-fora-demo') !== '1' : sessionStorage.getItem('vision-modo') === 'demo'; } catch (e) { /* sem storage */ }
  var DB_NOME = V.modoDemo ? 'vision-demo' : 'vision-dados', db;
  V.DB_NOME = DB_NOME;
  try { indexedDB.deleteDatabase('vision-db'); } catch (e) { /* sem base antiga */ }
  function abrir() {
    if (db) return Promise.resolve(db);
    return new Promise(function (ok, erro) {
      var r = indexedDB.open(DB_NOME, 1);
      r.onupgradeneeded = function () { var d = r.result; d.createObjectStore('estado'); d.createObjectStore('arquivos'); };
      r.onsuccess = function () { db = r.result; ok(db); };
      r.onerror = function () { erro(r.error); };
    });
  }
  function op(store, modo, fn) {
    return abrir().then(function (d) {
      return new Promise(function (ok, erro) {
        var tx = d.transaction(store, modo), s = tx.objectStore(store), req = fn(s);
        tx.oncomplete = function () { ok(req && req.result); };
        tx.onerror = function () { erro(tx.error); };
      });
    });
  }
  V.arq = {
    salvar: function (id, blob) { return op('arquivos', 'readwrite', function (s) { return s.put(blob, id); }); },
    ler: function (id) { return op('arquivos', 'readonly', function (s) { return s.get(id); }); },
    apagar: function (id) { return op('arquivos', 'readwrite', function (s) { return s.delete(id); }); },
    todos: function () {
      return abrir().then(function (d) {
        return new Promise(function (ok) {
          var out = {}, tx = d.transaction('arquivos'), c = tx.objectStore('arquivos').openCursor();
          c.onsuccess = function () { var cur = c.result; if (cur) { out[cur.key] = cur.value; cur.continue(); } };
          tx.oncomplete = function () { ok(out); };
        });
      });
    }
  };

  function estadoVazio() {
    return {
      versao: 1,
      org: { nome: '', sigla: '', logo: null, setores: ['Diretoria', 'Assistencial', 'Administrativo', 'Qualidade', 'TI'] },
      usuarios: [], projetos: [], tarefas: [], reunioes: [], conversas: [],
      config: {
        ia: { provedor: 'anthropic', modelos: { anthropic: 'claude-opus-5-5', openai: 'gpt-4o', gemini: 'gemini-3.8-flash' }, chaves: { anthropic: '', openai: '', gemini: '' }, esforco: 'medium', fallback: true },
        transcricao: { provedor: 'auto', modeloOpenai: 'gpt-4o-transcribe', modeloLocal: 'small', revisar: true, v3: true },
        cobranca: { diasSemAtualizacao: 7, avisoDiasAntes: 3, assinatura: '' }
      },
      log: []
    };
  }
  V.S = estadoVazio();
  V.carregar = function () {
    return op('estado', 'readonly', function (s) { return s.get('principal'); }).then(function (v) {
      if (v && v.config && v.config.transcricao && !v.config.transcricao.v2) { v.config.transcricao.provedor = 'auto'; v.config.transcricao.v2 = true; } // migra para IA única
      if (v && v.config && v.config.transcricao && !v.config.transcricao.v3) { var tv = v.config.transcricao; if (!tv.modeloOpenai || tv.modeloOpenai === 'whisper-1') tv.modeloOpenai = 'gpt-4o-transcribe'; if (!tv.modeloLocal) tv.modeloLocal = 'small'; if (tv.revisar == null) tv.revisar = true; tv.v3 = true; } // transcrição mais fiel
      if (v) { var base = estadoVazio(); V.S = Object.assign(base, v); V.S.config = Object.assign(base.config, v.config || {}); V.S.config.ia = Object.assign(estadoVazio().config.ia, (v.config || {}).ia || {}); }
      return V.S;
    });
  };
  V.salvar = V.debounce(function () { op('estado', 'readwrite', function (s) { return s.put(JSON.parse(JSON.stringify(V.S)), 'principal'); }).catch(function (e) { V.toast('Erro ao salvar: ' + e.message); }); }, 250);
  V.registrar = function (acao, alvo) { V.S.log.unshift({ id: V.uid(), em: new Date().toISOString(), por: V.eu && V.eu.id, acao: acao, alvo: alvo || '' }); if (V.S.log.length > 800) V.S.log.length = 800; V.salvar(); };
  V.estadoVazio = estadoVazio;

  /* ---------- senhas (PBKDF2 no próprio navegador) ---------- */
  V.hash = function (senha, sal) {
    var enc = new TextEncoder();
    if (!(window.crypto && crypto.subtle)) { // sem WebCrypto (raro): hash simples
      var h = 0, s = sal + senha; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Promise.resolve('s' + h);
    }
    return crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']).then(function (k) {
      return crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(sal), iterations: 120000, hash: 'SHA-256' }, k, 256);
    }).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); });
  };
  V.senhaForte = function (s) { s = String(s || ''); return s.length >= 8 && /[A-Za-zÀ-ú]/.test(s) && /\d/.test(s); };
  V.REGRA_SENHA = 'Senha com pelo menos 8 caracteres, incluindo letras e números.';
  V.gerarProvisoria = function () {
    var L = 'abcdefghjkmnpqrstuvwxyz', N = '23456789', t = L + N, b = new Uint8Array(16); crypto.getRandomValues(b);
    var s = [L[b[0] % L.length], N[b[1] % N.length]]; for (var i = 2; i < 8; i++) s.push(t[b[i] % t.length]);
    for (var j = s.length - 1; j > 0; j--) { var k = b[8 + j] % (j + 1), x = s[j]; s[j] = s[k]; s[k] = x; }
    return s.join('');
  };
  V.definirSenha = function (u, senha) { u.sal = V.uid(); return V.hash(senha, u.sal).then(function (h) { u.senhaHash = h; }); };
  V.conferirSenha = function (u, senha) { if (V.PUBLICO && V.modoDemo) return Promise.resolve(true); if (!u.senhaHash) return Promise.resolve(false); if (u.senhaProvisoria && u.provisoriaAte && u.provisoriaAte < new Date().toISOString()) { V.erroLogin = 'Senha provisória vencida. Peça um novo convite ao diretor.'; return Promise.resolve(false); } return V.hash(senha, u.sal || '').then(function (h) { return h === u.senhaHash; }); };

  /* ---------- papéis e permissões ---------- */
  V.PAPEIS = {
    admin: { nivel: 4, nome: 'TI (administrador do sistema)', desc: 'Configurações, cadastros de pessoas, chave de IA, e-mail, integrações, backup e auditoria; não acessa projetos, ações nem o financeiro de outras pessoas' },
    gestor: { nivel: 3, nome: 'Direção', desc: '100% de acesso: Presidente, Superintendente, Diretor Executivo e Controladoria; cria projetos sem selo e dá o selo nos projetos dos gerentes' },
    coordenador: { nivel: 2, nome: 'Gerente', desc: 'Acesso aos seus projetos e ações; cria projetos e ações mediante o aval da direção — um selo único vale para o projeto e as suas ações; cada projeto novo precisa de novo selo' },
    colaborador: { nivel: 1, nome: 'Colaborador', desc: 'Acesso aos seus projetos e ações; não cria projetos' }
  };
  /* funções da Direção (todas com 100% de acesso) */
  V.FUNCOES_DIRECAO = ['Presidente', 'Superintendente', 'Diretor Executivo', 'Controladoria'];
  V.nivelNome = function (u) { if (!u) return ''; if (u.global && V.modoDemo) return 'Acesso global (testes)'; var p = V.PAPEIS[u.papel] || {}; return (u.papel === 'gestor' && u.funcao ? u.funcao : (p.nome || '')) + (u.papel === 'gestor' && u.ti === true ? ' + TI' : ''); };
  /* limite de atuação de cada nível (o servidor aplica as mesmas regras) */
  V.LIMITES = {
    admin: { ve: ['Configurações, cadastro de pessoas e registro de auditoria', 'Só os projetos e ações em que estiver como responsável ou participante'], faz: ['Cadastra pessoas e define o nível de acesso', 'Configura chave de IA, e-mail (SMTP), integrações, LGPD e backup', 'Instala e mantém o servidor'], nao: ['Não vê projetos, ações nem o Painel Financeiro de outras pessoas', 'Não valida projetos nem faz consideração da Direção', 'Não altera o próprio nível'] },
    gestor: { ve: ['100% de acesso — tudo de todos: projetos, ações, reuniões, Planejamento Estratégico e Painel Financeiro'], faz: ['Cria projetos sem precisar de validação', 'Dá o selo (aval único) nos projetos dos gerentes: vale para o projeto e todas as suas ações', 'Faz consideração nas ações dos outros: vai por e-mail ao responsável e ao líder do projeto', 'Edita o Planejamento Estratégico e o financeiro'], nao: ['Não altera cadastros de administradores'] },
    coordenador: { ve: ['Só os seus projetos (chefe, coordenador ou participante) e as ações deles', 'O Planejamento Estratégico (leitura)'], faz: ['Cria projetos e ações mediante o aval da Direção: um selo único vale para o projeto e as suas ações', 'Cada projeto novo precisa de um novo selo', 'Depois do selo, cria e cobra ações do projeto sem novo pedido', 'Lança medição dos KPIs pelos quais responde', 'Justifica o atraso das ações pelas quais responde'], nao: ['Não vê projetos de outras áreas', 'Não vê o Painel Financeiro', 'Não faz consideração da Direção'] },
    colaborador: { ve: ['Só os seus projetos e as suas ações'], faz: ['Atualiza o andamento e anexa evidências nas suas ações', 'Justifica o atraso das suas ações e define a nova data'], nao: ['Não cria projetos', 'Não vê ações de outras pessoas', 'Não vê o Painel Financeiro'] }
  };
  V.limiteHtml = function (papel) {
    var l = V.LIMITES[papel]; if (!l) return '';
    var bloco = function (t, cls, itens) { return '<div class="lim-b ' + cls + '"><b>' + t + '</b><ul>' + itens.map(function (x) { return '<li>' + V.esc(x) + '</li>'; }).join('') + '</ul></div>'; };
    return '<div class="lim"><div class="lim-t">' + V.ic('escudo', 'ic-sm') + 'Limite de atuação — ' + V.esc(V.PAPEIS[papel].nome) + '</div><div class="lim-g">' + bloco('Vê', 've', l.ve) + bloco('Pode', 'faz', l.faz) + bloco('Não pode', 'nao', l.nao) + '</div></div>';
  };
  V.STATUS = [
    { id: 'afazer', nome: 'A fazer', cls: 'b-info' },
    { id: 'andamento', nome: 'Em andamento', cls: 'b-gold' },
    { id: 'aguardando', nome: 'Aguardando', cls: 'b-warn' },
    { id: 'concluida', nome: 'Concluída', cls: 'b-ok' },
    { id: 'cancelada', nome: 'Cancelada', cls: '' }
  ];
  V.PRIORIDADES = [{ id: 'critica', nome: 'Crítica' }, { id: 'alta', nome: 'Alta' }, { id: 'media', nome: 'Média' }, { id: 'baixa', nome: 'Baixa' }];
  V.statusNome = function (id) { var s = V.STATUS.find(function (x) { return x.id === id; }); return s ? s.nome : id; };
  V.prioNome = function (id) { var s = V.PRIORIDADES.find(function (x) { return x.id === id; }); return s ? s.nome : id; };

  V.usuario = function (id) { return V.S.usuarios.find(function (u) { return u.id === id; }); };
  V.projeto = function (id) { return V.S.projetos.find(function (p) { return p.id === id; }); };
  V.tarefa = function (id) { return V.S.tarefas.find(function (t) { return t.id === id; }); };
  V.nome = function (id) { var u = V.usuario(id); return u ? u.nome : '—'; };
  V.ehGestor = function (u) { u = u || V.eu; return !!u && u.papel === 'gestor'; }; // Diretor: gestão (projetos, ações, financeiro, validação)
  V.podeAdministrar = function (u) { u = u || V.eu; return !!u && (u.papel === 'gestor' || u.papel === 'admin'); }; // Diretor ou TI: cadastros e configurações
  V.veTudo = function (u) { u = u || V.eu; return !!u && (u.papel === 'gestor' || u.papel === 'admin'); }; // Direção e TI veem tudo (TI sem editar a gestão)
  V.criaProjeto = function (u) { u = u || V.eu; return !!u && (u.papel === 'gestor' || u.papel === 'coordenador'); };
  V.ehAdmin = function (u) { u = u || V.eu; return !!u && (u.papel === 'admin' || (u.papel === 'gestor' && u.ti === true) || (V.modoDemo && !!u.global)); }; // acesso total: Diretor que também é TI // na demonstração, a conta de acesso global também é TI
  V.nomeNivel = function (u) { return V.nivelNome(u); };
  /* subordinados diretos e indiretos (chefe → coordenados) */
  V.subordinados = function (id) {
    var out = [], fila = [id], visto = {};
    while (fila.length) { var x = fila.shift(); V.S.usuarios.forEach(function (u) { if (u.chefeId === x && !visto[u.id]) { visto[u.id] = 1; out.push(u.id); fila.push(u.id); } }); }
    return out;
  };
  /* Acesso: diretor/administrador veem tudo. Coordenador e colaborador veem apenas os projetos em que estão
     inseridos (chefe, coordenador, participante ou responsável por alguma ação) e as tarefas desses vínculos.
     A hierarquia chefe → coordenados NÃO dá acesso a projetos alheios. */
  V.inserido = function (p, uid) { uid = uid || (V.eu && V.eu.id); return !!p && (p.chefeId === uid || p.criadorId === uid || (p.coordenadores || []).indexOf(uid) >= 0 || (p.membros || []).indexOf(uid) >= 0); };
  V.finalizado = function (p) { return !!p && (p.status === 'finalizado' || p.status === 'concluido'); };
  V.arquivada = function (t) { return !!t && V.finalizado(V.projeto(t.projetoId)); };
  /* ação terminada e guardada: sai do cronograma e da lista geral; fica só na pasta do projeto */
  V.guardada = function (t) { return !!t && t.status === 'concluida' && !!t.guardada && !!V.projeto(t.projetoId); };
  /* comArquivo = inclui projetos finalizados (só para diretores; usado na pasta de finalizados) */
  V.projetosVisiveis = function (comArquivo) {
    var eu = V.eu; if (!eu) return [];
    if (V.veTudo()) return V.S.projetos.filter(function (p) { return comArquivo || !V.finalizado(p); });
    return V.S.projetos.filter(function (p) {
      if (V.finalizado(p)) return false; // finalizados: somente diretores
      if (V.APROV && V.APROV.bloqueado(p)) return p.criadorId === eu.id; // sem selo: só quem pediu (e gestores)
      return V.inserido(p, eu.id) || V.S.tarefas.some(function (t) { return t.projetoId === p.id && (t.responsavelId === eu.id || (t.corresponsaveis || []).indexOf(eu.id) >= 0); });
    });
  };
  V.lideraProjeto = function (p) { return V.ehGestor() || (p && (p.chefeId === V.eu.id || (p.coordenadores || []).indexOf(V.eu.id) >= 0)); };
  V.tarefasVisiveis = function (comArquivo) {
    var eu = V.eu; if (!eu) return [];
    if (V.veTudo()) return V.S.tarefas.filter(function (t) { return comArquivo || !V.arquivada(t); });
    return V.S.tarefas.filter(function (t) {
      if (V.arquivada(t)) return false; // ações de projeto finalizado: somente diretores
      if (V.APROV && V.APROV.emEspera(t)) return t.criadorId === eu.id; // sem selo: só quem pediu (e gestores)
      if (t.responsavelId === eu.id || t.criadorId === eu.id || (t.corresponsaveis || []).indexOf(eu.id) >= 0) return true;
      var p = V.projeto(t.projetoId);
      return !!p && eu.papel === 'coordenador' && V.inserido(p, eu.id); // coordenador vê as tarefas dos projetos em que está inserido
    });
  };
  V.podeEditarTarefa = function (t) { var p = V.projeto(t.projetoId); return V.ehGestor() || t.criadorId === V.eu.id || (!!p && V.lideraProjeto(p)); };
  V.podeAtualizarTarefa = function (t) { return V.podeEditarTarefa(t) || t.responsavelId === V.eu.id || (t.corresponsaveis || []).indexOf(V.eu.id) >= 0; };
  V.podeCriarTarefa = function () { return !!V.eu && !(V.eu.papel === 'admin' && !V.eu.global); }; // TI: só leitura
  V.usuariosVisiveis = function () {
    if (V.podeAdministrar()) return V.S.usuarios.filter(function (u) { return u.ativo !== false; });
    var ids = [V.eu.id]; if (V.eu.chefeId) ids.push(V.eu.chefeId);
    V.projetosVisiveis().forEach(function (p) { ids = ids.concat([p.chefeId], p.coordenadores || [], p.membros || []); });
    V.tarefasVisiveis().forEach(function (t) { ids.push(t.responsavelId); });
    return V.S.usuarios.filter(function (u) { return u.ativo !== false && ids.indexOf(u.id) >= 0; });
  };

  /* ---------- situação de uma tarefa ---------- */
  V.ultimaAtualizacao = function (t) { var a = (t.atualizacoes || [])[0]; return a ? a.em : (t.atualizadoEm || t.criadoEm); };
  V.situacao = function (t) {
    if (t.prazo && !V.dataValida(t.prazo) && t.status !== 'concluida' && t.status !== 'cancelada') return { id: 'invalida', nome: 'Data limite inválida — corrija', cls: 'b-bad' };
    if (V.APROV && V.APROV.emEspera(t)) return V.APROV.recusado(t) || V.APROV.recusado(V.projeto(t.projetoId)) ? { id: 'espera', nome: 'Recusada', cls: 'b-bad' } : { id: 'espera', nome: 'Aguardando aprovação', cls: 'b-warn' };
    if (t.status === 'concluida') return { id: 'ok', nome: 'Concluída', cls: 'b-ok' };
    if (t.status === 'cancelada') return { id: 'cancel', nome: 'Cancelada', cls: '' };
    var d = V.diasAte(t.prazo), cfg = V.S.config.cobranca;
    if (d !== null && d < 0) return { id: 'atrasada', nome: 'Atrasada ' + (-d) + 'd', cls: 'b-bad', dias: -d };
    var sem = V.diasDesde(V.ultimaAtualizacao(t));
    if (sem !== null && sem >= cfg.diasSemAtualizacao) return { id: 'parada', nome: 'Sem atualização ' + sem + 'd', cls: 'b-late', dias: sem };
    if (d !== null && d <= cfg.avisoDiasAntes) return { id: 'vence', nome: d === 0 ? 'Vence hoje' : 'Vence em ' + d + 'd', cls: 'b-warn', dias: d };
    return { id: 'emdia', nome: 'No prazo', cls: 'b-info' };
  };
  V.vencida = function (t) { return !!t && !V.arquivada(t) && V.dataValida(t.prazo) && !(V.APROV && V.APROV.emEspera(t)) && t.status !== 'concluida' && t.status !== 'cancelada' && !!t.prazo && t.prazo < V.iso(); };
  /* justificativa obrigatória do atraso + nova data limite (ou conclusão com atraso) */
  /* o atraso é registrado pelo líder (chefe) do projeto em que a ação está; ação sem projeto: quem a criou */
  V.liderDaAcao = function (t) { var p = V.projeto(t.projetoId); return p ? p.chefeId : t.criadorId; };
  V.podeLiderar = function (t) { return !!V.eu && (V.liderDaAcao(t) === V.eu.id || V.ehGestor()); }; // líder do projeto ou diretor: progresso e guardar
  V.podeJustificar = function (t) { return !!V.eu && !!t && (t.responsavelId === V.eu.id || (t.corresponsaveis || []).indexOf(V.eu.id) >= 0); }; // justificativa do atraso: o dono da ação
  V.justificarAtraso = function (t, opts, depois) {
    if (!V.podeJustificar(t)) { V.toast('Somente ' + V.nome(t.responsavelId) + ' (responsável pela ação) registra a justificativa e a nova data limite.'); return; }
    opts = opts || {};
    var d0 = -V.diasAte(t.prazo), sug = function (n) { return V.iso(new Date(Date.now() + n * 864e5)); };
    V.janela({ titulo: 'Data limite vencida — justificativa obrigatória',
      corpo: '<div class="notice bad">' + V.ic('alerta') + '<div>' + V.tagProjeto(t, true) + '<br><b>' + V.esc(t.titulo) + '</b><br>Data limite: <b>' + V.data(t.prazo) + '</b> (vencida há ' + d0 + ' dia' + (d0 > 1 ? 's' : '') + ')' + (t.prazoOriginal && t.prazoOriginal !== t.prazo ? ' · prazo original ' + V.data(t.prazoOriginal) + ', já reprogramado ' + (t.reprogramacoes || []).length + 'x' : '') + '</div></div>' +
        '<label class="row" style="gap:8px"><input type="checkbox" data-conc' + (opts.concluir ? ' checked' : '') + '> A ação já foi concluída (concluir com atraso)</label>' +
        '<label class="field"><span>Justificativa do atraso *</span><textarea class="input" rows="4" data-just placeholder="O que impediu o cumprimento do prazo? O que muda para cumprir a nova data?"></textarea></label>' +
        '<div class="field" data-bloco-data><span>Nova data limite *</span><div class="row"><input class="input" type="date" data-nova min="' + sug(1) + '" value="' + V.esc(opts.novoPrazo && opts.novoPrazo > V.iso() ? opts.novoPrazo : '') + '" style="width:auto">' +
        '<button class="chip" type="button" data-mais="7">+7 dias</button><button class="chip" type="button" data-mais="15">+15 dias</button><button class="chip" type="button" data-mais="30">+30 dias</button>' +
        (V.IA && V.IA.pronta() ? '<button class="chip" type="button" data-sugia>' + V.ic('ia', 'ic-sm') + 'Sugerir com IA</button>' : '') + '</div><small class="muted" data-sugtxt></small></div>',
      rodape: '<button class="btn" data-c>Agora não</button><button class="btn primary" data-ok>' + V.ic('check') + 'Registrar</button>',
      aoAbrir: function (el, fechar) {
        var nova = el.querySelector('[data-nova]'), conc = el.querySelector('[data-conc]'), just = el.querySelector('[data-just]');
        function modo() { el.querySelector('[data-bloco-data]').style.display = conc.checked ? 'none' : ''; }
        conc.onchange = modo; modo();
        V.$$('[data-mais]', el).forEach(function (b) { b.onclick = function () { nova.value = sug(+b.dataset.mais); }; });
        var ia = el.querySelector('[data-sugia]');
        if (ia) ia.onclick = function () {
          if (just.value.trim().length < 10) { V.toast('Escreva a justificativa primeiro.'); just.focus(); return; }
          ia.disabled = true; el.querySelector('[data-sugtxt]').textContent = 'Calculando…';
          V.IA.json('Você é um planejador de projetos realista.', 'Hoje é ' + V.iso() + '. Ação: "' + t.titulo + '", progresso ' + (t.progresso || 0) + '%, prazo vencido em ' + t.prazo + ', reprogramada ' + (t.reprogramacoes || []).length + ' vez(es). Justificativa: ' + just.value + '\nSugira uma nova data limite realista. Retorne {"data":"AAAA-MM-DD","motivo":"uma frase"}.', { esforco: 'low' })
            .then(function (j) { if (/^\d{4}-\d{2}-\d{2}$/.test(j.data || '') && j.data > V.iso()) nova.value = j.data; el.querySelector('[data-sugtxt]').textContent = j.motivo || ''; })
            .catch(function (e) { el.querySelector('[data-sugtxt]').textContent = e.message; }).finally(function () { ia.disabled = false; });
        };
        el.querySelector('[data-c]').onclick = fechar;
        el.querySelector('[data-ok]').onclick = function () {
          var jt = just.value.trim(), agora = new Date().toISOString();
          if (jt.length < 15) { V.toast('Justificativa obrigatória (mínimo 15 caracteres).'); just.focus(); return; }
          t.reprogramacoes = t.reprogramacoes || []; t.atualizacoes = t.atualizacoes || [];
          if (conc.checked) {
            t.reprogramacoes.unshift({ em: agora, por: V.eu.id, prazoAnterior: t.prazo, novoPrazo: null, justificativa: jt, concluida: true });
            t.status = 'concluida'; t.progresso = 100; t.concluidaEm = agora; delete t.motivoAguardo; delete t.aguardandoDesde;
            t.atualizacoes.unshift({ id: V.uid(), autorId: V.eu.id, em: agora, texto: 'Concluída com ' + d0 + ' dia(s) de atraso. Justificativa: ' + jt, status: 'concluida', progresso: 100 });
          } else {
            if (!V.dataValida(nova.value)) { V.toast('Data inválida: confira o ano.'); nova.focus(); return; }
            if (!nova.value || nova.value <= V.iso()) { V.toast('Defina uma nova data limite futura.'); nova.focus(); return; }
            t.prazoOriginal = t.prazoOriginal || t.prazo;
            t.reprogramacoes.unshift({ em: agora, por: V.eu.id, prazoAnterior: t.prazo, novoPrazo: nova.value, justificativa: jt });
            t.atualizacoes.unshift({ id: V.uid(), autorId: V.eu.id, em: agora, texto: 'Data limite reprogramada de ' + V.data(t.prazo) + ' para ' + V.data(nova.value) + ' (' + d0 + ' dia(s) de atraso). Justificativa: ' + jt, status: t.status, progresso: t.progresso });
            t.prazo = nova.value;
          }
          t.atualizadoEm = agora; V.salvar(); V.registrar(conc.checked ? 'Concluída com atraso' : 'Prazo reprogramado', t.titulo);
          if (V.AUTO) V.AUTO.avisarJustificativa(t, t.reprogramacoes[0]); // e-mail com a justificativa para a coordenação
          fechar(); V.toast(conc.checked ? 'Ação concluída com justificativa.' : 'Nova data limite: ' + V.data(t.prazo) + '.'); if (depois) depois();
        };
      } });
  };
  /* pendência = ação aberta que estourou a data limite (concluídas, canceladas e arquivadas nunca são pendência) */
  V.pendente = function (t) { return !!t && t.status !== 'concluida' && t.status !== 'cancelada' && !V.arquivada(t) && V.situacao(t).id === 'atrasada'; };
  V.precisaCobranca = function (t) { if (V.arquivada(t)) return false; var s = V.situacao(t).id; return s === 'atrasada' || s === 'parada' || s === 'vence'; };

  /* ---------- componentes de texto ---------- */
  V.avatar = function (id, cls) { var u = V.usuario(id); if (!u) return '<span class="avatar ' + (cls || '') + '" style="background:var(--ink-3)">?</span>'; if (u.foto && /^data:image\//.test(u.foto)) return '<span class="avatar foto ' + (cls || '') + '" title="' + V.esc(u.nome) + '"><img src="' + V.esc(u.foto) + '" alt=""></span>'; return '<span class="avatar ' + (cls || '') + '" style="background:' + (u.cor || '#164C72') + '" title="' + V.esc(u.nome) + '">' + V.esc(V.iniciais(u.nome)) + '</span>'; };
  V.contextoProjeto = null; // id do projeto aberto: lá dentro não repete a identificação
  V.tagProjeto = function (t, sempre) { // sempre = mostra mesmo dentro do próprio projeto (janelas)
    if (!sempre && t && V.contextoProjeto && t.projetoId === V.contextoProjeto) return '';
    var p = V.projeto(t && t.projetoId);
    return '<span class="proj-tag"><i style="background:' + (p ? (p.cor || '#164C72') : 'var(--ink-3)') + '"></i><span class="rot">Projeto:</span> ' + (p ? V.esc(p.nome) : 'sem projeto') + '</span>';
  };
  V.badgeStatus = function (st) { var s = V.STATUS.find(function (x) { return x.id === st; }) || { nome: st, cls: '' }; return '<span class="badge dot ' + s.cls + '">' + V.esc(s.nome) + '</span>'; };
  V.badgeSit = function (t) { var s = V.situacao(t), m = V.badgeAguardo(t); if (s.id === 'ok' || s.id === 'cancel') return m; /* já dito pelo status */ return '<span class="badge ' + s.cls + '">' + V.esc(s.nome) + '</span>' + m; };
  /* motivo do aguardo: obrigatório ao pôr a ação em "Aguardando"; sai quando a ação é retomada */
  V.badgeAguardo = function (t) { if (!t || t.status !== 'aguardando' || !t.motivoAguardo) return ''; var m = String(t.motivoAguardo); return ' <span class="badge b-warn aguardo-b" title="' + V.esc('Aguardando: ' + m) + '">⏸ ' + V.esc(m.length > 38 ? m.slice(0, 36) + '…' : m) + '</span>'; };
  V.aplicarAguardo = function (t, motivo) {
    if (t.status === 'aguardando') { if (motivo) { t.motivoAguardo = String(motivo).trim().slice(0, 300); t.aguardandoDesde = t.aguardandoDesde || new Date().toISOString(); } return ''; }
    if (!t.motivoAguardo) return '';
    var m = t.motivoAguardo; delete t.motivoAguardo; delete t.aguardandoDesde; return 'Retomada (aguardava: ' + m + ')';
  };
  V.pedirMotivoAguardo = function (t, ok) {
    V.janela({ titulo: 'Motivo do aguardo', corpo: '<p class="muted" style="margin-top:0">A ação <b>' + V.esc(t.titulo) + '</b> vai para <b>Aguardando</b>. Diga o que ela espera (fica visível até ser retomada).</p><label class="field"><span>Motivo do aguardo *</span><textarea class="input" rows="3" data-mot placeholder="Ex.: aguardando orçamento do fornecedor; aguardando aprovação da Direção"></textarea></label>',
      rodape: '<button class="btn" data-n>Cancelar</button><button class="btn primary" data-s>' + V.ic('check') + 'Pôr em Aguardando</button>',
      aoAbrir: function (el, fechar) {
        var tx = el.querySelector('[data-mot]'); el.querySelector('[data-n]').onclick = fechar;
        el.querySelector('[data-s]').onclick = function () { var m = tx.value.trim(); if (m.length < 3) { tx.classList.add('campo-pendente'); tx.focus(); V.toast('Escreva o motivo do aguardo.'); return; } fechar(); ok(m); };
        setTimeout(function () { tx.focus(); }, 50);
      } });
  };
  V.badgePrio = function (p) { var c = { critica: 'b-bad', alta: 'b-late', media: 'b-warn', baixa: 'b-ok' }[p] || ''; return '<span class="badge ' + c + '" title="Prioridade da ação">Prioridade: ' + V.esc(V.prioNome(p)) + '</span>'; };
  V.barra = function (pct, ok) { pct = Math.max(0, Math.min(100, pct || 0)); return '<div class="progress' + (ok ? ' ok' : '') + '" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + pct + '%"></i></div>'; };
  V.opcoes = function (lista, sel, vazio) {
    return (vazio ? '<option value="">' + V.esc(vazio) + '</option>' : '') + lista.map(function (o) { return '<option value="' + V.esc(o.id) + '"' + (o.id === sel ? ' selected' : '') + '>' + V.esc(o.nome) + '</option>'; }).join('');
  };

  /* ---------- markdown simples (respostas da IA e ATAs) ---------- */
  V.md = function (src) {
    var linhas = String(src || '').replace(/\r/g, '').split('\n'), out = [], i = 0;
    function inl(s) {
      return V.esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>')
        .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    }
    while (i < linhas.length) {
      var l = linhas[i];
      if (/^```/.test(l)) { var lang = l.slice(3).trim(), buf = []; i++; while (i < linhas.length && !/^```/.test(linhas[i])) buf.push(linhas[i++]); i++; out.push('<pre data-lang="' + V.esc(lang) + '"><code>' + V.esc(buf.join('\n')) + '</code></pre>'); continue; }
      if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < linhas.length && /^\s*\|?\s*:?-{2,}/.test(linhas[i + 1])) {
        var cab = l.trim().replace(/^\||\|$/g, '').split('|'); i += 2; var rows = [];
        while (i < linhas.length && /^\s*\|.*\|\s*$/.test(linhas[i])) rows.push(linhas[i++].trim().replace(/^\||\|$/g, '').split('|'));
        out.push('<table><thead><tr>' + cab.map(function (c) { return '<th>' + inl(c.trim()) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + inl(c.trim()) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>');
        continue;
      }
      var h = l.match(/^(#{1,4})\s+(.*)/); if (h) { out.push('<h' + h[1].length + '>' + inl(h[2]) + '</h' + h[1].length + '>'); i++; continue; }
      if (/^\s*[-*•]\s+/.test(l)) { var it = []; while (i < linhas.length && /^\s*[-*•]\s+/.test(linhas[i])) it.push('<li>' + inl(linhas[i++].replace(/^\s*[-*•]\s+/, '')) + '</li>'); out.push('<ul>' + it.join('') + '</ul>'); continue; }
      if (/^\s*\d+[.)]\s+/.test(l)) { var it2 = []; while (i < linhas.length && /^\s*\d+[.)]\s+/.test(linhas[i])) it2.push('<li>' + inl(linhas[i++].replace(/^\s*\d+[.)]\s+/, '')) + '</li>'); out.push('<ol>' + it2.join('') + '</ol>'); continue; }
      if (/^>\s?/.test(l)) { out.push('<blockquote>' + inl(l.replace(/^>\s?/, '')) + '</blockquote>'); i++; continue; }
      if (/^---+$/.test(l.trim())) { out.push('<hr class="gold">'); i++; continue; }
      if (!l.trim()) { i++; continue; }
      var par = [l]; i++; while (i < linhas.length && linhas[i].trim() && !/^(#{1,4}\s|```|\s*[-*•]\s|\s*\d+[.)]\s|>|\s*\|)/.test(linhas[i])) par.push(linhas[i++]);
      out.push('<p>' + par.map(inl).join('<br>') + '</p>');
    }
    return out.join('');
  };

  /* ---------- toast, modal e painel lateral ---------- */
  var tt;
  V.toast = function (msg) { var el = V.$('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(tt); tt = setTimeout(function () { el.classList.remove('show'); }, 3200); };
  var ultimaFechada = null;
  /* pendência: na janela que abriu, o campo que falta pulsa em vermelho e ganha o selo "Pendência" (clique leva ao campo) */
  V.marcarPendencia = function (achar, aoAchar) {
    if (!achar) return; var t0 = Date.now();
    (function tenta() {
      var mr = document.getElementById('modal-root'), shs = mr ? mr.querySelectorAll('.sheet-root') : [], sh = shs[shs.length - 1];
      var els = sh ? (typeof achar === 'function' ? achar(sh) : [].slice.call(sh.querySelectorAll(achar))).filter(Boolean) : [];
      if (!els.length) { if (Date.now() - t0 < 2500) setTimeout(tenta, 80); return; }
      if (aoAchar) aoAchar(sh);
      els.forEach(function (x) {
        var det = x.closest('details'); if (det) det.open = true;
        var marca = x.tagName === 'DETAILS' ? x : x.matches('input[type=checkbox], input[type=radio]') ? (x.closest('label') || x) : x;
        marca.classList.add('campo-pendente');
        var w = x.tagName === 'DETAILS' ? x.querySelector('summary') : x.closest('.field') ? (x.closest('.field').querySelector(':scope > span') || x.closest('.field')) : x.matches('input[type=checkbox]') && det ? det.querySelector('summary') : null;
        if (w && !w.querySelector('.selo-pend')) {
          var b = document.createElement('span'); b.className = 'selo-pend'; b.setAttribute('role', 'button'); b.tabIndex = 0; b.title = 'Clique para ir ao campo que falta preencher'; b.textContent = '⚠ Pendência';
          b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); var d2 = x.closest('details'); if (d2) d2.open = true; x.scrollIntoView({ block: 'center', behavior: 'smooth' }); try { x.focus({ preventScroll: true }); } catch (er) { /* ok */ } };
          w.appendChild(b);
        }
        if (x.tagName !== 'DETAILS') {
          var limpa = function () { if (x.type === 'checkbox' ? x.checked : String(x.value || '').trim()) marca.classList.remove('campo-pendente'); };
          x.addEventListener('input', limpa); x.addEventListener('change', limpa);
        } else x.addEventListener('change', function (e) { if (e.target.checked) x.classList.remove('campo-pendente'); });
      });
      els[0].scrollIntoView({ block: 'center' }); try { els[0].focus({ preventScroll: true }); } catch (e) { /* ok */ }
    })();
  };
  V.janela = function (opts) {
    /* opts: { titulo, corpo (html), rodape (html), tipo: 'modal'|'sheet', largo, aoAbrir(el, fechar), aoFechar } */
    var root = document.createElement('div'); root.className = 'sheet-root';
    var tipo = opts.tipo || 'modal';
    /* seta de voltar: janela aberta a partir de outra (por cima, ou logo após fechar a anterior) */
    var mr = V.$('#modal-root'), porCima = !!(mr && mr.querySelector('.sheet-root')), prev = !porCima && ultimaFechada && Date.now() - ultimaFechada.em < 700 ? ultimaFechada.opts : null;
    if (opts.titulo === 'Confirmar' || (prev && prev.titulo === 'Confirmar')) prev = null;
    if (opts._antes) prev = opts._antes; // reaberta pela seta: mantém a cadeia
    if (opts.titulo !== 'Confirmar' && (porCima || prev)) opts = Object.assign({}, opts, { voltar: true, _antes: prev });
    var voltouPara = prev;
    root.innerHTML = '<div class="scrim"></div><div class="' + (tipo === 'sheet' ? 'sheet' : 'modal' + (opts.largo ? ' wide' : '')) + '" role="dialog" aria-modal="true" aria-label="' + V.esc(opts.titulo || '') + '">' +
      '<div class="sheet-head">' + (opts.voltar ? '<button class="seta-volta" data-voltar-janela aria-label="Voltar" title="Voltar">' + V.ic('retorno') + '</button>' : '') + '<h2>' + (opts.tituloHtml || V.esc(opts.titulo || '')) + '</h2><button class="icon-btn" data-fechar aria-label="Fechar">' + V.ic('x') + '</button></div>' +
      '<div class="sheet-body">' + (opts.corpo || '') + '</div>' + (opts.rodape ? '<div class="sheet-foot">' + opts.rodape + '</div>' : '') + '</div>';
    V.$('#modal-root').appendChild(root);
    var anterior = document.activeElement;
    function fechar(semMemoria) { if (!root.parentNode) return; root.remove(); document.removeEventListener('keydown', esc); if (opts.aoFechar) opts.aoFechar(); if (anterior && anterior.focus) anterior.focus(); ultimaFechada = semMemoria === true ? null : { opts: opts, em: Date.now() }; }
    function esc(e) { if (e.key === 'Escape' && root === V.$('#modal-root').lastElementChild) fechar(); }
    document.addEventListener('keydown', esc);
    root.querySelector('.scrim').onclick = fechar;
    root.querySelector('[data-fechar]').onclick = fechar;
    if (opts.voltar) root.querySelector('[data-voltar-janela]').onclick = function () { fechar(true); if (voltouPara) V.janela(voltouPara); };
    var painel = root.children[1];
    if (opts.aoAbrir) opts.aoAbrir(painel, fechar);
    var foco = painel.querySelector('input:not([type=hidden]),textarea,select'); if (foco && !opts.semFoco) setTimeout(function () { foco.focus(); }, 30);
    return { el: painel, fechar: fechar };
  };
  V.confirmar = function (msg, rotulo) {
    return new Promise(function (ok) {
      var feito = false;
      V.janela({ titulo: 'Confirmar', corpo: '<p style="margin:0">' + V.esc(msg) + '</p>', rodape: '<button class="btn" data-n>Cancelar</button><button class="btn primary" data-s>' + V.esc(rotulo || 'Confirmar') + '</button>',
        aoAbrir: function (el, fechar) { el.querySelector('[data-n]').onclick = fechar; el.querySelector('[data-s]').onclick = function () { feito = true; fechar(); }; },
        aoFechar: function () { ok(feito); } });
    });
  };
  V.copiar = function (txt) { (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { V.toast('Copiado.'); }, function () { var t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); V.toast('Copiado.'); }); };
})();

/* Campos de status coloridos: verde concluída, amarelo em andamento, laranja aguardando, cinza a fazer/cancelada;
   vermelho quando a ação está atrasada (atributo data-atrasada). Pinta sozinho qualquer select de status que aparecer. */
(function () {
  'use strict';
  var V = window.V;
  function pintar(s) {
    if (!s || s.tagName !== 'SELECT' || !s.querySelector('option[value="andamento"]')) return;
    s.setAttribute('data-status-v', s.value || '');
    s.classList.toggle('atrasada', s.hasAttribute('data-atrasada') && s.value !== 'concluida' && s.value !== 'cancelada');
  }
  V.pintarStatus = function (raiz) { Array.prototype.forEach.call((raiz || document).querySelectorAll('select'), pintar); };
  if (typeof document.addEventListener === 'function') document.addEventListener('change', function (e) { pintar(e.target); }, true);
  if (typeof MutationObserver === 'function' && document.body) new MutationObserver(function () { V.pintarStatus(); }).observe(document.body, { childList: true, subtree: true });
  else if (typeof window.addEventListener === 'function') window.addEventListener('load', function () { if (typeof MutationObserver === 'function') new MutationObserver(function () { V.pintarStatus(); }).observe(document.body, { childList: true, subtree: true }); });
})();

/* VISION — IA com chave própria (BYOK). Provedores: Anthropic (Claude), OpenAI e Google Gemini.
   As chamadas saem direto do navegador para o provedor; a chave fica guardada só neste computador. */
(function () {
  'use strict';
  var V = window.V;
  var IA = V.IA = {};

  IA.PROVEDORES = {
    anthropic: { nome: 'Anthropic · Claude', modelos: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-fable-5-2'], site: 'https://console.anthropic.com/settings/keys', audio: false },
    openai: { nome: 'OpenAI · GPT', modelos: ['gpt-4o', 'gpt-4.1', 'gpt-4o-mini'], site: 'https://platform.openai.com/api-keys', audio: true },
    gemini: { nome: 'Google · Gemini', modelos: ['gemini-3.8-flash', 'gemini-3.8-pro'], site: 'https://aistudio.google.com/apikey', audio: true }
  };
  function cfg() { return V.S.config.ia; }
  /* tira espaços, quebras de linha, aspas e caracteres invisíveis que vêm junto ao copiar */
  IA.limparChave = function (c) { return String(c || '').replace(/[\s​-‍﻿"'`]/g, ''); };
  /* ----- senha para tirar ou trocar a chave de IA (só o hash fica no app; no modo servidor quem confere é o servidor) ----- */
  var HASH_CHAVE = '', TRAVA = 'vision-chave-tentativas';
  IA.mascara = function (k) { k = String(k || ''); return !k ? '' : /^••••/.test(k) ? k : '••••' + k.slice(-4); };
  IA.temChave = function () { var c = cfg().chaves || {}; return Object.keys(c).some(function (k) { return c[k]; }) || V.S.usuarios.some(function (u) { return u.chaves && Object.keys(u.chaves).some(function (k) { return u.chaves[k]; }); }); };
  /* a chave pessoal de um diretor passa a ser a chave de todos. Se já houver outra chave de todos, trocar pede a senha */
  IA.compartilhar = function () {
    var p = V.eu.provedor, minha = p && (V.eu.chaves || {})[p];
    if (!V.podeAdministrar() || !minha) return Promise.resolve(false);
    var novas = { anthropic: '', openai: '', gemini: '' }; novas[p] = minha;
    var troca = IA.perdeChave(cfg().chaves, novas);
    return (troca ? IA.pedirSenhaChave('Já existe uma chave para todos. Digite a senha para trocá-la pela sua.') : Promise.resolve(true)).then(function (ok) {
      if (!ok) return false;
      if (V.SRV && V.SRV.ativo) return fetch('/api/chave-compartilhar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.erro || 'Não foi possível liberar a chave.'); return V.SRV.carregarCompleto(); }); }).then(function () { V.eu = V.usuario(V.eu.id) || V.eu; V.eu.chaves = {}; V.eu.provedor = ''; IA.marcar(null); return true; });
      var ia = cfg(); ia.chaves = novas; ia.provedor = p; V.eu.chaves = {}; V.eu.provedor = ''; V.salvar(); V.registrar('Chave de IA liberada para todos', IA.PROVEDORES[p].nome); IA.marcar(null); return true;
    });
  };
  /* alguma chave que existia some ou muda? */
  /* chave guardada neste computador: sobrevive à recriação da demonstração e vale para a demo e para a versão oficial.
     Só guarda chave real (no servidor o navegador recebe a chave mascarada ••••, que não é guardada). Tirar a chave com senha apaga esta cópia. */
  var LOCAL = 'vision-ia-chave';
  var real = function (c) { return typeof c === 'string' && c.length > 12 && c.indexOf('••••') !== 0; };
  IA.guardarLocal = function () {
    try { var c = V.S && V.S.config && V.S.config.ia; if (!c || !c.chaves) return; var ks = {}; Object.keys(c.chaves).forEach(function (k) { if (real(c.chaves[k])) ks[k] = c.chaves[k]; }); if (!Object.keys(ks).length) return;
      localStorage.setItem(LOCAL, JSON.stringify({ provedor: c.provedor, chaves: ks, modelos: c.modelos || {} })); } catch (e) { /* sem armazenamento */ }
  };
  IA.restaurarLocal = function () {
    try { var c = V.S && V.S.config && V.S.config.ia; if (!c) return false; c.chaves = c.chaves || {};
      if (Object.keys(c.chaves).some(function (k) { return c.chaves[k]; })) return false; // já tem chave (ou o servidor tem, mascarada)
      var g = JSON.parse(localStorage.getItem(LOCAL) || 'null'); if (!g || !g.chaves) return false;
      Object.keys(g.chaves).forEach(function (k) { if (real(g.chaves[k])) c.chaves[k] = g.chaves[k]; }); if (g.provedor && c.chaves[g.provedor]) c.provedor = g.provedor; c.modelos = Object.assign({}, c.modelos, g.modelos);
      return true; } catch (e) { return false; }
  };
  IA.esquecerLocal = function () { try { localStorage.removeItem(LOCAL); } catch (e) { /* ok */ } };
  IA.perdeChave = function (antes, depois) { antes = antes || {}; depois = depois || {}; return Object.keys(antes).some(function (k) { return antes[k] && antes[k] !== (depois[k] || ''); }); };
  function conferirSenhaChave(senha) {
    if (V.SRV && V.SRV.ativo) return fetch('/api/chave-liberar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ senha: senha }) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.erro || 'Senha incorreta.'); }); });
    var t = {}; try { t = JSON.parse(localStorage.getItem(TRAVA) || '{}'); } catch (e) { /* ok */ }
    if (t.ate > Date.now()) return Promise.reject(new Error('Muitas tentativas. Aguarde ' + Math.ceil((t.ate - Date.now()) / 60e3) + ' min.'));
    return (HASH_CHAVE && !(V.PUBLICO) ? V.hash(senha, 'vision-chave').then(function (h) { return h === HASH_CHAVE; }) : V.conferirSenha(V.eu, senha)).then(function (certa) {
      if (certa) { try { localStorage.removeItem(TRAVA); } catch (e) { /* ok */ } return; }
      var n = (t.n || 0) + 1; try { localStorage.setItem(TRAVA, JSON.stringify(n >= 5 ? { n: 0, ate: Date.now() + 15 * 60e3 } : { n: n })); } catch (e) { /* ok */ }
      V.registrar('Senha da chave de IA incorreta', 'tentativa ' + n); throw new Error(n >= 5 ? 'Senha incorreta. Bloqueado por 15 min.' : 'Senha incorreta.');
    });
  }
  /* devolve true se a senha foi confirmada; false se a pessoa desistiu */
  IA.pedirSenhaChave = function (motivo) {
    return new Promise(function (resolver) {
      var feito = false;
      V.janela({ titulo: 'Senha para mexer na chave de IA',
        corpo: '<p style="margin:0 0 10px">' + V.esc(motivo) + '</p><label class="field"><span>' + (HASH_CHAVE || (V.SRV && V.SRV.ativo) ? 'Senha' : 'Sua senha de acesso ao VISION') + '</span><input class="input" type="password" autocomplete="off" data-sc></label><p data-er style="color:var(--bad);margin:8px 0 0"></p>',
        rodape: '<button class="btn" data-n>Cancelar</button><button class="btn danger" data-s>Confirmar</button>',
        aoFechar: function () { if (!feito) resolver(false); },
        aoAbrir: function (el, fechar) {
          var inp = el.querySelector('[data-sc]'), er = el.querySelector('[data-er]'), bt = el.querySelector('[data-s]');
          var ir = function () {
            if (!inp.value || bt.disabled) return; bt.disabled = true; er.textContent = '';
            conferirSenhaChave(inp.value).then(function () { feito = true; fechar(); resolver(true); }, function (e) { er.textContent = e.message; inp.value = ''; inp.focus(); }).then(function () { bt.disabled = false; });
          };
          bt.onclick = ir; el.querySelector('[data-n]').onclick = fechar;
          inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ir(); } }); setTimeout(function () { inp.focus(); }, 60);
        } });
    });
  };
  /* a própria chave diz de qual IA ela é */
  IA.detectar = function (chave) {
    chave = IA.limparChave(chave);
    if (/^sk-ant-/.test(chave)) return 'anthropic';
    if (/^AIza[0-9A-Za-z_-]{20,}/.test(chave)) return 'gemini';
    if (/^AQ\.[0-9A-Za-z_.-]{20,}/.test(chave)) return 'gemini'; // formato novo de chave do Google AI Studio
    if (/^sk-[A-Za-z0-9_-]{20,}/.test(chave)) return 'openai';
    return null;
  };
  IA.provedor = function () {
    var eu = V.eu; if (eu && eu.provedor && eu.chaves && eu.chaves[eu.provedor]) return eu.provedor; // chave pessoal manda
    return cfg().provedor;
  };
  IA.chave = function (prov) { prov = prov || IA.provedor(); var pessoal = V.eu && V.eu.chaves && V.eu.chaves[prov]; return (pessoal || cfg().chaves[prov] || '').trim(); };
  IA.modelo = function (prov) { prov = prov || IA.provedor(); var m = (V.eu && V.eu.modelos && V.eu.modelos[prov]) || cfg().modelos[prov] || IA.PROVEDORES[prov].modelos[0];
    if (prov === 'gemini' && /^gemini-(1|2)\./.test(m)) m = IA.PROVEDORES.gemini.modelos[0]; // modelos Gemini 1.x/2.x foram aposentados pelo Google
    return m; };
  IA.pronta = function () { return !!IA.chave() && !(V.LGPD && V.LGPD.cfg().iaPermitida === false); };
  IA.exigir = function () {
    if (IA.pronta()) return true;
    V.janela({ titulo: 'Configure a IA', corpo: '<div class="notice">' + V.ic('chave') + '<div>' + (V.podeAdministrar() ? 'Cadastre a chave de IA em <b>Configurações › Inteligência Artificial</b>. Uma única chave serve para todos os usuários.' : 'A instituição ainda não cadastrou a chave de IA. Peça a um gestor: uma única chave serve para todos.') + '</div></div>',
      rodape: '<a class="btn primary" href="#/config/ia" data-fechar-ir>Abrir configurações</a>', aoAbrir: function (el, f) { el.querySelector('[data-fechar-ir]').onclick = f; } });
    return false;
  };

  /* lê um stream SSE e entrega cada evento "data:" já em JSON */
  function lerSSE(resp, aoEvento) {
    var reader = resp.body.getReader(), dec = new TextDecoder(), buf = '';
    function passo() {
      return reader.read().then(function (r) {
        if (r.done) return;
        buf += dec.decode(r.value, { stream: true });
        var partes = buf.split(/\r?\n/); buf = partes.pop();
        partes.forEach(function (l) { if (l.indexOf('data:') === 0) { var d = l.slice(5).trim(); if (d && d !== '[DONE]') { var ev = null; try { ev = JSON.parse(d); } catch (e) { /* linha parcial */ } if (ev) aoEvento(ev); } } });
        return passo();
      });
    }
    return passo();
  }
  function erroHttp(resp, prov) {
    return resp.text().then(function (t) {
      var msg = t; try { var j = JSON.parse(t); msg = (j.error && (j.error.message || j.error.type)) || j.message || t; } catch (e) { /* texto */ }
      var dica = resp.status === 401 || resp.status === 403 ? ' — verifique a chave de API.' : resp.status === 429 ? ' — limite de uso atingido; tente em instantes.' : resp.status === 404 ? ' — verifique o nome do modelo.' : '';
      var err = new Error(IA.PROVEDORES[prov].nome + ' (' + resp.status + '): ' + String(msg).slice(0, 300) + dica); err.status = resp.status; err.corpo = t; throw err;
    });
  }

  /* ----- Anthropic (Messages API, streaming) ----- */
  /* fontes citadas pela pesquisa na web, em markdown */
  function juntarFontes(texto, fontes) {
    var vistos = {}, l = fontes.filter(function (f) { if (!f || !/^https?:\/\//i.test(f.url || '') || vistos[f.url]) return false; vistos[f.url] = 1; return true; }).slice(0, 10);
    return l.length ? texto + '\n\n**Fontes da web**\n' + l.map(function (f) { return '- [' + String(f.titulo || f.url).replace(/[\[\]\n`*]/g, ' ').trim().slice(0, 120) + '](' + f.url.replace(/[()\s]/g, encodeURIComponent) + ')'; }).join('\n') : texto;
  }
  /* marca os pontos em que o começo do pedido se repete entre mensagens: o Claude reaproveita (mais rápido e mais barato) */
  IA.CORTE = '\n@@VISION-CORTE@@\n';
  function semCorte(s) { return String(s || '').split(IA.CORTE).join('\n'); }
  function blocosSistema(s) {
    var p = String(s || '').split(IA.CORTE); if (p.length < 2) return s;
    return p.map(function (t, i) { var b = { type: 'text', text: t }; if (i < p.length - 1) b.cache_control = { type: 'ephemeral' }; return b; }).filter(function (b) { return b.text.trim(); });
  }
  /* qualidade alta como padrão; a escolha feita em Configurações prevalece */
  IA.esforco = function () { var c = cfg(); return c.esforcoEscolhido ? (c.esforco || 'high') : 'high'; };
  IA.temWeb = function () { return IA.provedor() === 'anthropic' || IA.provedor() === 'gemini'; };
  function anthropic(o, comFallback) {
    var conteudo = function (m) {
      return m.partes.map(function (p) {
        if (p.tipo === 'imagem') return { type: 'image', source: { type: 'base64', media_type: p.mime, data: p.dados } };
        if (p.tipo === 'pdf') return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: p.dados }, title: p.nome };
        return { type: 'text', text: p.texto };
      });
    };
    var body = { model: IA.modelo('anthropic'), max_tokens: o.maxTokens || 64000, stream: true, system: blocosSistema(o.sistema), messages: o.mensagens.map(function (m) { return { role: m.papel, content: conteudo(m) }; }) };
    if (o.conversa) { var ult = body.messages[body.messages.length - 1]; if (ult && ult.content.length) ult.content[ult.content.length - 1].cache_control = { type: 'ephemeral' }; }
    if (!/haiku-4|sonnet-4-5/.test(body.model)) body.output_config = { effort: o.esforco || IA.esforco() };
    var headers = { 'content-type': 'application/json', 'x-api-key': IA.chave('anthropic'), 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' };
    if (comFallback) { headers['anthropic-beta'] = 'server-side-fallback-2026-07-01'; body.fallbacks = 'default'; }
    var texto = '', parada = null, fontes = [], achados = [], blocos = [], voltas = 0;
    /* pesquisa na web: ferramenta executada pela própria Anthropic; o modelo decide se precisa pesquisar */
    if (o.web) body.tools = [{ type: /haiku/.test(body.model) ? 'web_search_20250305' : 'web_search_20260209', name: 'web_search', max_uses: 5 }];
    function evento(ev) {
      var d = ev.delta, b = blocos[ev.index];
      if (ev.type === 'content_block_start') {
        b = blocos[ev.index] = JSON.parse(JSON.stringify(ev.content_block)); if (b.input !== undefined) b._json = '';
        if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) b.content.forEach(function (r) { achados.push({ url: r.url, titulo: r.title }); });
      } else if (ev.type === 'content_block_delta' && d) {
        if (d.type === 'text_delta') { texto += d.text; if (b) b.text = (b.text || '') + d.text; if (o.aoParcial) o.aoParcial(texto); }
        else if (!b) return;
        else if (d.type === 'input_json_delta') b._json = (b._json || '') + d.partial_json;
        else if (d.type === 'thinking_delta') b.thinking = (b.thinking || '') + d.thinking;
        else if (d.type === 'signature_delta') b.signature = d.signature;
        else if (d.type === 'citations_delta') { (b.citations = b.citations || []).push(d.citation); if (d.citation && d.citation.url) fontes.push({ url: d.citation.url, titulo: d.citation.title }); }
      } else if (ev.type === 'content_block_stop' && b && b._json !== undefined) {
        if (b._json) { try { b.input = JSON.parse(b._json); } catch (e) { /* entrada incompleta */ } } delete b._json;
      } else if (ev.type === 'message_start') IA.ultimoUso = (ev.message || {}).usage || null;
      else if (ev.type === 'message_delta' && d) parada = d.stop_reason;
      else if (ev.type === 'error') { var erS = new Error((ev.error && ev.error.message) || 'Erro no stream'); if (ev.error && /overloaded|api_error|rate_limit/.test(ev.error.type || '')) erS.status = 529; throw erS; }
    }
    function chamar() { blocos = []; parada = null; return fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: headers, body: JSON.stringify(body), signal: o.sinal }).then(tratar); }
    function tratar(resp) {
      if (!resp.ok) {
        if (comFallback && resp.status === 400) return resp.clone().text().then(function (t) { if (/fallback|beta/i.test(t)) return anthropic(o, false); return erroHttp(resp, 'anthropic'); });
        return erroHttp(resp, 'anthropic');
      }
      return lerSSE(resp, evento).then(function () {
        /* pause_turn: a pesquisa ainda não terminou; devolve o que veio e continua */
        if (parada === 'pause_turn' && voltas < 4) { voltas++; body.messages = body.messages.concat([{ role: 'assistant', content: blocos.filter(Boolean) }]); return chamar(); }
        if (parada === 'refusal' && !texto) throw new Error('O modelo recusou este pedido. Reformule a solicitação.');
        if (parada === 'max_tokens') texto += '\n\n*(resposta interrompida pelo limite de tamanho)*';
        if (parada === 'pause_turn') texto += '\n\n*(pesquisa interrompida: peça para continuar)*';
        return juntarFontes(texto, fontes.length ? fontes : achados.slice(0, 5));
      });
    }
    return chamar();
  }
  /* ----- OpenAI (Chat Completions, streaming) ----- */
  function openai(o) {
    var msgs = [{ role: 'system', content: semCorte(o.sistema) }].concat(o.mensagens.map(function (m) {
      return { role: m.papel, content: m.partes.map(function (p) {
        if (p.tipo === 'imagem') return { type: 'image_url', image_url: { url: 'data:' + p.mime + ';base64,' + p.dados } };
        if (p.tipo === 'pdf') return { type: 'file', file: { filename: p.nome || 'documento.pdf', file_data: 'data:application/pdf;base64,' + p.dados } };
        return { type: 'text', text: p.texto };
      }) };
    }));
    var texto = '';
    return fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', signal: o.sinal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + IA.chave('openai') },
      body: JSON.stringify({ model: IA.modelo('openai'), messages: msgs, stream: true }) }).then(function (resp) {
      if (!resp.ok) return erroHttp(resp, 'openai');
      return lerSSE(resp, function (ev) { var d = ev.choices && ev.choices[0] && ev.choices[0].delta; if (d && d.content) { texto += d.content; if (o.aoParcial) o.aoParcial(texto); } }).then(function () { return texto; });
    });
  }
  function trocarModeloGemini(novo) {
    if (V.eu && V.eu.modelos && V.eu.modelos.gemini) V.eu.modelos.gemini = novo;
    if (cfg().modelos && cfg().modelos.gemini && (V.podeAdministrar && V.podeAdministrar())) cfg().modelos.gemini = novo;
    if (IA.PROVEDORES.gemini.modelos.indexOf(novo) < 0) IA.PROVEDORES.gemini.modelos.unshift(novo);
    try { V.salvar(); } catch (e) { /* ok */ }
  }
  /* ----- Google Gemini (streamGenerateContent, SSE) ----- */
  function gemini(o) {
    var contents = o.mensagens.map(function (m) {
      return { role: m.papel === 'assistant' ? 'model' : 'user', parts: m.partes.map(function (p) {
        if (p.tipo === 'imagem' || p.tipo === 'pdf' || p.tipo === 'audio') return { inline_data: { mime_type: p.tipo === 'pdf' ? 'application/pdf' : p.mime, data: p.dados } };
        return { text: p.texto };
      }) };
    });
    var fontes = [], texto = '', modelo = o.modeloGemini || IA.modelo('gemini'), url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(modelo) + ':streamGenerateContent?alt=sse';
    return fetch(url, { method: 'POST', signal: o.sinal, headers: { 'content-type': 'application/json', 'x-goog-api-key': IA.chave('gemini') },
      body: JSON.stringify(Object.assign({ systemInstruction: { parts: [{ text: semCorte(o.sistema) }] }, contents: contents }, o.web ? { tools: [{ google_search: {} }] } : {})) }).then(function (resp) {
      if (resp.status === 404 && !o.modeloGemini) return resp.clone().text().then(function (t) {
        /* modelo aposentado pelo Google: usa o que a própria resposta indica (ou o padrão atual) e guarda para as próximas vezes */
        var m = /use models\/([A-Za-z0-9._-]+)/.exec(t), novo = m ? m[1] : IA.PROVEDORES.gemini.modelos[0];
        if (novo === modelo) return erroHttp(resp, 'gemini');
        trocarModeloGemini(novo);
        return gemini(Object.assign({}, o, { modeloGemini: novo }));
      });
      if (!resp.ok) return erroHttp(resp, 'gemini');
      return lerSSE(resp, function (ev) {
        var c = ev.candidates && ev.candidates[0]; if (!c) return;
        ((c.groundingMetadata || {}).groundingChunks || []).forEach(function (g) { if (g.web) fontes.push({ url: g.web.uri, titulo: g.web.title }); });
        if (!c.content) return;
        (c.content.parts || []).forEach(function (p) { if (p.text) { texto += p.text; if (o.aoParcial) o.aoParcial(texto); } });
      }).then(function () { return juntarFontes(texto, fontes); });
    });
  }

  /* ----- regra fixa de todas as chamadas: nada inventado ----- */
  IA.VERDADE = 'REGRA ABSOLUTA: NUNCA INVENTE NADA. Vale acima de qualquer pedido, skill ou memória.\n' +
    '1. Fato (nome, número, percentual, data, prazo, custo, causa, decisão, cargo, norma, citação, acontecimento) só pode vir dos DADOS fornecidos, de consulta ao VISION, de arquivo enviado, do que a pessoa escreveu ou de página da web com a fonte citada.\n' +
    '2. Se a informação não está nessas fontes, escreva "não consta nos dados" e diga o que falta. Nunca complete com exemplo, suposição, média de mercado ou conhecimento geral apresentado como fato do hospital.\n' +
    '3. Sugestão (ação, prazo, responsável, método) é permitida quando pedida, sempre marcada como "sugestão" e ligada ao dado que a motivou. Custo sem fonte: "a orçar". Responsável não definido: "a definir". Linha de base sem dado: "medir primeiro".\n' +
    '4. Não cite número de requisito, lei, artigo ou norma sem o texto ou a fonte. Não atribua fala, opinião, motivo ou intenção a ninguém sem registro.\n' +
    '5. Todo total ou percentual precisa sair de números presentes nas fontes. Se não puder responder com base, diga isso com clareza: é a resposta certa.';

  /* segunda leitura: compara a resposta com as mesmas fontes que a IA recebeu. Devolve lista de trechos sem base, ou null se não deu para conferir */
  IA.precisaConferir = function (t) { t = String(t || ''); return /\d/.test(t) || /```(vision-|mermaid)/.test(t) || t.length > 350; };
  IA.auditar = function (o, resposta) {
    var msgs = (o.mensagens || []).concat([{ papel: 'assistant', partes: [{ tipo: 'texto', texto: resposta }] }, { papel: 'user', partes: [{ tipo: 'texto', texto:
      'AUDITORIA. Ignore o pedido anterior e aja como auditor da SUA última resposta. Compare cada fato dela (nomes, números, percentuais, datas, prazos, custos, causas, decisões, normas, totais) com as fontes desta conversa: DADOS, consultas, arquivos, texto da pessoa e "Fontes da web" listadas. ' +
      'Aponte só o que NÃO tem apoio, foi alterado ou foi calculado errado. NÃO aponte: sugestões marcadas como sugestão ou pedidas (novas ações, prazos propostos, responsáveis da lista), método genérico de gestão, saudações, nem "não consta nos dados". ' +
      'Responda SOMENTE com JSON: {"sem_base":[{"trecho":"trecho exato e curto","motivo":"o que a fonte diz ou que não consta"}]}. Lista vazia se tudo tiver base. Até 10 itens.' }] }]);
    return IA.conversar({ sistema: o.sistema, mensagens: msgs, sinal: o.sinal, conversa: o.conversa, esforco: 'medium' }).then(IA.extrairJson).then(function (j) {
      if (!j || !Array.isArray(j.sem_base)) throw new Error('auditoria sem resultado');
      return j.sem_base.slice(0, 10).map(function (x) { return { trecho: String((x && x.trecho) || '').slice(0, 240), motivo: String((x && x.motivo) || '').slice(0, 300) }; }).filter(function (x) { return x.trecho || x.motivo; });
    }).catch(function (e) { if (e.name === 'AbortError') throw e; return null; });
  };
  /* confere; se achar algo sem base, manda corrigir uma vez e confere de novo. → { texto, situacao: 'ok'|'avisos'|'nao', semBase } */
  IA.conferir = function (o, resposta, aoEtapa) {
    if (cfg().conferir === false || !IA.precisaConferir(resposta)) return Promise.resolve({ texto: resposta, situacao: '', semBase: [] });
    if (aoEtapa) aoEtapa('Conferindo com os dados…');
    return IA.auditar(o, resposta).then(function (l) {
      if (l === null) return { texto: resposta, situacao: 'nao', semBase: [] };
      if (!l.length) return { texto: resposta, situacao: 'ok', semBase: [] };
      if (aoEtapa) aoEtapa('Corrigindo ' + l.length + ' ponto(s) sem base…');
      var msgs = (o.mensagens || []).concat([{ papel: 'assistant', partes: [{ tipo: 'texto', texto: resposta }] }, { papel: 'user', partes: [{ tipo: 'texto', texto:
        'A conferência achou trechos sem base nas fontes:\n' + l.map(function (x) { return '- "' + x.trecho + '": ' + x.motivo; }).join('\n') + '\n\nReescreva a resposta COMPLETA, no mesmo formato e com os mesmos blocos de artefato, retirando ou corrigindo esses trechos (use "não consta nos dados", "a definir" ou "a orçar"). Não acrescente fato novo, não peça skill nem consulta e não comente esta correção.' }] }]);
      return IA.conversar({ sistema: o.sistema, mensagens: msgs, sinal: o.sinal, conversa: o.conversa }).then(function (nova) {
        if (!nova || /```vision-(skill|consultar|ler|buscar)/.test(nova)) return { texto: resposta, situacao: 'avisos', semBase: l };
        return IA.auditar(o, nova).then(function (l2) { return { texto: nova, situacao: l2 === null ? 'nao' : l2.length ? 'avisos' : 'ok', semBase: l2 || [], corrigida: true }; });
      }).catch(function (e) { if (e.name === 'AbortError') throw e; return { texto: resposta, situacao: 'avisos', semBase: l }; });
    });
  };
  IA.seloConferencia = function (c) {
    if (!c || !c.situacao) return '';
    var esc = V.esc, ic = V.ic;
    if (c.situacao === 'ok') return '<div class="selo-base ok">' + ic('check', 'ic-sm') + 'Conferida com os dados' + (c.corrigida ? ' (corrigida automaticamente)' : '') + '</div>';
    if (c.situacao === 'nao') return '<div class="selo-base">' + ic('alerta', 'ic-sm') + 'Não foi possível conferir. Verifique antes de usar.</div>';
    return '<div class="notice warn" style="margin-top:8px">' + ic('alerta') + '<div><b>Sem base nos dados — não use sem verificar:</b><ul style="margin:4px 0 0">' + c.semBase.map(function (x) { return '<li>“' + esc(x.trecho) + '” — ' + esc(x.motivo) + '</li>'; }).join('') + '</ul></div></div>';
  };
  /* números de dinheiro que não aparecem na fonte viram "A orçar" */
  IA.custoComBase = function (custo, fonte) { var ns = String(custo || '').match(/\d[\d.,]*/g); if (!ns) return custo || ''; fonte = String(fonte || '').replace(/[.\s]/g, ''); return ns.every(function (n) { return fonte.indexOf(n.replace(/[.\s]/g, '').replace(/,$/, '')) >= 0; }) ? custo : 'A orçar'; };

  /* chamada unificada. o = { sistema, mensagens: [{ papel, partes }], aoParcial, sinal, esforco } */
  IA.conversar = function (o) {
    var prov = IA.provedor();
    if (!IA.chave(prov)) return Promise.reject(new Error('Nenhuma chave de API cadastrada para ' + IA.PROVEDORES[prov].nome + '.'));
    o.sistema = (o.sistema || '') + '\n\n' + IA.VERDADE + '\n\nData de hoje: ' + V.data(V.iso()) + ' (' + V.iso() + '). Responda sempre em português do Brasil.';
    var volta = function (t) { return t; };
    try { if (V.LGPD) volta = V.LGPD.preparaIA(o); } catch (e) { return Promise.reject(e); } // LGPD: IA desligada ou nomes trocados por códigos
    var emitiu = false, parcial = o.aoParcial;
    o.aoParcial = function (t) { emitiu = true; if (parcial) parcial(volta(t)); };
    function chamarProv() { return prov === 'anthropic' ? anthropic(o, cfg().fallback !== false) : prov === 'openai' ? openai(o) : gemini(o); }
    /* provedor ocupado ou fora do ar por instantes: espera e tenta de novo, desde que nada tenha aparecido na tela */
    function tentar(n) {
      return chamarProv().catch(function (e) {
        if (emitiu || n >= 2 || [429, 500, 502, 503, 504, 529].indexOf(e.status) < 0) throw e;
        return new Promise(function (ok, nao) {
          var t = setTimeout(ok, IA.ESPERAS[n]);
          if (o.sinal) o.sinal.addEventListener('abort', function () { clearTimeout(t); nao(new DOMException('Interrompido', 'AbortError')); }, { once: true });
        }).then(function () { return tentar(n + 1); });
      });
    }
    var p = tentar(0);
    return p.then(function (r) { IA.marcar(null); return volta(r); }).catch(function (e) {
      if (e.name === 'AbortError') throw e;
      var err = e instanceof TypeError ? new Error('Sem conexão com ' + IA.PROVEDORES[prov].nome + ' (internet, bloqueio de rede ou chave inválida).') : e;
      if (!err.status || err.status === 401 || err.status === 403 || err.status === 404) IA.marcar(err.message); // falha de conexão/chave/modelo apaga o chip
      throw err;
    });
  };
  IA.ESPERAS = [2500, 8000];
  IA.texto = function (sistema, pedido, extra) {
    return IA.conversar(Object.assign({ sistema: sistema, mensagens: [{ papel: 'user', partes: [{ tipo: 'texto', texto: pedido }] }] }, extra || {}));
  };
  IA.json = function (sistema, pedido, extra) {
    var sis = sistema + '\nResponda SOMENTE com JSON válido, sem texto antes ou depois e sem cercas de código.';
    return IA.texto(sis, pedido, extra).then(function (t) {
      try { return IA.extrairJson(t); } catch (e) { return IA.texto(sis, pedido + '\n\nATENÇÃO: a resposta anterior não era JSON válido. Devolva apenas o JSON completo, com aspas e quebras de linha escapadas.', extra).then(IA.extrairJson); }
    });
  };
  IA.extrairJson = function (t) {
    t = String(t).replace(/^```(?:json)?/m, '').replace(/```\s*$/m, '').trim();
    try { return JSON.parse(t); } catch (e) { /* tenta o maior bloco */ }
    var ini = t.search(/[[{]/), fimO = t.lastIndexOf('}'), fimA = t.lastIndexOf(']'), fim = Math.max(fimO, fimA);
    if (ini >= 0 && fim > ini) return JSON.parse(t.slice(ini, fim + 1));
    throw new Error('A IA não devolveu JSON válido.');
  };
  /* ----- estado: 'on' (chave cadastrada e última chamada ok), 'erro' (última chamada falhou), 'off' (sem chave) ----- */
  IA.ultimoErro = null;
  IA.marcar = function (erro) { IA.ultimoErro = erro; IA.atualizarChips(); };
  IA.estado = function () { if (!V.eu || !IA.pronta()) return 'off'; return IA.ultimoErro ? 'erro' : 'on'; };
  IA.dica = function () {
    var e = IA.estado(), p = IA.PROVEDORES[IA.provedor()];
    return e === 'on' ? 'IA ligada — ' + p.nome + ' · ' + IA.modelo() : e === 'erro' ? 'IA com falha: ' + IA.ultimoErro : 'IA desligada — cadastre a chave em Configurações';
  };
  /* chip de processador com "IA" no centro; o efeito elétrico vem do CSS (.chip-ia.on) */
  IA.chip = function (extra) {
    var pinos = '';
    [14, 20, 26, 32].forEach(function (k) {
      pinos += '<path d="M' + k + ' 4v6M' + k + ' 38v6M4 ' + k + 'h6M38 ' + k + 'h6"/>';
    });
    return '<span class="chip-ia ' + IA.estado() + ' ' + (extra || '') + '" data-chip-ia title="' + V.esc(IA.dica()) + '" aria-label="' + V.esc(IA.dica()) + '">' +
      '<svg viewBox="0 0 48 48" aria-hidden="true"><g class="pinos">' + pinos + '</g>' +
      '<rect class="corpo" x="10" y="10" width="28" height="28" rx="4.5"/>' +
      '<path class="trilha" d="M10 17h5l3 3M38 17h-5l-3 3M10 31h5l3-3M38 31h-5l-3-3M17 10v4M31 10v4M17 38v-4M31 38v-4"/>' +
      '<rect class="nucleo" x="15.5" y="15.5" width="17" height="17" rx="2.5"/>' +
      '<text x="24" y="28.2" text-anchor="middle">IA</text>' +
      '<g class="raios"><path d="M6 3 3.5 7.5h3L4 12"/><path d="M44 36l-2.5 4.5h3L42 45"/><path d="M45 4l-3.5 2.5 2 1L40 10"/><path d="M3 44l3.5-2.5-2-1L8 38"/></g>' +
      '</svg></span>';
  };
  IA.atualizarChips = function () {
    V.$$('[data-chip-ia]').forEach(function (el) {
      var e = IA.estado(); el.classList.remove('on', 'off', 'erro'); el.classList.add(e);
      el.title = IA.dica(); el.setAttribute('aria-label', IA.dica());
    });
  };
  IA.testar = function () { return IA.texto('Você é um teste de conexão.', 'Responda apenas: OK', { maxTokens: 2000, esforco: 'low' }); };

  /* ----- transcrição de áudio ----- */
  /* 'auto' = IA única: OpenAI e Gemini transcrevem com a mesma chave; o Claude não recebe áudio, então a transcrição
     é feita no próprio computador ('local', nada sai do hospital). 'navegador' = ao vivo pelo Chrome/Edge (o áudio vai ao Google/Microsoft). */
  IA.provTranscricao = function () {
    var t = V.S.config.transcricao.provedor || 'auto';
    if (t !== 'auto') return t;
    var p = IA.provedor(); return p === 'openai' || p === 'gemini' ? p : 'local';
  };
  /* nomes e termos que a transcrição costuma errar: pessoas, setores, projetos e o que a reunião informa */
  IA.glossario = function (extra) {
    extra = extra || {}; var termos = [], add = function (s) { s = String(s || '').replace(/\s+/g, ' ').trim(); if (s && s.length < 80 && termos.indexOf(s) < 0) termos.push(s); };
    (extra.participantes || []).forEach(add);
    add(V.S.org && V.S.org.nome);
    var es = V.ESTR && V.ESTR.dados && V.ESTR.dados(); if (es) (es.setores || []).forEach(function (s) { add(s.nome); });
    (V.S.usuarios || []).forEach(function (u) { if (u.ativo !== false) add(u.nome); });
    (V.projetosVisiveis ? V.projetosVisiveis() : V.S.projetos || []).forEach(function (p) { add(p.nome); });
    return { termos: termos, titulo: extra.titulo || '', pauta: String(extra.pauta || '').slice(0, 600) };
  };
  function promptOpenai(g, anterior) { // limite do modelo: ~220 palavras de contexto
    var p = (g && g.titulo ? 'Reunião: ' + g.titulo + '. ' : '') + (g && g.termos.length ? 'Nomes e termos: ' + g.termos.join(', ') + '. ' : '');
    p = p.slice(0, 700); if (anterior) p += ' ' + anterior.slice(-400);
    return p.trim();
  }
  /* áudio em WAV 16 kHz mono (aceito por OpenAI e Gemini), para mandar uma reunião longa em partes */
  function wav(dados) {
    var n = dados.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), w = function (o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) { var x = Math.max(-1, Math.min(1, dados[i])); v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7FFF, true); }
    return new Blob([buf], { type: 'audio/wav' });
  }
  /* corta em blocos de até 8 min, sempre num momento de silêncio (não corta palavra no meio) */
  function cortar(dados) {
    var SR = 16000, MAX = SR * 60 * 8, JAN = SR * 25, partes = [], ini = 0;
    while (dados.length - ini > MAX) {
      var alvo = ini + MAX, melhor = alvo, menor = Infinity;
      for (var p = alvo - JAN; p < alvo; p += SR / 10) { var s = 0; for (var k = p; k < p + SR / 5; k += 8) s += dados[k] * dados[k]; if (s < menor) { menor = s; melhor = p + SR / 10; } }
      partes.push(dados.subarray(ini, melhor)); ini = melhor;
    }
    partes.push(dados.subarray(ini)); return partes;
  }
  function transcreverParte(prov, blob, g, anterior) {
    var t = V.S.config.transcricao;
    if (prov === 'openai') {
      var fd = new FormData(), pr = promptOpenai(g, anterior);
      fd.append('file', blob, 'reuniao.' + ((blob.type.split('/')[1] || 'webm').split(';')[0])); fd.append('model', t.modeloOpenai || 'gpt-4o-transcribe'); fd.append('language', 'pt'); if (pr) fd.append('prompt', pr);
      return fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { authorization: 'Bearer ' + IA.chave('openai') }, body: fd })
        .then(function (r) { return r.ok ? r.json() : erroHttp(r, 'openai'); }).then(function (j) { return String(j.text || '').trim(); });
    }
    return V.lerArquivo(blob).then(function (url) {
      var dados = url.split(',')[1], provAnt = cfg().provedor; cfg().provedor = 'gemini';
      var pedido = 'Transcreva integralmente e literalmente este áudio de reunião em português do Brasil. Regras: não resuma, não omita e não acrescente nada; ' +
        'use pontuação, acentos e maiúsculas corretos; comece um parágrafo novo a cada pausa longa ou troca de assunto; quando der para distinguir as vozes, comece a fala com "Falante 1:", "Falante 2:"…; ' +
        'trecho que não dá para entender vira [inaudível].' + (g && g.termos.length ? '\nGrafia correta de nomes e termos que podem aparecer: ' + g.termos.slice(0, 150).join(', ') + '.' : '') +
        (anterior ? '\nO trecho anterior da reunião terminou assim (só para dar continuidade, não repita): "' + anterior.slice(-300) + '"' : '');
      return IA.conversar({ sistema: 'Você transcreve reuniões com fidelidade absoluta.', mensagens: [{ papel: 'user', partes: [{ tipo: 'audio', mime: (blob.type || 'audio/webm').split(';')[0], dados: dados }, { tipo: 'texto', texto: pedido }] }] })
        .finally(function () { cfg().provedor = provAnt; });
    });
  }
  /* Whisper rodando no navegador (transformers.js). Na 1ª vez baixa o modelo (~80 MB) e guarda em cache. */
  var TJS = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.2';
  /* transcrição no próprio computador: motor em js/voz.js (processo separado) */
  IA.transcreverLocal = function (blob, aoProgresso) { return V.VOZ.transcrever(blob, aoProgresso); };
  IA.transcrever = function (blob, aoProgresso, opcoes) {
    var prov = IA.provTranscricao(), g = (opcoes && opcoes.glossario) || null, avisar = aoProgresso || function () {};
    if (V.LGPD && V.LGPD.cfg().iaPermitida === false && (prov === 'openai' || prov === 'gemini')) return Promise.reject(new Error('O uso de IA está desligado pela instituição (Configurações › Privacidade).'));
    if (prov !== 'openai' && prov !== 'gemini') return IA.transcreverLocal(blob, avisar);
    if (!IA.chave(prov)) return Promise.reject(new Error('Cadastre a chave ' + (prov === 'openai' ? 'da OpenAI' : 'do Google Gemini') + ' para transcrever áudio.'));
    var limite = prov === 'openai' ? 24 * 1048576 : 18 * 1048576;
    if (blob.size <= limite && !(opcoes && opcoes.forcarPartes)) { // arquivo cabe inteiro: manda como está (menor e com melhor qualidade)
      avisar('Transcrevendo o áudio…');
      return transcreverParte(prov, blob, g, '');
    }
    /* reunião longa: decodifica, corta nos silêncios e manda em partes, levando o fim de cada parte como contexto da próxima */
    avisar('Preparando o áudio longo…');
    return V.VOZ.lerAudio(blob).then(function (dados) {
      var partes = cortar(dados), textos = [];
      var seguir = function (i) {
        if (i >= partes.length) return textos.join('\n\n').trim();
        avisar('Transcrevendo a parte ' + (i + 1) + ' de ' + partes.length + '…');
        return transcreverParte(prov, wav(partes[i]), g, textos.join(' ')).then(function (t) { if (t) textos.push(t); return seguir(i + 1); });
      };
      return seguir(0);
    });
  };

  /* ----- ajuste do português da transcrição (pontuação, acentos, parágrafos) -----
     Regra de ouro: não muda o que foi dito. Cada trecho ajustado é comparado com o original; se mudou demais
     (palavras somem ou aparecem), o trecho original é mantido. */
  function palavras(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]+/g) || []; }
  function parecido(a, b) {
    var pa = palavras(a), pb = palavras(b); if (!pa.length) return true;
    var r = pb.length / pa.length; if (r < 0.85 || r > 1.15) return false;
    var conta = {}; pb.forEach(function (w) { conta[w] = (conta[w] || 0) + 1; });
    var comum = 0; pa.forEach(function (w) { if (conta[w]) { conta[w]--; comum++; } });
    return comum / pa.length >= 0.8;
  }
  function blocos(texto, max) {
    var paras = String(texto).split(/\n{2,}/), out = [], cur = '';
    paras.forEach(function (p) {
      while (p.length > max) { var corte = p.lastIndexOf('. ', max); if (corte < max * 0.5) corte = p.lastIndexOf(' ', max); if (corte <= 0) corte = max; if (cur) { out.push(cur); cur = ''; } out.push(p.slice(0, corte + 1).trim()); p = p.slice(corte + 1).trim(); }
      if ((cur + '\n\n' + p).length > max && cur) { out.push(cur); cur = p; } else cur = cur ? cur + '\n\n' + p : p;
    });
    if (cur) out.push(cur); return out.filter(function (b) { return b.trim(); });
  }
  IA.revisarTranscricao = function (texto, g, aoProgresso) {
    var avisar = aoProgresso || function () {}, bs = blocos(texto, 5000), saida = [], recusados = 0;
    var sis = 'Você revisa transcrições automáticas de reuniões em português do Brasil. Seu trabalho é SÓ de revisor de texto: ' +
      'corrigir pontuação, acentos, maiúsculas e concordância evidente; separar em parágrafos nas pausas e trocas de assunto; ' +
      'corrigir palavras claramente mal reconhecidas pelo som (ex.: "apiamento" → "mapeamento", "prontoário" → "prontuário") e grafias de nomes da lista. ' +
      'É PROIBIDO: resumir, omitir falas, acrescentar informação, trocar o sentido, mudar números ou datas, ou remover marcações como "Falante 1:" e [inaudível]. ' +
      'Vícios de fala ("né", "tipo", "então") podem ficar. Responda somente com o texto revisado, sem comentários.';
    var seguir = function (i) {
      if (i >= bs.length) return { texto: saida.join('\n\n'), recusados: recusados, blocos: bs.length };
      avisar('Ajustando o português… ' + Math.round(i * 100 / bs.length) + '%');
      var pedido = (g && g.termos && g.termos.length ? 'Grafia correta de nomes e termos: ' + g.termos.slice(0, 200).join(', ') + '.\n\n' : '') + 'TRANSCRIÇÃO:\n' + bs[i];
      return IA.texto(sis, pedido).then(function (rev) {
        rev = String(rev || '').replace(/^```\w*\n?|```$/g, '').trim();
        if (rev && parecido(bs[i], rev)) saida.push(rev); else { saida.push(bs[i]); recusados++; }
      }, function () { saida.push(bs[i]); recusados++; }).then(function () { return seguir(i + 1); });
    };
    return Promise.resolve(seguir(0));
  };

  /* ----- contexto da organização para a IA (somente o que o usuário pode ver) ----- */
  IA.consultar = function (q) {
    q = q || {}; var tipo = String(q.tipo || ''), id = String(q.id || ''), r = null;
    var ts = V.tarefasVisiveis(true), ps = V.projetosVisiveis(true), rs = V.reunioesVisiveis();
    if (tipo === 'acao') {
      var t = ts.find(function (x) { return x.id === id; });
      if (t) r = { id: t.id, titulo: t.titulo, descricao: t.descricao, projeto: (V.projeto(t.projetoId) || {}).nome, responsavel: V.nome(t.responsavelId), prazo: t.prazo, prazo_original: t.prazoOriginal, status: V.statusNome(t.status), situacao: V.situacao(t).nome, progresso: t.progresso, w5h2: t.w5h2, reprogramacoes: t.reprogramacoes, atualizacoes: (t.atualizacoes || []).slice(0, 30).map(function (a) { return { em: a.em, por: V.nome(a.autorId), texto: a.texto }; }), cobrancas: (t.cobrancas || []).slice(0, 20).map(function (c) { return { em: c.em, assunto: c.assunto }; }) };
    } else if (tipo === 'projeto') {
      var p = ps.find(function (x) { return x.id === id; });
      if (p) r = { id: p.id, nome: p.nome, descricao: p.descricao, chefe: V.nome(p.chefeId), coordenadores: (p.coordenadores || []).map(V.nome), inicio: p.inicio, fim: p.fim, status: p.status, progresso: V.progressoProjeto(p.id), encerramento: p.encerramento, documentos: (p.documentos || []).map(function (a) { return a.nome; }), acoes: ts.filter(function (x) { return x.projetoId === id; }).map(function (x) { return { id: x.id, titulo: x.titulo, responsavel: V.nome(x.responsavelId), prazo: x.prazo, status: V.statusNome(x.status), situacao: V.situacao(x).nome, progresso: x.progresso }; }) };
    } else if (tipo === 'reuniao') {
      var m = rs.find(function (x) { return x.id === id; });
      if (m) r = { id: m.id, titulo: m.titulo, data: m.data, participantes: (m.participantes || []).map(V.nome), pauta: m.pauta, ata: String(m.ata || '').slice(0, 15000), acoes: (m.acoes || []).map(function (a) { return { titulo: a.titulo, responsavel: V.nome(a.responsavelId) || a.responsavelNome, prazo: a.prazo, virou_acao: !!a.tarefaId }; }) };
    } else if (tipo === 'buscar') {
      var sem = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }, termo = sem(q.termo).trim();
      if (termo.length < 2) return 'Informe um termo com pelo menos 2 letras.';
      var tem = function (x) { return sem(x).indexOf(termo) >= 0; };
      r = { acoes: ts.filter(function (t) { return tem(t.titulo + ' ' + t.descricao + ' ' + (t.atualizacoes || []).map(function (a) { return a.texto; }).join(' ')); }).slice(0, 25).map(function (t) { return { id: t.id, titulo: t.titulo, situacao: V.situacao(t).nome }; }),
        projetos: ps.filter(function (p) { return tem(p.nome + ' ' + p.descricao); }).slice(0, 15).map(function (p) { return { id: p.id, nome: p.nome }; }),
        reunioes: rs.filter(function (m) { return tem(m.titulo + ' ' + m.ata); }).slice(0, 15).map(function (m) { return { id: m.id, titulo: m.titulo, data: m.data }; }) };
    }
    if (!r) return 'Nada encontrado (inexistente ou sem permissão).';
    var txt = JSON.stringify(r); if (V.LGPD && V.LGPD.temDadoPaciente(txt) && V.LGPD.cfg().alertaPacientes !== false) return 'Conteúdo bloqueado: parece ter dado de paciente. Peça à pessoa para abrir o registro no VISION.';
    return txt.slice(0, 40000);
  };
  IA.contexto = function (opts) {
    opts = opts || {};
    var tarefas = V.tarefasVisiveis(), proj = V.projetosVisiveis(), users = V.usuariosVisiveis();
    var peso = function (t) { var s = V.situacao(t).id; return t.status === 'concluida' || t.status === 'cancelada' ? 9 : s === 'atrasada' ? 0 : s === 'vence' ? 1 : s === 'parada' ? 2 : 3; };
    var lim = opts.limite || 400, todas = tarefas; tarefas = tarefas.slice().sort(function (a, b) { return peso(a) - peso(b) || String(a.prazo || '9').localeCompare(String(b.prazo || '9')); });
    /* contagens feitas pelo sistema: a IA não precisa contar (e não erra) */
    var conta = function (l) {
      var r = { total: l.length, abertas: 0, atrasadas: 0, vencendo: 0, sem_atualizacao: 0, concluidas: 0, canceladas: 0 };
      l.forEach(function (t) { if (t.status === 'concluida') { r.concluidas++; return; } if (t.status === 'cancelada') { r.canceladas++; return; } r.abertas++; var s = V.situacao(t).id; if (s === 'atrasada') r.atrasadas++; else if (s === 'vence') r.vencendo++; else if (s === 'parada') r.sem_atualizacao++; });
      return r;
    };
    var dados = {
      indicadores: { geral: conta(todas), por_projeto: proj.map(function (p) { return Object.assign({ projeto: p.nome, progresso: V.progressoProjeto(p.id) }, conta(todas.filter(function (t) { return t.projetoId === p.id; }))); }),
        por_pessoa: users.map(function (u) { return Object.assign({ pessoa: u.nome }, conta(todas.filter(function (t) { return t.responsavelId === u.id; }))); }).filter(function (x) { return x.total; }) },
      acoes_fora_da_lista: Math.max(0, todas.length - lim),
      reunioes: V.reunioesVisiveis().sort(function (a, b) { return String(b.data).localeCompare(String(a.data)); }).slice(0, 30).map(function (r) { return { id: r.id, titulo: r.titulo, data: r.data, tem_ata: !!r.ata }; }),
      planejamento_estrategico: V.ESTR ? V.ESTR.resumoIA() : null,
      financeiro: V.FIN ? V.FIN.resumoIA() : null,
      instituicao: V.S.org.nome, usuario_atual: { nome: V.eu.nome, papel: V.nivelNome(V.eu), cargo: V.eu.cargo, email: V.eu.email },
      regras_cobranca: V.S.config.cobranca,
      pessoas: users.map(function (u) { return { id: u.id, nome: u.nome, cargo: u.cargo, papel: u.papel, setor: u.setor, email: u.email, chefe: V.nome(u.chefeId) }; }),
      projetos: proj.map(function (p) { return { id: p.id, nome: p.nome, chefe: V.nome(p.chefeId), coordenadores: (p.coordenadores || []).map(V.nome), status: p.status, inicio: p.inicio, fim: p.fim, descricao: (p.descricao || '').slice(0, 300) }; }),
      tarefas: tarefas.slice(0, lim).map(function (t) {
        var a = (t.atualizacoes || [])[0];
        return { id: t.id, titulo: t.titulo, projeto: (V.projeto(t.projetoId) || {}).nome, responsavel: V.nome(t.responsavelId), email_responsavel: (V.usuario(t.responsavelId) || {}).email, status: V.statusNome(t.status),
          prioridade: t.prioridade, prazo: t.prazo, progresso: t.progresso, situacao: V.situacao(t).nome, ultima_atualizacao: a ? (V.iso(a.em) + ': ' + a.texto.slice(0, 160)) : null, cobrancas: (t.cobrancas || []).length,
          w5h2: t.w5h2 && t.w5h2.why ? t.w5h2 : undefined };
      })
    };
    return JSON.stringify(dados);
  };
})();

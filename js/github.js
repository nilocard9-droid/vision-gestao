/* VISION — integração com o GitHub:
   1) instalar skills (SKILL.md) de repositórios públicos: o texto é mostrado ao administrador antes de ativar; nenhum script é executado;
   2) levar ações para issues de UM repositório privado da instituição e trazer issues como ações.
   No modo servidor o token fica no servidor (os navegadores veem ••••). Nomes de usuários cadastrados e anexos não seguem para o GitHub. */
(function () {
  'use strict';
  var V = window.V, esc = V.esc, ic = V.ic, G = V.GITHUB = {};
  var API = 'https://api.github.com';
  /* caminhos conferidos em nov/2026 */
  G.RECOMENDADAS = [
    ['phuryn/pm-skills', 'pm-execution/skills/summarize-meeting', 'Resumo de reunião com decisões e ações'],
    ['phuryn/pm-skills', 'pm-execution/skills/retro', 'Retrospectiva'],
    ['phuryn/pm-skills', 'pm-execution/skills/prioritization-frameworks', '9 métodos de priorização'],
    ['phuryn/pm-skills', 'pm-execution/skills/stakeholder-map', 'Mapa de partes interessadas'],
    ['phuryn/pm-skills', 'pm-execution/skills/brainstorm-okrs', 'Criação de OKRs'],
    ['anthropics/knowledge-work-plugins', 'operations/skills/status-report', 'Status report executivo'],
    ['anthropics/knowledge-work-plugins', 'operations/skills/risk-assessment', 'Avaliação de riscos'],
    ['anthropics/knowledge-work-plugins', 'operations/skills/process-optimization', 'Otimização de processos'],
    ['anthropics/knowledge-work-plugins', 'operations/skills/change-request', 'Solicitação de mudança'],
    ['anthropics/knowledge-work-plugins', 'operations/skills/capacity-plan', 'Plano de capacidade'],
    ['anthropics/knowledge-work-plugins', 'operations/skills/compliance-tracking', 'Rastreio de conformidade'],
    ['anthropics/knowledge-work-plugins', 'legal/skills/meeting-briefing', 'Preparação de reunião'],
    ['alirezarezvani/claude-skills', 'project-management/skills/meeting-analyzer', 'Análise de reuniões'],
    ['alirezarezvani/claude-skills', 'project-management/skills/senior-pm', 'Gerente de projetos sênior'],
    ['alirezarezvani/claude-skills', 'c-level-advisor/skills/decision-logger', 'Registro de decisões'],
    ['alirezarezvani/claude-skills', 'c-level-advisor/skills/chief-of-staff', 'Chefe de gabinete'],
    ['alirezarezvani/claude-skills', 'ra-qm-team/skills/capa-officer', 'CAPA'],
    ['alirezarezvani/claude-skills', 'ra-qm-team/skills/qms-audit-expert', 'Auditoria do sistema da qualidade'],
    ['alirezarezvani/claude-skills', 'ra-qm-team/skills/risk-management-specialist', 'Gestão de risco (dispositivos médicos)'],
    ['alirezarezvani/claude-skills', 'business-operations/skills/process-mapper', 'Mapeamento de processos']
  ];
  /* tudo que já vem incluído aparece na lista para atualizar */
  (V.SKILLS_GITHUB || []).forEach(function (b) { var cam = b.caminho.replace(/\/?SKILL\.md$/, ''); if (!G.RECOMENDADAS.some(function (r) { return r[0] === b.repo && r[1] === cam; })) G.RECOMENDADAS.push([b.repo, cam, b.nome]); });
  var LIVRES = /^(MIT|MIT-0|Apache-2\.0|BSD-2-Clause|BSD-3-Clause|ISC|CC0-1\.0|CC-BY-4\.0|Unlicense)$/i;

  G.cfg = function () { var c = V.S.config; c.github = c.github || { repo: '', token: '' }; return c.github; };
  G.configurado = function () { var c = G.cfg(); return !!(c.repo && c.token) && !V.modoDemo; };
  function srv() { return !!(V.SRV && V.SRV.ativo); }
  function req(caminho, op, comToken) {
    op = op || {}; var h = { accept: 'application/vnd.github+json' };
    if (op.corpo) h['content-type'] = 'application/json';
    if (comToken && !srv()) h.authorization = 'Bearer ' + G.cfg().token;
    return fetch((srv() ? '/api/github' : API) + caminho, { method: op.metodo || 'GET', headers: h, body: op.corpo ? JSON.stringify(op.corpo) : undefined })
      .then(function (r) {
        return r.text().then(function (t) {
          var j = {}; try { j = JSON.parse(t || '{}'); } catch (e) { /* texto */ }
          if (!r.ok) throw new Error('GitHub (' + r.status + '): ' + String(j.erro || j.message || t).slice(0, 200) + (r.status === 403 || r.status === 429 ? ' — pode ser limite de consultas; tente mais tarde.' : ''));
          return j;
        });
      }, function () { throw new Error('Sem conexão com o GitHub (internet ou firewall).'); });
  }

  /* ---------- skills ---------- */
  /* aceita: dono/repo · https://github.com/dono/repo[/tree|blob/ramo/caminho] */
  G.lerEndereco = function (s) {
    s = String(s || '').trim().replace(/^https?:\/\/(www\.)?github\.com\//i, '').replace(/[?#].*$/, '').replace(/\/+$/, '').replace(/\.git$/, '');
    var m = /^([\w.-]+)\/([\w.-]+)(?:\/(?:tree|blob)\/([^/]+)(?:\/(.*))?)?$/.exec(s);
    if (!m || /^\.+$/.test(m[1]) || /^\.+$/.test(m[2]) || /(^|\/)\.\.(\/|$)/.test(m[4] || '')) return null;
    return { repo: m[1] + '/' + m[2], ramo: m[3] || '', caminho: (m[4] || '').replace(/\/?SKILL\.md$/i, '') };
  };
  G.repoInfo = function (repo) {
    return req('/repos/' + repo).then(function (r) { var l = r.license && r.license.spdx_id; return { licenca: l && l !== 'NOASSERTION' ? l : '', estrelas: r.stargazers_count }; });
  };
  G.listarSkills = function (repo, ramo, pasta) {
    return req('/repos/' + repo + '/git/trees/' + encodeURIComponent(ramo || 'HEAD') + '?recursive=1').then(function (j) {
      return (j.tree || []).map(function (t) { return t.path; }).filter(function (p) { return /(^|\/)SKILL\.md$/i.test(p) && (!pasta || p.indexOf(pasta + '/') === 0); });
    });
  };
  function decod(b64) { var bin = atob(String(b64 || '').replace(/\s/g, '')), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder().decode(u); }
  G.interpretar = function (txt, caminho) {
    txt = String(txt || '').replace(/\r\n/g, '\n');
    var fm = /^---\s*\n([\s\S]*?)\n---\s*\n?/.exec(txt), cab = fm ? fm[1] : '';
    var campo = function (k) { var m = new RegExp('^' + k + ':[ \\t]*(.+)$', 'm').exec(cab); return m ? m[1].trim().replace(/^["']|["']$/g, '') : ''; };
    var corpo = fm ? txt.slice(fm[0].length) : txt;
    return { nome: (campo('name') || caminho.split('/').slice(-2)[0] || 'skill').slice(0, 80), quando: campo('description').slice(0, 300), licenca: campo('license'), texto: corpo.slice(0, 16000), cortada: corpo.length > 16000 };
  };
  G.lerSkill = function (repo, caminho, ramo) {
    var url = '/repos/' + repo + '/contents/' + caminho.split('/').map(encodeURIComponent).join('/') + (ramo ? '?ref=' + encodeURIComponent(ramo) : '');
    return Promise.all([G.repoInfo(repo), req(url)]).then(function (r) {
      if (Array.isArray(r[1]) || !r[1].content || r[1].size > 200000) throw new Error('Arquivo inválido ou grande demais.');
      var s = G.interpretar(decod(r[1].content), caminho);
      s.id = 'gh-' + (repo + '-' + caminho.replace(/\/?SKILL\.md$/i, '')).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(-70).replace(/^-/, '');
      s.repo = repo; s.caminho = caminho; s.sha = r[1].sha; s.estrelas = r[0].estrelas; s.licenca = LIVRES.test(s.licenca) ? s.licenca : r[0].licenca;
      return s;
    });
  };
  G.suspeita = function (t) { return /(ignore (all|any|previous)|ignore as instru|api[_ ]?key|curl\s+\S*http|base64 -d|exfiltrat|rm -rf|senha do usu)/i.test(t || ''); };
  G.instalar = function (s) {
    var l = (V.S.config.skills || []).filter(function (x) { return x.id !== s.id; });
    if (l.length >= 60) { V.toast('Limite de 60 skills instaladas.'); return false; }
    l.push({ id: s.id, nome: s.nome, quando: s.quando, texto: s.texto, repo: s.repo, caminho: s.caminho, sha: s.sha, licenca: s.licenca, ativa: true, em: new Date().toISOString(), porId: V.eu.id });
    V.S.config.skills = l; V.salvar(); V.registrar('Skill instalada do GitHub', s.repo + '/' + s.caminho); return true;
  };
  function revisar(s, depois) {
    V.janela({ titulo: 'Revisar skill: ' + s.nome, largo: true, voltar: true,
      corpo: '<p class="muted" style="margin-top:0">' + esc(s.repo) + ' · ' + esc(s.caminho) + ' · ★ ' + esc(s.estrelas) + ' · licença: <b>' + esc(s.licenca || 'não informada') + '</b></p>' +
        (LIVRES.test(s.licenca || '') ? '' : '<div class="notice warn">' + ic('alerta') + '<div>Licença aberta não identificada. Só instale se a instituição tiver permissão de uso.</div></div>') +
        (G.suspeita(s.texto) ? '<div class="notice bad">' + ic('alerta') + '<div>O texto tem trechos que merecem atenção (comandos, chaves ou ordens para ignorar regras). Leia com cuidado.</div></div>' : '') +
        '<div class="notice">' + ic('escudo') + '<div>Material de terceiros. A IA usa só como método: scripts não rodam e, com ela ativa, nenhum e-mail sai sozinho.' + (s.cortada ? ' O texto foi cortado em 16 mil caracteres.' : '') + '</div></div>' +
        '<pre style="max-height:42vh;overflow:auto;white-space:pre-wrap;font-size:12.5px">' + esc(s.texto) + '</pre>',
      rodape: '<button class="btn" data-c>Cancelar</button><button class="btn primary" data-ok>' + ic('check') + 'Instalar e ativar</button>',
      aoAbrir: function (el, f) {
        el.querySelector('[data-c]').onclick = f;
        el.querySelector('[data-ok]').onclick = function () { if (!G.instalar(s)) return; f(); V.toast('Skill instalada.'); if (depois) depois(); };
      } });
  }

  /* ---------- issues ---------- */
  function exigirPrivado() {
    return req('/repos/' + G.cfg().repo, null, true).then(function (r) {
      if (r.private !== true) throw new Error('O repositório é público. Use um repositório privado: ações do hospital não podem ficar abertas na internet.');
      if (r.has_issues === false) throw new Error('As issues estão desligadas nesse repositório.');
      return r;
    });
  }
  function semNomes(t) {
    t = String(t || '');
    V.S.usuarios.slice().sort(function (a, b) { return String(b.nome).length - String(a.nome).length; }).forEach(function (u) { if (u.nome && u.nome.length > 3) t = t.split(u.nome).join('[pessoa]'); });
    return t.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[e-mail]').replace(/@(?=\w)/g, '@​');
  }
  G.tituloIssue = function (t) { return semNomes(t.titulo).slice(0, 240); };
  G.corpoIssue = function (t) {
    var w = t.w5h2 || {}, l = ['**Prazo:** ' + (t.prazo || '—'), '**Prioridade:** ' + (t.prioridade || '—'), '**Situação:** ' + V.statusNome(t.status) + ' (' + (t.progresso || 0) + '%)'];
    [['what', 'O quê'], ['why', 'Por quê'], ['where', 'Onde'], ['when', 'Quando'], ['how', 'Como'], ['howMuch', 'Quanto']].forEach(function (k) { if (w[k[0]]) l.push('**' + k[1] + ':** ' + w[k[0]]); });
    return semNomes(l.join('\n')) + '\n\n<!-- vision:' + t.id + ' -->';
  };
  G.enviarAcoes = function (ts) {
    if (!G.configurado()) return Promise.reject(new Error('GitHub não configurado (Configurações › Integrações).'));
    if (!V.ehGestor()) return Promise.reject(new Error('Só diretores enviam ações ao GitHub.'));
    var risco = ts.filter(function (t) { return V.LGPD.temDadoPaciente(t.titulo + ' ' + JSON.stringify(t.w5h2 || {})); });
    if (risco.length) return Promise.reject(new Error('Parece haver dado de paciente em: ' + risco.map(function (t) { return t.titulo; }).slice(0, 3).join('; ') + '. Nada foi enviado.'));
    return exigirPrivado().then(function () {
      var n = 0, base = '/repos/' + G.cfg().repo + '/issues';
      return ts.reduce(function (p, t) {
        return p.then(function () {
          var feito = t.status === 'concluida' || t.status === 'cancelada', mesmo = t.github && t.github.repo === G.cfg().repo;
          var d = { title: G.tituloIssue(t), body: G.corpoIssue(t) };
          return (mesmo ? req(base + '/' + t.github.numero, { metodo: 'PATCH', corpo: Object.assign(d, { state: feito ? 'closed' : 'open' }) }, true) : req(base, { metodo: 'POST', corpo: d }, true)).then(function (j) {
            t.github = { repo: G.cfg().repo, numero: j.number, url: j.html_url, em: new Date().toISOString() }; n++; V.salvar();
            if (!mesmo && feito) return req(base + '/' + j.number, { metodo: 'PATCH', corpo: { state: 'closed' } }, true);
          });
        });
      }, Promise.resolve()).then(function () { V.registrar('Ações enviadas ao GitHub', n + ' issue(s) em ' + G.cfg().repo); return n; });
    });
  };
  /* botão da ficha da ação: sempre confirma, porque o dado sai da instituição */
  G.confirmarEnvio = function (ts, depois) {
    V.confirmar('Enviar ' + ts.length + ' ação(ões) como issue para ' + G.cfg().repo + ' no GitHub? Vão título, prazo, prioridade, situação e 5W2H, sem nomes de usuários nem anexos.', 'Enviar').then(function (ok) {
      if (!ok) return; V.toast('Enviando ao GitHub…');
      G.enviarAcoes(ts).then(function (n) { V.toast(n + ' issue(s) no GitHub.'); if (depois) depois(); }).catch(function (e) { V.toast(e.message); });
    });
  };
  G.importar = function () {
    return exigirPrivado().then(function () { return req('/repos/' + G.cfg().repo + '/issues?state=open&per_page=100', null, true); }).then(function (l) {
      return l.filter(function (i) { return !i.pull_request && !/<!-- vision:/.test(i.body || '') && !V.S.tarefas.some(function (t) { return t.github && t.github.numero === i.number && t.github.repo === G.cfg().repo; }); });
    });
  };
  function janelaImportar(lista) {
    if (!lista.length) { V.toast('Nenhuma issue nova para importar.'); return; }
    V.janela({ titulo: 'Importar ' + lista.length + ' issue(s) como ações', largo: true,
      corpo: '<label class="field"><span>Projeto</span><select class="input" data-p>' + V.opcoes(V.projetosVisiveis().map(function (p) { return { id: p.id, nome: p.nome }; }), '', 'Sem projeto') + '</select></label><div class="att-list" style="max-height:46vh;overflow:auto;margin-top:10px">' + lista.map(function (i, k) { return '<label class="att"><input type="checkbox" data-i="' + k + '" checked><div class="tt"><b>' + esc(i.title) + '</b><small>#' + esc(i.number) + '</small></div></label>'; }).join('') + '</div><p class="muted">As ações entram sob sua responsabilidade, com prazo em 7 dias. Ajuste depois.</p>',
      rodape: '<button class="btn" data-c>Cancelar</button><button class="btn primary" data-ok>Importar</button>',
      aoAbrir: function (el, f) {
        el.querySelector('[data-c]').onclick = f;
        el.querySelector('[data-ok]').onclick = function () {
          var pid = el.querySelector('[data-p]').value, n = 0;
          V.$$('[data-i]:checked', el).forEach(function (c) {
            var i = lista[+c.dataset.i];
            var t = V.criarTarefaDe({ titulo: i.title, responsavelId: V.eu.id, prazo: V.iso(new Date(Date.now() + 7 * 864e5)), prioridade: 'media', what: String(i.body || '').slice(0, 1500) }, pid, 'github');
            t.github = { repo: G.cfg().repo, numero: i.number, url: i.html_url, em: new Date().toISOString() }; n++;
          });
          V.salvar(); V.registrar('Issues importadas do GitHub', n + ' ação(ões)'); f(); V.toast(n + ' ação(ões) criadas.');
        };
      } });
  }

  /* ---------- Configurações › Integrações ---------- */
  G.tela = function (c) {
    function desenhar() {
      var g = G.cfg(), inst = V.SKILLS.externas();
      c.innerHTML = '<div class="dash"><div class="card s7"><h2>' + ic('ia') + 'Skills do GitHub</h2><p class="muted" style="margin-top:0">O VISION já traz <b>' + V.SKILLS.base().length + ' skills de gestão</b> próprias e <b>' + (V.SKILLS_GITHUB || []).length + ' do GitHub</b> já ativas. Aqui você instala outras, de qualquer repositório público.</p>' +
        '<div class="row"><input class="input" data-url placeholder="dono/repositório ou link do GitHub" style="flex:1;min-width:220px"><button class="btn primary" data-buscar>' + ic('busca') + 'Procurar skills</button></div><div data-achadas style="margin-top:10px"></div>' +
        '<h3 style="margin:16px 0 8px;font-size:15px">Já incluídas (atualize quando o autor publicar versão nova)</h3><div class="att-list" style="max-height:300px;overflow:auto">' + G.RECOMENDADAS.map(function (r, i) { return '<div class="att" style="cursor:default"><div class="tt"><b>' + esc(r[2]) + '</b><small>' + esc(r[0]) + '</small></div><button class="btn sm" data-rec="' + i + '">Ver e atualizar</button></div>'; }).join('') + '</div></div>' +
        '<div class="card s5"><h2>' + ic('projetos') + 'Issues do GitHub</h2><div class="grid"><label class="field"><span>Repositório privado (dono/nome)</span><input class="input" name="repo" value="' + esc(g.repo) + '" placeholder="hospital/gestao"></label>' +
        '<label class="field"><span>Token fine-grained, só Issues (leitura e escrita)</span><input class="input" type="password" name="token" autocomplete="new-password" value="' + esc(g.token) + '"></label>' +
        '<div class="notice warn">' + ic('escudo') + '<div>O GitHub fica fora do Brasil. Só diretores enviam; repositório público é recusado; nomes de usuários cadastrados viram [pessoa]. Combine com o encarregado (DPO) antes de usar.</div></div>' +
        '<div class="row"><button class="btn primary" data-sv>' + ic('check') + 'Salvar</button><button class="btn" data-ts>Testar</button><button class="btn" data-im>Importar issues</button></div><div data-res class="muted"></div></div></div>' +
        '<div class="card s12"><h2>' + ic('lista') + 'Skills do GitHub (' + inst.length + ')</h2>' + (inst.length ? '<div class="att-list">' + inst.map(function (s) { return '<div class="att" style="cursor:default"><div class="tt"><b>' + esc(s.nome) + '</b><small>' + esc(s.repo) + ' · ' + esc(s.licenca || 'licença não informada') + '</small></div><button class="btn sm" data-lig="' + esc(s.id) + '">' + (s.ativa === false ? 'Ativar' : 'Pausar') + '</button>' + (s.incluida ? '<span class="badge">incluída</span>' : '<button class="btn sm ghost danger" data-del="' + esc(s.id) + '" aria-label="Remover">' + ic('lixo', 'ic-sm') + '</button>') + '</div>'; }).join('') + '</div>' : '<div class="empty">Nenhuma skill instalada do GitHub.</div>') + '</div></div>';
      var q = function (s) { return c.querySelector(s); }, res = q('[data-res]'), falha = function (e) { V.toast(e.message); };
      q('[data-buscar]').onclick = function () {
        var e = G.lerEndereco(q('[data-url]').value), al = q('[data-achadas]'); if (!e) { V.toast('Endereço do GitHub inválido.'); return; }
        al.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
        G.listarSkills(e.repo, e.ramo, e.caminho).then(function (l) {
          al.innerHTML = l.length ? '<p class="muted">' + l.length + ' skill(s) em ' + esc(e.repo) + '</p><div class="att-list" style="max-height:260px;overflow:auto">' + l.slice(0, 400).map(function (p, i) { return '<div class="att" style="cursor:default"><div class="tt"><b>' + esc(p.split('/').slice(-2)[0]) + '</b><small>' + esc(p) + '</small></div><button class="btn sm" data-ach="' + i + '">Ver</button></div>'; }).join('') + '</div>' : '<div class="empty">Nenhum SKILL.md encontrado.</div>';
          V.$$('[data-ach]', al).forEach(function (b) { b.onclick = function () { G.lerSkill(e.repo, l[+b.dataset.ach], e.ramo).then(function (s) { revisar(s, desenhar); }).catch(falha); }; });
        }).catch(function (x) { al.textContent = x.message; });
      };
      V.$$('[data-rec]', c).forEach(function (b) { b.onclick = function () { var r = G.RECOMENDADAS[+b.dataset.rec]; b.disabled = true; G.lerSkill(r[0], (r[1] ? r[1] + '/' : '') + 'SKILL.md').then(function (s) { revisar(s, desenhar); }).catch(falha).finally(function () { b.disabled = false; }); }; });
      V.$$('[data-lig]', c).forEach(function (b) { b.onclick = function () { var id = b.dataset.lig, s = (V.S.config.skills || []).find(function (x) { return x.id === id; }); if (s) s.ativa = s.ativa === false; else { var p = V.S.config.skillsPausadas || []; V.S.config.skillsPausadas = p.indexOf(id) >= 0 ? p.filter(function (x) { return x !== id; }) : p.concat([id]); } V.salvar(); desenhar(); }; });
      V.$$('[data-del]', c).forEach(function (b) { b.onclick = function () { V.confirmar('Remover esta skill?', 'Remover').then(function (ok) { if (!ok) return; V.S.config.skills = V.S.config.skills.filter(function (x) { return x.id !== b.dataset.del; }); V.salvar(); desenhar(); }); }; });
      function guardar() {
        var v = q('[name=repo]').value.trim(), e = v ? G.lerEndereco(v) : { repo: '' }; if (!e) { V.toast('Use o formato dono/repositório.'); return false; }
        var k = G.cfg(); k.repo = e.repo; k.token = q('[name=token]').value.trim(); V.salvar(); V.registrar('Integração GitHub configurada', k.repo); return true;
      }
      q('[data-sv]').onclick = function () { if (guardar()) V.toast('Integração salva.'); };
      q('[data-ts]').onclick = function () { if (!guardar()) return; res.textContent = 'Testando…'; setTimeout(function () { exigirPrivado().then(function () { res.textContent = 'Conectado a ' + G.cfg().repo + ' (privado).'; }).catch(function (e) { res.textContent = e.message; }); }, 1500); };
      q('[data-im]').onclick = function () { G.importar().then(janelaImportar).catch(falha); };
    }
    desenhar();
  };
})();

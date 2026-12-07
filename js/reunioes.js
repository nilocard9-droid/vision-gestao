/* VISION — reuniões: gravação de áudio, transcrição (ao vivo no navegador ou por API) e ATA automática com IA. */
(function () {
  'use strict';
  var V = window.V, esc = V.esc, ic = V.ic, X = V.X, IA = V.IA, T = V.telas;

  function visiveis() {
    if (V.ehGestor()) return V.S.reunioes.slice();
    var ps = V.projetosVisiveis().map(function (p) { return p.id; });
    return V.S.reunioes.filter(function (r) { return r.criadorId === V.eu.id || (r.participantes || []).indexOf(V.eu.id) >= 0 || (r.projetoId && ps.indexOf(r.projetoId) >= 0); });
  }
  V.reunioesVisiveis = visiveis;
  function fmtTempo(s) { s = Math.floor(s); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }

  T.reunioes = function (main) {
    var rs = visiveis().sort(function (a, b) { return String(b.data).localeCompare(String(a.data)); });
    main.insertAdjacentHTML('beforeend', '<div class="row" style="margin-bottom:14px"><p class="page-intro" style="margin:0;flex:1">Grave a reunião, obtenha a transcrição e gere a <b>ATA automaticamente</b> — com deliberações que viram ações com responsável e prazo.</p><button class="btn primary" data-nova>' + ic('mais') + 'Nova reunião</button></div>' +
      (rs.length ? '<div class="proj-grid">' + rs.map(function (r) {
        var acoes = (r.acoes || []).length, criadas = (r.acoes || []).filter(function (a) { return a.tarefaId; }).length;
        return '<a class="card proj lift" href="#/reunioes/' + r.id + '" style="text-decoration:none;color:inherit"><div class="ph">' + ic('reuniao') + '<h3>' + esc(r.titulo) + '</h3>' + (r.ata ? '<span class="badge b-ok">ATA pronta</span>' : '<span class="badge b-warn">Sem ATA</span>') + '</div>' +
          '<p>' + ic('cal', 'ic-sm') + ' ' + V.dataHora(r.data) + (r.local ? ' · ' + esc(r.local) : '') + '</p>' + (r.projetoId ? '<p class="muted">Projeto: ' + esc((V.projeto(r.projetoId) || {}).nome || '') + '</p>' : '') +
          '<div class="row"><span class="avs">' + (r.participantes || []).slice(0, 6).map(function (u) { return V.avatar(u, 'sm'); }).join('') + '</span><span class="spacer"></span>' + (acoes ? '<span class="badge">' + criadas + '/' + acoes + ' ações já criadas</span>' : '') + '</div></a>';
      }).join('') + '</div>' : '<div class="card empty">' + ic('reuniao') + 'Nenhuma reunião registrada.</div>'));
    main.querySelector('[data-nova]').onclick = function () { formReuniao(); };
  };

  function formReuniao(id) {
    var r = id ? V.S.reunioes.find(function (x) { return x.id === id; }) : null, d = r || { data: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16), participantes: [V.eu.id] };
    var users = V.usuariosVisiveis();
    V.janela({ titulo: r ? 'Editar reunião' : 'Nova reunião', largo: true,
      corpo: '<div class="grid"><label class="field"><span>Título / assunto *</span><input class="input" name="titulo" value="' + esc(d.titulo || '') + '" placeholder="Ex.: Reunião mensal da Qualidade"></label>' +
        '<div class="grid g3"><label class="field"><span>Data e hora</span><input class="input" type="datetime-local" name="data" value="' + esc((d.data || '').slice(0, 16)) + '"></label><label class="field"><span>Local / meio</span><input class="input" name="local" value="' + esc(d.local || '') + '" placeholder="Sala da diretoria / Teams"></label>' +
        '<label class="field"><span>Projeto</span><select class="input" name="projetoId">' + V.opcoes(V.projetosVisiveis().map(function (p) { return { id: p.id, nome: p.nome }; }), d.projetoId, 'Nenhum') + '</select></label></div>' +
        '<label class="field"><span>Pauta</span><textarea class="input" name="pauta" rows="3" placeholder="1. …&#10;2. …">' + esc(d.pauta || '') + '</textarea></label>' +
        '<div class="field"><span>Participantes</span><div class="user-pick" style="max-height:190px;display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">' + users.map(function (u) { return '<label class="row" style="gap:8px;padding:4px 6px;cursor:pointer"><input type="checkbox" name="part" value="' + u.id + '"' + ((d.participantes || []).indexOf(u.id) >= 0 ? ' checked' : '') + '>' + V.avatar(u.id, 'sm') + '<span>' + esc(u.nome) + '</span></label>'; }).join('') + '</div></div>' +
        '<label class="field"><span>Convidados externos (nomes, separados por vírgula)</span><input class="input" name="externos" value="' + esc(d.externos || '') + '"></label></div>',
      rodape: (r ? '<button class="btn danger" data-del>' + ic('lixo') + 'Excluir</button><span class="spacer"></span>' : '') + '<button class="btn" data-c>Cancelar</button><button class="btn primary" data-ok>' + ic('check') + (r ? 'Salvar' : 'Criar e abrir sala') + '</button>',
      aoAbrir: function (el, fechar) {
        var f = function (n) { return el.querySelector('[name="' + n + '"]'); };
        el.querySelector('[data-c]').onclick = fechar;
        var del = el.querySelector('[data-del]'); if (del) del.onclick = function () { V.confirmar('Excluir esta reunião e sua gravação?', 'Excluir').then(function (ok) { if (!ok) return; if (r.audioId) V.arq.apagar(r.audioId); (r.audiosAnteriores || []).forEach(function (a) { V.arq.apagar(a); }); if (r.gravParcial) apagarPartes(r.id, r.gravParcial.partes); V.S.reunioes = V.S.reunioes.filter(function (x) { return x.id !== r.id; }); V.salvar(); fechar(); location.hash = '#/reunioes'; }); };
        el.querySelector('[data-ok]').onclick = function () {
          if (!f('titulo').value.trim()) { V.toast('Informe o título.'); return; }
          var o = r || { id: V.uid(), criadorId: V.eu.id, criadoEm: new Date().toISOString(), transcricao: '', ata: '', acoes: [] };
          o.titulo = f('titulo').value.trim(); o.data = f('data').value; o.local = f('local').value.trim(); o.projetoId = f('projetoId').value; o.pauta = f('pauta').value; o.externos = f('externos').value.trim();
          o.participantes = V.$$('[name="part"]:checked', el).map(function (c) { return c.value; });
          if (!r) V.S.reunioes.push(o); V.salvar(); V.registrar(r ? 'Reunião editada' : 'Reunião criada', o.titulo); fechar();
          if (r) V.rota(); else location.hash = '#/reunioes/' + o.id;
        };
      } });
  }

  /* ----- sala da reunião ----- */
  var gravacao = null; // estado global da gravação (continua se trocar de tela)
  function decorrido(g) { return Math.max(0, (Date.now() - g.ini - g.pausaTotal - (g.pausadoEm ? Date.now() - g.pausadoEm : 0)) / 1000); }
  function infoProv(provT, SR) {
    if (provT === 'navegador') return SR ? '<span style="color:var(--warn)">' + ic('alerta', 'ic-sm') + ' Transcrição ao vivo pelo navegador: o áudio é enviado ao Google (Chrome) ou à Microsoft (Edge).</span> Para manter tudo no hospital, escolha "No próprio computador" em Configurações › IA.' : 'Este navegador não transcreve ao vivo: use Edge/Chrome ou escolha outra opção em Configurações › IA.';
    if (provT === 'local') return 'Ao parar, a gravação é transcrita no próprio computador (nada sai do hospital) e o português é ajustado.';
    return 'Ao parar, o áudio é transcrito por ' + (provT === 'openai' ? 'OpenAI (' + esc(V.S.config.transcricao.modeloOpenai || 'gpt-4o-transcribe') + ')' : 'Google Gemini') + ' e o português é ajustado.';
  }
  /* mantém a tela ligada enquanto grava (notebook em repouso para a gravação) */
  function manterAcordado(g) { if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').then(function (w) { g.wl = w; }).catch(function () { /* sem suporte */ }); }
  function soltarTela(g) { if (g.wl) { g.wl.release().catch(function () { /* ok */ }); g.wl = null; } }
  document.addEventListener('visibilitychange', function () { if (gravacao && document.visibilityState === 'visible' && (!gravacao.wl || gravacao.wl.released)) manterAcordado(gravacao); if (gravacao && document.visibilityState === 'hidden') salvarParcial(gravacao); });
  window.addEventListener('beforeunload', function (e) { if (gravacao) { salvarParcial(gravacao); e.preventDefault(); e.returnValue = ''; } });
  /* salva a gravação em partes a cada 20 s: se algo travar, o que foi gravado não se perde */
  function salvarParcial(g) {
    if (!g) return Promise.resolve();
    g.fila = g.fila.then(function () {
      var ate = g.pedacos.length, novos = g.pedacos.slice(g.salvos); if (!novos.length) return;
      var n = g.parte;
      return V.arq.salvar('recparte-' + g.reuniaoId + '-' + n, new Blob(novos, { type: g.mime })).then(function () {
        g.salvos = ate; g.parte = n + 1;
        var rr = V.S.reunioes.find(function (x) { return x.id === g.reuniaoId; });
        if (rr && gravacao === g) { rr.gravParcial = { partes: g.parte, mime: g.mime, ini: new Date(g.ini).toISOString(), segundos: Math.round(decorrido(g)) }; V.salvar(); }
      });
    }).catch(function () { /* tenta de novo no próximo ciclo */ });
    return g.fila;
  }
  function apagarPartes(rid, n) { for (var i = 0; i < (n || 0) + 2; i++) V.arq.apagar('recparte-' + rid + '-' + i).catch(function () { /* ok */ }); }
  T.reuniao = function (main, params, id) {
    var r = V.S.reunioes.find(function (x) { return x.id === id; });
    if (!r || visiveis().indexOf(r) < 0) { main.insertAdjacentHTML('beforeend', '<div class="card empty">Reunião não encontrada ou sem acesso.</div>'); return; }
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition, provT = IA.provTranscricao();
    main.insertAdjacentHTML('beforeend',
      '<div class="row" style="margin-bottom:14px"><a class="btn sm" href="#/reunioes">' + ic('voltar', 'ic-sm') + 'Reuniões</a><span class="muted">' + ic('cal', 'ic-sm') + ' ' + V.dataHora(r.data) + (r.local ? ' · ' + esc(r.local) : '') + '</span><span class="spacer"></span><button class="btn" data-ed>' + ic('editar') + 'Dados da reunião</button></div>' +
      '<div class="dash"><div class="s5" style="display:grid;gap:14px;align-content:start">' +
      '<div class="card"><h2>' + ic('reuniao') + 'Gravação</h2><div class="rec"><button class="rec-btn" data-rec aria-label="Gravar">' + ic('reuniao') + '</button><div class="rec-time num" data-tempo>00:00</div><div class="wave" data-wave>' + new Array(28).join('<i></i>') + '<i></i></div>' +
      '<small class="muted" data-info>' + infoProv(provT, SR) + '</small>' +
      '<div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap"><button class="btn sm" data-pausa hidden></button><label class="row" data-chamada-w style="gap:6px;font-size:13px;cursor:pointer" title="Para reuniões por Teams/Meet/Zoom: grava também a voz de quem está do outro lado"><input type="checkbox" data-chamada>' + ic('equipe', 'ic-sm') + 'Incluir o som da chamada</label></div>' +
      '<div data-recup></div>' +
      '<div class="row" style="justify-content:center;flex-wrap:wrap"><label class="btn sm">' + ic('subir', 'ic-sm') + 'Enviar arquivo de áudio<input type="file" accept="audio/*,video/*" hidden data-upaudio></label>' + (r.audioId ? '<button class="btn sm" data-ouvir>' + ic('play', 'ic-sm') + 'Ouvir gravação</button><button class="btn sm" data-retrans>' + ic('atualizar', 'ic-sm') + 'Transcrever gravação</button>' + (V.VOZ && V.VOZ.permitido() ? '<button class="btn sm" data-falar title="Separa as vozes no próprio computador e reconhece quem tem a voz cadastrada">' + ic('equipe', 'ic-sm') + 'Separar quem falou</button>' : '') : '') + '</div><audio data-player controls hidden style="width:100%"></audio></div></div>' +
      '<div class="card"><div class="card-head"><h2>' + ic('arquivo') + 'Transcrição</h2><small class="muted" data-palavras></small><button class="btn sm" data-revisar title="Corrige pontuação, acentos e parágrafos sem mudar o que foi dito">' + ic('ia', 'ic-sm') + 'Ajustar português</button></div><div data-falantes></div><textarea class="input" data-trans rows="12" placeholder="A transcrição aparece aqui. Você também pode colar ou digitar anotações.">' + esc(r.transcricao || '') + '</textarea><div data-orig></div>' +
      (r.pauta ? '<details style="margin-top:10px"><summary class="muted" style="cursor:pointer">Pauta</summary><p style="white-space:pre-wrap">' + esc(r.pauta) + '</p></details>' : '') + '</div></div>' +
      '<div class="s7" style="display:grid;gap:14px;align-content:start"><div class="card"><div class="card-head"><h2>' + ic('pdf') + 'ATA da reunião</h2><button class="btn ai-btn" data-gerar>' + ic('ia') + (r.ata ? 'Refazer ATA' : 'Gerar ATA com IA') + '</button></div><div data-ata></div></div>' +
      '<div class="card"><div class="card-head"><h2>' + ic('tarefas') + 'Ações deliberadas</h2><button class="btn sm" data-addacao title="Acrescenta uma linha a esta lista">' + ic('mais', 'ic-sm') + 'Adicionar linha</button><button class="btn sm primary" data-criar title="Leva as ações desta lista para a tela Ações, com responsável e prazo">' + ic('check', 'ic-sm') + '<span data-criar-txt>Registrar no VISION</span></button></div><p class="muted" data-ajuda-acoes style="margin:0 0 10px;font-size:13px"></p><div class="row end" data-saida-acoes hidden style="margin-bottom:8px">' + X.botoesSaida() + '</div><div data-acoes></div></div></div></div>');
    var q = function (s) { return main.querySelector(s); }, trans = q('[data-trans]');
    q('[data-ed]').onclick = function () { formReuniao(r.id); };
    function contar() { var n = (trans.value.match(/\S+/g) || []).length; q('[data-palavras]').textContent = n ? n + ' palavras' : ''; }
    trans.addEventListener('input', V.debounce(function () { r.transcricao = trans.value; V.salvar(); contar(); }, 400)); contar();

    function mapaHtml(mapa, paraDoc) {
      if (!mapa || !mapa.length) return '';
      var lista = function (cls, rot, itens) { return itens && itens.length ? '<div class="mm-grupo ' + cls + '"><b>' + rot + '</b><ul>' + itens.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : ''; };
      if (paraDoc) return '<h2>Mapa da reunião</h2>' + mapa.map(function (t) { return '<h3>' + esc(t.topico) + '</h3>' + lista('', 'Discussão', t.pontos) + lista('', 'Decisões', t.decisoes) + lista('', 'Ações', t.acoes); }).join('');
      return '<div class="mapa-reuniao"><div class="mm-raiz">' + esc(r.titulo) + '<small>' + V.dataHora(r.data) + '</small></div><div class="mm-ramos">' + mapa.map(function (t, k) {
        return '<div class="mm-topico" style="--mm:' + V.cores[k % V.cores.length] + '"><div class="mm-tit">' + esc(t.topico) + '</div>' + lista('pt', 'Discussão', t.pontos) + lista('dec', '✔ Decisões', t.decisoes) + lista('ac', '➜ Ações', t.acoes) + '</div>';
      }).join('') + '</div></div>';
    }
    function ataHtml() {
      if (!r.ata) return '<div class="empty">' + ic('ia') + 'Grave ou cole a transcrição e clique em <b>Gerar ATA com IA</b>.</div>';
      return conferenciaHtml() + (r.mapa && r.mapa.length ? '<div class="seg" style="margin-bottom:10px"><button data-vista-ata="ata" aria-pressed="' + (vistaAta === 'ata') + '">' + ic('arquivo', 'ic-sm') + 'ATA</button><button data-vista-ata="mapa" aria-pressed="' + (vistaAta === 'mapa') + '">' + ic('hierarquia', 'ic-sm') + 'Mapa da reunião</button></div>' : '') +
        (vistaAta === 'mapa' && r.mapa && r.mapa.length ? mapaHtml(r.mapa) : '<div class="doc" style="max-height:560px;overflow:auto;padding-right:6px">' + V.md(r.ata) + '</div>') + '<div class="row end" style="margin-top:12px"><button class="btn sm" data-ska="follow-up">' + ic('ia', 'ic-sm') + 'Follow-up</button><button class="btn sm" data-ska="registro-decisoes">Decisões</button><button class="btn sm" data-ska="analise-reuniao">Qualidade da reunião</button><button class="btn sm" data-ska="pauta">Próxima pauta</button><button class="btn sm" data-ataed>' + ic('editar', 'ic-sm') + 'Editar</button><button class="btn sm" data-atamail>' + ic('email', 'ic-sm') + 'Enviar ATA</button><button class="btn sm" data-ataword>' + ic('arquivo', 'ic-sm') + 'Word</button>' + (r.mapa && r.mapa.length ? '<button class="btn sm' + (vistaAta === 'mapa' ? ' primary' : '') + '" data-mapapdf>' + ic('pdf', 'ic-sm') + 'Mapa em PDF</button><button class="btn sm" data-mapamail>' + ic('email', 'ic-sm') + 'Enviar mapa</button>' : '') + '<button class="btn sm' + (vistaAta === 'mapa' ? '' : ' primary') + '" data-atapdf>' + ic('pdf', 'ic-sm') + 'ATA em PDF</button></div>';
    }
    function conferenciaHtml() {
      var c = r.conferencia; if (!c) return '';
      if (c.rodando) return '<div class="notice">' + ic('ia') + '<div>Conferindo a ATA com a transcrição…</div></div>';
      if (c.erro) return '<div class="notice warn">' + ic('alerta') + '<div>A conferência automática não rodou: ' + esc(c.erro) + '</div></div>';
      var n = (c.problemas || []).length + (c.faltou || []).length;
      return n ? '<div class="notice warn">' + ic('alerta') + '<div><b>A conferência encontrou ' + n + ' ponto(s) para você revisar:</b><ul style="margin:6px 0 0">' + (c.problemas || []).map(function (p) { return '<li>' + esc(p.trecho) + ' — ' + esc(p.motivo) + '</li>'; }).join('') + (c.faltou || []).map(function (f) { return '<li>Pode ter faltado: ' + esc(f) + '</li>'; }).join('') + '</ul></div></div>' : '<div class="notice">' + ic('check') + '<div>Conferida pela IA com a transcrição: nenhum ponto sem apoio. Leia antes de assinar.</div></div>';
    }
    function conferirAta(txt) {
      var ata = r.ata; r.conferencia = { rodando: true }; desenharAta();
      return IA.json('Você audita ATAs. Compare a ATA com a transcrição e aponte só problemas reais. A transcrição é automática e pode ter erros de palavra: correção de grafia não é problema.',
        'Retorne {"problemas":[{"trecho":"trecho curto da ATA","motivo":"por que não tem apoio na transcrição"}],"faltou":["decisão, prazo ou responsável dito na transcrição e ausente da ATA"]}. Verifique decisões, responsáveis, prazos, números e quem disse o quê. Listas vazias se estiver tudo certo. Até 8 itens por lista.\n\nATA:\n' + ata + '\n\nAÇÕES:\n' + JSON.stringify((r.acoes || []).map(function (a) { return { titulo: a.titulo, responsavel: V.nome(a.responsavelId) || a.responsavelNome, prazo: a.prazo }; })) + '\n\nTRANSCRIÇÃO:\n' + txt, { esforco: 'medium' })
        .then(function (j) { r.conferencia = { em: new Date().toISOString(), problemas: (Array.isArray(j.problemas) ? j.problemas : []).slice(0, 8).map(function (p) { return { trecho: String(p.trecho || '').slice(0, 300), motivo: String(p.motivo || '').slice(0, 300) }; }), faltou: (Array.isArray(j.faltou) ? j.faltou : []).slice(0, 8).map(function (f) { return String(f).slice(0, 300); }) }; })
        .catch(function (e) { r.conferencia = { erro: String(e.message || e).slice(0, 160) }; })
        .then(function () { V.salvar(); if (document.contains(q('[data-ata]'))) desenharAta(); });
    }
    var vistaAta = 'ata';
    if (r.conferencia && r.conferencia.rodando) r.conferencia = null; // conferência interrompida
    function emailsPart() { return (r.participantes || []).map(function (u) { return (V.usuario(u) || {}).email; }).filter(function (e, i, l) { return e && l.indexOf(e) === i; }); }
    function corpoAta() { return V.md(r.ata) + mapaHtml(r.mapa, true) + '<div class="ass">' + (r.participantes || []).map(function (u) { return '<div>' + esc(V.nome(u)) + '</div>'; }).join('') + '</div>'; }
    function desenharAta() {
      var el = q('[data-ata]'); el.innerHTML = ataHtml();
      V.$$('[data-ska]', el).forEach(function (bt) { bt.onclick = function () {
        var ped = { 'follow-up': 'Prepare o follow-up desta reunião, sem enviar nada.', 'registro-decisoes': 'Monte o registro de decisões desta reunião em planilha.', 'analise-reuniao': 'Analise a qualidade desta reunião.', pauta: 'Monte a pauta da próxima reunião a partir desta ATA.' }[bt.dataset.ska];
        V.LGPD.conferirTexto(r.ata).then(function (ok) { if (ok) V.assistenteCom(ped + '\n\nATA — ' + r.titulo + ':\n' + r.ata.slice(0, 30000), [], bt.dataset.ska); });
      }; });
      V.$$('[data-vista-ata]', el).forEach(function (bt) { bt.onclick = function () { vistaAta = bt.dataset.vistaAta; desenharAta(); }; });
      var b = function (s, fn) { var x = el.querySelector(s); if (x) x.onclick = fn; };
      var bm = el.querySelector('[data-mapapdf]'); if (bm) bm.onclick = function () { bm.disabled = true; V.MAPA_PDF.baixar(r).then(function () { bm.disabled = false; }); };
      var ataSaida = function () { return { titulo: 'ATA — ' + r.titulo, subtitulo: V.dataHora(r.data) + (r.local ? ' · ' + r.local : ''), html: corpoAta(), para: emailsPart(), corpo: 'Olá,\n\nSegue em anexo a ATA da reunião "' + r.titulo + '", de ' + V.dataHora(r.data) + '.\n\n—\nEnviado pelo VISION · ' + V.S.org.nome }; };
      b('[data-atapdf]', function () { var s = ataSaida(); X.pdf(s.titulo, s.subtitulo, s.html); });
      b('[data-mapamail]', function () { X.mandarPdf({ titulo: 'Mapa da reunião — ' + r.titulo, html: mapaHtml(r.mapa, true), gerar: function () { return V.MAPA_PDF.gerar(r); }, para: emailsPart() }); });
      b('[data-ataword]', function () { X.word('ATA ' + r.titulo, 'ATA — ' + r.titulo, V.dataHora(r.data) + (r.local ? ' · ' + r.local : ''), corpoAta()); });
      b('[data-atamail]', function () { X.mandarPdf(ataSaida()); });
      b('[data-ataed]', function () {
        V.janela({ titulo: 'Editar ATA', largo: true, corpo: '<textarea class="input" rows="22" data-x style="font-family:ui-monospace,Consolas,monospace;font-size:13px">' + esc(r.ata) + '</textarea><small class="muted">Formato markdown: # título, **negrito**, - listas, tabelas com |.</small>',
          rodape: '<button class="btn primary" data-s>' + ic('check') + 'Salvar</button>', aoAbrir: function (m, f) { m.querySelector('[data-s]').onclick = function () { r.ata = m.querySelector('[data-x]').value; V.salvar(); f(); desenharAta(); }; } });
      });
    }
    function desenharAcoes() {
      var el = q('[data-acoes]'), ac = r.acoes || [], falta = ac.filter(function (a) { return !a.tarefaId; }).length;
      q('[data-criar]').disabled = !falta; q('[data-criar-txt]').textContent = falta ? 'Registrar ' + falta + (falta > 1 ? ' ações' : ' ação') + ' no VISION' : ac.length ? 'Todas registradas' : 'Registrar no VISION';
      var sAc = q('[data-saida-acoes]'); sAc.hidden = !ac.length; X.saida(sAc, { titulo: 'Ações deliberadas — ' + r.titulo, subtitulo: V.dataHora(r.data), html: function () { return X.tabelaHtml([['Ação', 'Responsável', 'Prazo', 'Como', 'Situação']].concat((r.acoes || []).map(function (a) { return [a.titulo, V.usuario(a.responsavelId) ? V.nome(a.responsavelId) : (a.responsavelNome || 'a definir'), a.prazo ? V.data(a.prazo) : '—', a.how || '', a.tarefaId ? 'registrada' : 'rascunho']; }))); }, para: emailsPart() });
      q('[data-ajuda-acoes]').textContent = falta ? 'Rascunho: confira responsável e prazo. Só depois de registrar elas entram na tela Ações e passam a ser acompanhadas.' : ac.length ? 'Todas já estão na tela Ações, com acompanhamento e cobrança.' : '';
      if (!ac.length) { el.innerHTML = '<div class="empty">' + ic('tarefas') + 'As ações aparecem aqui após gerar a ATA.</div>'; return; }
      var pessoas = V.usuariosVisiveis();
      el.innerHTML = '<div class="table-wrap"><table class="tb"><thead><tr><th>Ação</th><th>Responsável</th><th>Prazo</th><th></th></tr></thead><tbody>' + ac.map(function (a, i) {
        return '<tr style="cursor:default"><td><input class="input" data-k="titulo" data-i="' + i + '" value="' + esc(a.titulo) + '"' + (a.tarefaId ? ' disabled' : '') + '>' + (a.how ? '<div class="t-sub" style="margin-top:4px">Como: ' + esc(a.how) + '</div>' : '') + '</td>' +
          '<td><select class="input" data-k="responsavelId" data-i="' + i + '"' + (a.tarefaId ? ' disabled' : '') + '>' + V.opcoes(pessoas.map(function (u) { return { id: u.id, nome: u.nome }; }), a.responsavelId, '— definir —') + '</select>' + (a.responsavelNome && !V.usuario(a.responsavelId) ? '<div class="t-sub">citado: ' + esc(a.responsavelNome) + '</div>' : '') + '</td>' +
          '<td><input class="input" type="date" data-k="prazo" data-i="' + i + '" value="' + esc(a.prazo || '') + '"' + (a.tarefaId ? ' disabled' : '') + '></td>' +
          '<td>' + (a.tarefaId ? '<button class="btn sm" data-tarefa="' + a.tarefaId + '">' + ic('olho', 'ic-sm') + 'Ação</button>' : '<button class="btn sm ghost danger" data-rm="' + i + '" aria-label="Remover">' + ic('x', 'ic-sm') + '</button>') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
      V.$$('[data-k]', el).forEach(function (inp) { inp.onchange = function () { ac[inp.dataset.i][inp.dataset.k] = inp.value; V.salvar(); }; });
      V.$$('[data-rm]', el).forEach(function (b) { b.onclick = function () { ac.splice(+b.dataset.rm, 1); V.salvar(); desenharAcoes(); }; });
    }
    desenharAta(); desenharAcoes();

    q('[data-addacao]').onclick = function () { r.acoes = r.acoes || []; r.acoes.push({ titulo: 'Nova ação', responsavelId: '', prazo: V.iso(new Date(Date.now() + 7 * 864e5)) }); V.salvar(); desenharAcoes(); };
    q('[data-criar]').onclick = function () {
      var pend = (r.acoes || []).filter(function (a) { return !a.tarefaId; });
      if (!pend.length) { V.toast('Nenhuma ação pendente.'); return; }
      var semResp = pend.filter(function (a) { return !V.usuario(a.responsavelId); });
      if (semResp.length) { V.toast('Defina o responsável de todas as ações.'); return; }
      pend.forEach(function (a) { var t = V.criarTarefaDe(Object.assign({}, a, { descricao: 'Deliberada na reunião "' + r.titulo + '" de ' + V.dataHora(r.data) + '.' }), r.projetoId, 'reuniao:' + r.id); a.tarefaId = t.id; });
      V.salvar(); desenharAcoes(); V.toast(pend.length + (pend.length > 1 ? ' ações registradas' : ' ação registrada') + ' e atribuída' + (pend.length > 1 ? 's' : '') + ' ao responsável.');
    };

    q('[data-gerar]').onclick = function () {
      if (!IA.exigir()) return;
      var txt = trans.value.trim(); if (txt.length < 40) { V.toast('A transcrição está muito curta.'); return; }
      var bGer = this; if (!bGer.dataset.lgpdOk && V.LGPD.temDadoPaciente(txt)) { V.LGPD.conferirTexto(txt).then(function (ok) { if (ok) { bGer.dataset.lgpdOk = '1'; bGer.click(); } }); return; }
      var b = this; b.disabled = true; q('[data-ata]').innerHTML = '<div class="row"><span class="typing"><i></i><i></i><i></i></span><span class="muted">Redigindo a ATA e extraindo deliberações…</span></div>';
      var pessoas = V.usuariosVisiveis().map(function (u) { return { id: u.id, nome: u.nome, cargo: u.cargo }; });
      IA.json('Você é secretário(a) executivo(a) e redige ATAs formais de reuniões institucionais (padrão hospitalar/corporativo brasileiro), fiéis ao que foi dito, sem inventar absolutamente nada: responsável, prazo, número ou decisão não dito fica vazio ou "não definido". A transcrição é automática e pode ter palavras trocadas ou sem pontuação: corrija pelo contexto (ex.: "apiamento" = "mapeamento", "prontoário" = "prontuário") sem alterar o sentido.',
        'Gere a ATA da reunião a partir da transcrição. Retorne {"ata_markdown": string, "mapa": [{"topico": "tema discutido", "pontos": ["o que foi dito, com quem disse"], "decisoes": ["decisão"], "acoes": ["ação — responsável — prazo"]}], "acoes": [{"titulo","responsavelId","responsavelNome","prazo":"AAAA-MM-DD","prioridade":"critica|alta|media|baixa","what","why","where","when","who","how","howMuch"}]}.\n' +
        'Método: ' + V.SKILLS.porId('ata-executiva').instr + '\n' +
        'A ATA em markdown deve ter: # ATA — título; dados (data, local, participantes, ausentes se citados); ## Pauta; ## Resumo (até 5 linhas); ## Discussões (por item, objetivo); ## Deliberações (numeradas D1, D2…); ## Divergências e pontos em aberto; ## Riscos citados; ## Plano de ação (tabela: Ação | Responsável | Prazo); ## Itens a confirmar (só se houver); ## Encerramento. Omita as seções opcionais sem conteúdo. Quando a transcrição trouxer "Nome: fala", atribua as falas às pessoas nas Discussões (ex.: "Helena relatou que…"). O "mapa" resume a reunião em 3 a 8 tópicos, com frases curtas. Use o id da pessoa da lista quando o responsável for identificado; se não, responsavelId vazio e o nome em responsavelNome. Se o prazo não foi dito, sugira um razoável.\n' +
        'Reunião: ' + JSON.stringify({ titulo: r.titulo, data: r.data, local: r.local, projeto: (V.projeto(r.projetoId) || {}).nome, pauta: r.pauta, participantes: (r.participantes || []).map(V.nome), externos: r.externos, instituicao: V.S.org.nome }) +
        '\nPessoas cadastradas: ' + JSON.stringify(pessoas) + '\n\nTRANSCRIÇÃO:\n' + txt)
        .then(function (j) {
          r.ata = j.ata_markdown || ''; r.mapa = Array.isArray(j.mapa) ? j.mapa : []; var feitas = (r.acoes || []).filter(function (a) { return a.tarefaId; });
          r.acoes = feitas.concat((j.acoes || []).map(function (a) { if (!V.usuario(a.responsavelId)) a.responsavelId = ''; a.howMuch = IA.custoComBase(a.howMuch, txt); return a; }));
          V.salvar(); V.registrar('ATA gerada', r.titulo); desenharAta(); desenharAcoes(); V.toast('ATA gerada. Revise as ações e clique em Registrar no VISION.'); conferirAta(txt);
        }).catch(function (e) { q('[data-ata]').innerHTML = '<div class="notice bad">' + ic('alerta') + '<div>' + esc(e.message) + '</div></div>'; })
        .finally(function () { b.disabled = false; b.innerHTML = ic('ia') + 'Refazer ATA'; });
    };

    /* gravação */
    var btn = q('[data-rec]'), btnP = q('[data-pausa]'), tempo = q('[data-tempo]'), barras = V.$$('[data-wave] i', main), info = q('[data-info]');
    var CFG_T = V.S.config.transcricao || {};
    function glossario() { return IA.glossario({ participantes: (r.participantes || []).map(V.nome).concat(String(r.externos || '').split(',')), pauta: r.pauta, titulo: r.titulo }); }
    function prog(m) { info.innerHTML = '<span class="typing"><i></i><i></i><i></i></span> ' + esc(m); }
    function erroInfo(e) { info.innerHTML = '<span style="color:var(--bad)">' + esc((e && e.message) || e) + '</span>'; }
    function orig() {
      var box = q('[data-orig]'); if (!box) return;
      box.innerHTML = r.transcricaoBruta ? '<details style="margin-top:8px"><summary class="muted" style="cursor:pointer;font-size:13px">' + ic('arquivo', 'ic-sm') + ' Ver como foi gravado (antes do ajuste do português)</summary><p style="white-space:pre-wrap;font-size:13px;max-height:260px;overflow:auto">' + esc(r.transcricaoBruta) + '</p></details>' : '';
    }
    orig();
    /* texto novo: ajusta o português (pontuação, acentos, parágrafos nas pausas) sem mudar o que foi dito; depois gera a ATA */
    function receber(texto) {
      texto = String(texto || '').trim(); if (!texto) return Promise.resolve();
      var revisar = IA.pronta() && CFG_T.revisar !== false;
      if (revisar) prog('Ajustando o português (pontuação, acentos e parágrafos)…');
      var pr = revisar ? IA.revisarTranscricao(texto, glossario(), prog).catch(function () { return { texto: texto, recusados: 0 }; }) : Promise.resolve({ texto: texto, recusados: 0 });
      return pr.then(function (rv) {
        if (rv.texto !== texto) r.transcricaoBruta = (r.transcricaoBruta ? r.transcricaoBruta + '\n\n' : '') + texto;
        trans.value = (trans.value.trim() ? trans.value.trim() + '\n\n' : '') + rv.texto; r.transcricao = trans.value; V.salvar(); contar(); orig();
        var nota = rv.recusados ? ' (' + rv.recusados + ' trecho(s) ficaram como gravados: o ajuste mudava demais o texto)' : '';
        if (IA.pronta()) { info.textContent = 'Transcrição pronta' + nota + '. A IA está estruturando a ATA…'; var g = q('[data-gerar]'); if (g) g.click(); }
        else info.textContent = 'Transcrição concluída. Configure a IA para ajustar o português e gerar a ATA automaticamente.';
      });
    }
    function transcreverBlob(blob, falantes) {
      var pT = IA.provTranscricao();
      /* quem falou: separa as vozes e reconhece quem tem a voz cadastrada (tudo no próprio computador) */
      if (V.VOZ && V.VOZ.permitido() && (falantes || pT === 'local' || pT === 'navegador')) {
        prog('Separando as vozes…');
        return V.VOZ.diarizar(blob, prog).then(function (res) {
          if (!res.linhas.length) throw new Error('Não foi possível reconhecer fala nesta gravação (áudio vazio ou muito baixo).');
          return V.VOZ.identificar(res.centroides).catch(function () { return {}; }).then(function (ident) {
            var n = Object.keys(ident).length, tot = Object.keys(res.centroides).length;
            info.textContent = tot + ' voz(es) separada(s)' + (n ? ', ' + n + ' reconhecida(s) pelo cadastro' : '') + '. Confirme os nomes acima da transcrição.';
            V.VOZ_UI.painelFalantes(q('[data-falantes]'), r, res, ident, receber);
            q('[data-falantes]').scrollIntoView({ behavior: 'smooth', block: 'center' });
          });
        }).catch(erroInfo);
      }
      prog('Transcrevendo o áudio…');
      return IA.transcrever(blob, prog, { glossario: glossario() }).then(receber).catch(erroInfo);
    }
    function ui() {
      var on = gravacao && gravacao.reuniaoId === r.id, pausado = on && gravacao.pausadoEm;
      btn.classList.toggle('on', !!on); btn.innerHTML = on ? ic('stop') : ic('reuniao'); btn.setAttribute('aria-label', on ? 'Parar gravação' : 'Gravar');
      btnP.hidden = !on; btnP.innerHTML = pausado ? ic('play', 'ic-sm') + 'Continuar' : ic('stop', 'ic-sm') + 'Pausar';
      q('[data-chamada-w]').hidden = !!on;
      if (pausado) info.textContent = 'Gravação pausada. Clique em Continuar para retomar.';
    }
    if (gravacao && gravacao.reuniaoId === r.id) { gravacao.alvo = { tempo: tempo, barras: barras, trans: trans, contar: contar }; }
    ui(); avisoRecuperar();
    function novoAudioId() { if (r.audioId) r.audiosAnteriores = (r.audiosAnteriores || []).concat(r.audioId); return V.uid(); } // gravar de novo não apaga a gravação anterior
    btn.onclick = function () {
      if (gravacao && gravacao.reuniaoId !== r.id) { V.toast('Há outra reunião sendo gravada.'); return; }
      if (gravacao) { parar(); return; }
      if (!navigator.mediaDevices || !window.MediaRecorder) { V.toast('Este navegador não grava áudio.'); return; }
      /* som da chamada: pede a aba/tela primeiro (o navegador exige o clique) e depois o microfone */
      var querChamada = q('[data-chamada]').checked && navigator.mediaDevices.getDisplayMedia;
      var pTela = querChamada ? navigator.mediaDevices.getDisplayMedia({ video: true, audio: true }).catch(function () { V.toast('Som da chamada não incluído: o compartilhamento foi cancelado.'); return null; }) : Promise.resolve(null);
      pTela.then(function (tela) {
        if (tela && !tela.getAudioTracks().length) { V.toast('A janela escolhida não enviou som. Escolha a aba da chamada e marque "Compartilhar áudio".'); tela.getTracks().forEach(function (t) { t.stop(); }); tela = null; }
        return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
          .then(function (mic) { iniciar(mic, tela); }, function (e) { if (tela) tela.getTracks().forEach(function (t) { t.stop(); }); throw e; });
      }).catch(function (e) { V.toast('Microfone indisponível: ' + e.message); });
    };
    function iniciar(mic, tela) {
      var ctx = new (window.AudioContext || window.webkitAudioContext)(), an = ctx.createAnalyser(); an.fftSize = 64;
      var fonte = ctx.createMediaStreamSource(mic), stream = mic; fonte.connect(an);
      if (tela) { var dest = ctx.createMediaStreamDestination(), ft = ctx.createMediaStreamSource(new MediaStream(tela.getAudioTracks())); fonte.connect(dest); ft.connect(dest); ft.connect(an); stream = dest.stream; }
      var mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(function (m) { return MediaRecorder.isTypeSupported(m); }) || '';
      var rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined), pedacos = [];
      rec.ondataavailable = function (e) { if (e.data.size) pedacos.push(e.data); };
      var buf = new Uint8Array(an.frequencyBinCount), ini = Date.now();
      var g = gravacao = { reuniaoId: r.id, rec: rec, streams: [mic, tela].filter(Boolean), ctx: ctx, pedacos: pedacos, ini: ini, pausaTotal: 0, pausadoEm: 0, salvos: 0, parte: 0, fila: Promise.resolve(), mime: rec.mimeType || mime || 'audio/webm', alvo: { tempo: tempo, barras: barras, trans: trans, contar: contar }, base: trans.value };
      if (tela) tela.getVideoTracks().forEach(function (t) { t.onended = function () { if (gravacao === g) V.toast('O compartilhamento da chamada terminou; o microfone continua gravando.'); }; });
      var loop = function () { if (gravacao !== g) return; var a = g.alvo; if (document.body.contains(a.tempo)) { a.tempo.textContent = fmtTempo(decorrido(g)); an.getByteFrequencyData(buf); a.barras.forEach(function (b, i) { b.style.height = (g.pausadoEm ? 6 : 6 + (buf[i % buf.length] || 0) / 255 * 34) + 'px'; }); } g.raf = requestAnimationFrame(loop); };
      loop();
      var SRc = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (IA.provTranscricao() === 'navegador' && SRc) {
        var sr = new SRc(); sr.lang = 'pt-BR'; sr.continuous = true; sr.interimResults = true; var finalTxt = '', ultimoFinal = 0;
        sr.onresult = function (e) {
          var interim = '';
          for (var i = e.resultIndex; i < e.results.length; i++) {
            var t = e.results[i][0].transcript.trim(); if (!t) continue;
            if (e.results[i].isFinal) { finalTxt += (finalTxt ? (Date.now() - ultimoFinal > 2000 ? '\n\n' : ' ') : '') + t; ultimoFinal = Date.now(); } else interim += t + ' ';
          }
          var a = g.alvo, sep = g.base ? g.base + '\n\n' : ''; a.trans.value = sep + finalTxt + (interim ? ' … ' + interim : '');
          r.transcricao = sep + finalTxt; a.contar(); a.trans.scrollTop = a.trans.scrollHeight;
        };
        sr.onerror = function (e) { if (e.error === 'not-allowed') V.toast('Microfone negado para transcrição.'); };
        sr.onend = function () { if (gravacao === g && g.sr === sr && !g.pausadoEm) try { sr.start(); } catch (x) { /* já ativo */ } };
        try { sr.start(); g.sr = sr; } catch (x) { /* sem suporte */ }
      }
      rec.start(1000); manterAcordado(g); g.salvador = setInterval(function () { salvarParcial(g); }, 20000);
      ui(); V.toast(tela ? 'Gravando o microfone e o som da chamada…' : 'Gravando…');
    }
    btnP.onclick = function () {
      var g = gravacao; if (!g || g.reuniaoId !== r.id) return;
      if (!g.pausadoEm) { try { g.rec.pause(); } catch (x) { /* ok */ } g.pausadoEm = Date.now(); if (g.sr) try { g.sr.stop(); } catch (x) { /* ok */ } salvarParcial(g); V.toast('Gravação pausada.'); }
      else { g.pausaTotal += Date.now() - g.pausadoEm; g.pausadoEm = 0; try { g.rec.resume(); } catch (x) { /* ok */ } if (g.sr) try { g.sr.start(); } catch (x) { /* ok */ } info.textContent = 'Gravando…'; V.toast('Gravação retomada.'); }
      ui();
    };
    function parar() {
      var g = gravacao, seg = Math.round(decorrido(g)); gravacao = null; cancelAnimationFrame(g.raf); clearInterval(g.salvador); soltarTela(g);
      if (g.sr) { try { g.sr.stop(); } catch (x) { /* ok */ } }
      g.rec.onstop = function () {
        g.streams.forEach(function (s) { s.getTracks().forEach(function (t) { t.stop(); }); }); g.ctx.close();
        var blob = new Blob(g.pedacos, { type: g.mime }), aid = novoAudioId();
        var vivo = g.alvo.trans.value.replace(/ …[^…]*$/, '').trim(), novoVivo = vivo.slice(g.base.trim().length).trim();
        g.alvo.trans.value = g.base; r.transcricao = g.base; g.alvo.contar();
        V.arq.salvar(aid, blob).then(function () {
          r.audioId = aid; r.duracao = seg; apagarPartes(r.id, g.parte); delete r.gravParcial;
          V.salvar(); V.registrar('Reunião gravada', r.titulo); V.toast('Gravação salva (' + fmtTempo(seg) + ').');
          if (novoVivo) receber(novoVivo); else transcreverBlob(blob); /* sem texto ao vivo: transcreve a gravação */
        }).catch(function (e) { V.toast('Não foi possível salvar a gravação inteira (' + e.message + '). Os trechos já salvos podem ser recuperados ao reabrir a reunião.'); });
      };
      g.rec.stop(); ui();
    }
    /* recuperação: se a gravação parou sem o clique em "parar" (aba fechada, travamento, bateria), os trechos salvos a cada 20 s voltam */
    function avisoRecuperar() {
      var box = q('[data-recup]'), gp = r.gravParcial; if (!box) return;
      if (!gp || (gravacao && gravacao.reuniaoId === r.id)) { box.innerHTML = ''; return; }
      box.innerHTML = '<div class="notice warn" style="margin:10px 0 0;text-align:left">' + ic('alerta') + '<div><b>Gravação interrompida.</b> Foram salvos ' + fmtTempo(gp.segundos || 0) + ' de áudio antes de ela parar (aba fechada, travamento ou falta de bateria).<div class="row" style="gap:8px;margin-top:8px"><button class="btn sm primary" data-recuperar>' + ic('check', 'ic-sm') + 'Recuperar e transcrever</button><button class="btn sm" data-descartar>Descartar</button></div></div></div>';
      box.querySelector('[data-recuperar]').onclick = function () {
        prog('Recuperando a gravação…'); var partes = [];
        var ler = function (i) { return i >= gp.partes ? Promise.resolve() : V.arq.ler('recparte-' + r.id + '-' + i).then(function (b) { if (b) partes.push(b); return ler(i + 1); }); };
        ler(0).then(function () {
          if (!partes.length) throw new Error('Os trechos da gravação não foram encontrados.');
          var blob = new Blob(partes, { type: gp.mime || 'audio/webm' }), aid = novoAudioId();
          return V.arq.salvar(aid, blob).then(function () { r.audioId = aid; r.duracao = gp.segundos; apagarPartes(r.id, gp.partes); delete r.gravParcial; V.salvar(); V.registrar('Gravação recuperada', r.titulo); box.innerHTML = ''; transcreverBlob(blob); });
        }).catch(erroInfo);
      };
      box.querySelector('[data-descartar]').onclick = function () { V.confirmar('Descartar a gravação interrompida? Não dá para desfazer.', 'Descartar').then(function (ok) { if (!ok) return; apagarPartes(r.id, gp.partes); delete r.gravParcial; V.salvar(); avisoRecuperar(); }); };
    }
    q('[data-upaudio]').onchange = function () {
      var f = this.files[0]; if (!f) return;
      var aid = novoAudioId(); V.arq.salvar(aid, f).then(function () { r.audioId = aid; V.salvar(); transcreverBlob(f); });
    };
    var falar = q('[data-falar]'); if (falar) falar.onclick = function () { V.arq.ler(r.audioId).then(function (b) { if (b) transcreverBlob(b, true); else V.toast('Gravação não encontrada.'); }); };
    q('[data-revisar]').onclick = function () {
      var txt = trans.value.trim(); if (txt.length < 40) { V.toast('A transcrição está muito curta.'); return; }
      if (!IA.exigir()) return;
      prog('Ajustando o português…');
      IA.revisarTranscricao(txt, glossario(), prog).then(function (rv) {
        if (rv.texto.trim() === txt) { info.textContent = 'Nada a ajustar' + (rv.recusados ? ' (o ajuste mudava demais o texto e foi descartado)' : '') + '.'; return; }
        r.transcricaoBruta = r.transcricaoBruta || txt; trans.value = rv.texto; r.transcricao = rv.texto; V.salvar(); contar(); orig();
        info.textContent = 'Português ajustado' + (rv.recusados ? '; ' + rv.recusados + ' trecho(s) mantidos como estavam' : '') + '. O texto anterior fica em "Ver como foi gravado".';
      }).catch(erroInfo);
    };
    var ouvir = q('[data-ouvir]'); if (ouvir) ouvir.onclick = function () { V.arq.ler(r.audioId).then(function (b) { if (!b) { V.toast('Gravação não encontrada.'); return; } var p = q('[data-player]'); p.src = URL.createObjectURL(b); p.hidden = false; p.play(); }); };
    var retr = q('[data-retrans]'); if (retr) retr.onclick = function () {
      V.arq.ler(r.audioId).then(function (b) { if (b) transcreverBlob(b); });
    };
  };
})();

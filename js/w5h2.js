/* VISION — 5W2H da ação.
   - Preenchimento automático com os dados que o VISION já tem (o quê, quem, quando, onde).
   - Campos vazios ficam abertos para escrita.
   - Botão de IA gera o restante a partir da ação, do projeto e do KPI do planejamento (sem inventar: o que faltar vira "A definir"). */
(function () {
  'use strict';
  var V = window.V, esc = V.esc, ic = V.ic, W = V.W5H2 = {};
  W.CAMPOS = [['what', 'O QUÊ', 'O que será feito?'], ['why', 'POR QUÊ', 'Justificativa / resultado esperado'], ['where', 'ONDE', 'Local / setor'], ['when', 'QUANDO', 'Período / marcos'], ['who', 'QUEM', 'Executores / envolvidos'], ['how', 'COMO', 'Método / etapas'], ['howMuch', 'QUANTO', 'Custo estimado / recursos']];
  function txt(s) { return String(s == null ? '' : s).trim(); }
  W.contar = function (w) { w = w || {}; return W.CAMPOS.filter(function (c) { return txt(w[c[0]]); }).length; };

  /* dados que o próprio VISION já sabe sobre a ação (nada inventado) */
  W.auto = function (d) {
    d = d || {}; var u = V.usuario(d.responsavelId) || {}, o = {};
    if (txt(d.titulo)) o.what = txt(d.titulo);
    if (d.responsavelId) o.who = V.nome(d.responsavelId) + (u.cargo ? ' (' + u.cargo + ')' : '');
    if (d.prazo) o.when = (d.inicio ? 'De ' + V.data(d.inicio) + ' a ' : 'Até ') + V.data(d.prazo);
    var k = V.ESTR && V.ESTR.kpiDaAcao ? V.ESTR.kpiDaAcao(d) : null, st = k && V.ESTR.setor ? V.ESTR.setor(k.setorId) : null;
    if (u.setor) o.where = u.setor; else if (st && st.nome) o.where = st.nome;
    return o;
  };
  /* completa só os campos vazios; devolve quantos preencheu */
  W.completar = function (w, d) { var a = W.auto(d), n = 0; Object.keys(a).forEach(function (k) { if (!txt(w[k])) { w[k] = a[k]; n++; } }); return n; };

  function contexto(d) {
    var p = V.projeto(d.projetoId), k = V.ESTR && V.ESTR.kpiDaAcao ? V.ESTR.kpiDaAcao(d) : null, u = V.usuario(d.responsavelId) || {};
    var e = k && V.ESTR.eixoDoKpi ? V.ESTR.eixoDoKpi(k) : null;
    return [
      'Ação: ' + txt(d.titulo),
      d.descricao ? 'Descrição da ação: ' + txt(d.descricao) : '',
      'Responsável: ' + V.nome(d.responsavelId) + (u.cargo ? ' — ' + u.cargo : '') + (u.setor ? ' — setor ' + u.setor : ''),
      'Início: ' + (d.inicio ? V.data(d.inicio) : '-') + ' · Data limite: ' + (d.prazo ? V.data(d.prazo) : '-'),
      'Prioridade: ' + (d.prioridade || '-'),
      p ? 'Projeto: ' + p.nome + (p.descricao ? ' — ' + txt(p.descricao) : '') + (p.objetivo ? ' — objetivo: ' + txt(p.objetivo) : '') : 'Projeto: sem projeto',
      k ? 'KPI do planejamento que a ação move: ' + k.nome + (k.meta != null && k.meta !== '' ? ' (meta ' + k.meta + (k.unidade ? ' ' + k.unidade : '') + ')' : '') + (e ? ' — eixo ' + e.nome : '') : '',
      'Instituição: ' + ((V.S.org || {}).nome || '')
    ].filter(Boolean).join('\n');
  }

  /* IA: devolve o 5W2H completo; campos já escritos são mantidos como base */
  W.gerarIA = function (d, atuais) {
    var IA = V.IA, ja = W.CAMPOS.filter(function (c) { return txt((atuais || {})[c[0]]); }).map(function (c) { return c[1] + ': ' + txt(atuais[c[0]]); }).join('\n');
    var sis = 'Você é o VISION, consultor de gestão hospitalar (PDCA, 5W2H). Escreva em português do Brasil, textos curtos e práticos. Use SOMENTE as informações fornecidas. Nunca invente números, valores, nomes ou locais: o que não constar vira "A definir" (custo: "A orçar").';
    var ped = 'Monte o 5W2H da ação abaixo. Retorne JSON {"what","why","where","when","who","how","howMuch"}. Em "how", liste etapas numeradas curtas. Em "why", ligue ao projeto e ao KPI quando informados.\n\n' + contexto(d) + (ja ? '\n\nCampos já preenchidos (mantenha o sentido):\n' + ja : '');
    return IA.json(sis, ped).then(function (j) { var o = {}; W.CAMPOS.forEach(function (c) { if (j && txt(j[c[0]])) o[c[0]] = txt(j[c[0]]).slice(0, 2000); }); return o; });
  };

  /* bloco de campos (formulário e aba da ação) */
  W.campos = function (w, soLeitura) {
    w = w || {};
    return '<div class="w5h2">' + W.CAMPOS.map(function (c) {
      return soLeitura
        ? '<div class="field"><span><b>' + c[1] + '</b></span><div style="white-space:pre-wrap">' + (txt(w[c[0]]) ? esc(w[c[0]]) : '<span class="muted">—</span>') + '</div></div>'
        : '<label class="field"><span><b>' + c[1] + '</b>' + c[2] + '</span><textarea class="input" rows="2" name="w_' + c[0] + '" placeholder="' + (c[0] === 'howMuch' ? 'Ex.: sem custo, R$ ..., horas da equipe' : 'Escreva ou use Gerar com IA') + '">' + esc(w[c[0]] || '') + '</textarea></label>';
    }).join('') + '</div>';
  };
  W.ler = function (el) { var o = {}; W.CAMPOS.forEach(function (c) { var x = el.querySelector('[name="w_' + c[0] + '"]'); if (x) o[c[0]] = x.value.trim(); }); return o; };

  /* liga o botão "Gerar com IA" dentro de um container; dados() devolve a ação atual */
  W.ligarIA = function (box, dados) {
    var b = box.querySelector('[data-w5-ia]'); if (!b) return;
    b.onclick = function () {
      if (!V.IA.exigir()) return; var d = dados(); if (!txt(d.titulo)) { V.toast('Escreva o título da ação primeiro.'); return; }
      var atuais = W.ler(box), cheio = W.contar(atuais) === W.CAMPOS.length;
      var seguir = function (todos) {
        b.disabled = true; var h = b.innerHTML; b.innerHTML = '<span class="typing"><i></i><i></i><i></i></span> Gerando…';
        W.gerarIA(d, atuais).then(function (o) {
          var n = 0; W.CAMPOS.forEach(function (c) { var x = box.querySelector('[name="w_' + c[0] + '"]'); if (x && o[c[0]] && (todos || !x.value.trim())) { x.value = o[c[0]]; n++; } });
          V.toast(n ? '5W2H gerado pela IA (' + n + ' campo' + (n > 1 ? 's' : '') + '). Revise antes de salvar.' : 'Nada novo para preencher.');
          box.dispatchEvent(new Event('input', { bubbles: true }));
        }).catch(function (e) { V.toast(e.message); }).then(function () { b.disabled = false; b.innerHTML = h; });
      };
      if (cheio) V.confirmar('Todos os campos já estão preenchidos. Gerar de novo com a IA e substituir o texto atual?', 'Substituir').then(function (ok) { if (ok) seguir(true); });
      else seguir(false);
    };
  };
  W.botaoIA = function () { return '<button class="btn sm ai-btn" type="button" data-w5-ia title="A IA monta o 5W2H a partir da ação, do projeto e do KPI do planejamento">' + ic('ia', 'ic-sm') + 'Gerar com IA</button>'; };
  W.selo = function (w) { var n = W.contar(w); return '<span class="badge ' + (n === 7 ? 'b-ok' : n ? 'b-warn' : '') + '" data-w5-n>' + n + '/7</span>'; };

  /* depois de criar a ação: com IA ligada, completa sozinha os campos que ficaram vazios */
  W.autoIA = function (t, salvar) {
    if (!(V.IA && V.IA.pronta())) return;
    if (W.contar(t.w5h2) === W.CAMPOS.length) return;
    W.gerarIA(t, t.w5h2).then(function (o) {
      var atual = V.tarefa(t.id); if (!atual) return; atual.w5h2 = atual.w5h2 || {}; var n = 0;
      W.CAMPOS.forEach(function (c) { if (!txt(atual.w5h2[c[0]]) && o[c[0]]) { atual.w5h2[c[0]] = o[c[0]]; n++; } });
      if (n) { salvar(atual); V.toast('5W2H completado pela IA em "' + atual.titulo + '". Revise na aba 5W2H.'); }
    }).catch(function () { /* sem IA agora: os campos seguem abertos para escrita */ });
  };
})();

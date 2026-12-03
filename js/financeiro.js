/* VISION — Painel Financeiro (só Diretoria).
   Dados em V.S.config.financeiro = { ano, centros: [nomes], linhas: [{ mes:'AAAA-MM', grupo, conta, centro, orcado, realizado }] }.
   grupo: receita | deducao | custo | despesa. Tudo calculado aqui (a IA não faz conta): DRE gerencial, orçado × realizado,
   margem operacional e índice de glosas, que alimentam os KPIs do Planejamento Estratégico.
   Aba Planilhas: importar qualquer Excel, ver, mandar para a IA analisar ou gerar novas planilhas, e baixar com layout VISION. */
(function () {
  'use strict';
  var V = window.V, X = V.X, esc = V.esc, ic = V.ic, FIN = V.FIN = {};
  var GR = FIN.GRUPOS = [
    { id: 'receita', nome: 'Receita bruta', sinal: 1 }, { id: 'deducao', nome: 'Deduções da receita', sinal: -1 },
    { id: 'custo', nome: 'Custos assistenciais', sinal: -1 }, { id: 'despesa', nome: 'Despesas operacionais', sinal: -1 }
  ];
  var MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  var sem = function (s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); };
  var num = function (v) { if (v === '' || v == null) return null; if (typeof v === 'number') return isFinite(v) ? v : null; var s = String(v).replace(/[R$\s]/g, ''); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); var n = parseFloat(s); return isFinite(n) ? n : null; };
  FIN.reais = function (v, curto) { if (v == null || !isFinite(v)) return '—'; var a = Math.abs(v), s = v < 0 ? '−' : ''; if (curto && a >= 1e6) return s + 'R$ ' + (a / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi'; if (curto && a >= 1e3) return s + 'R$ ' + (a / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + ' mil'; return s + 'R$ ' + a.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 }); };
  var pct = function (v, d) { return v == null || !isFinite(v) ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: d == null ? 1 : d }) + '%'; };
  FIN.dados = function () { return V.S.config.financeiro || null; };
  FIN.pode = function () { return V.veTudo(); }; // Direção e TI veem
  FIN.editar = function () { return V.ehGestor(); }; // só a Direção altera
  var D = function () { return FIN.dados() || { ano: new Date().getFullYear(), centros: [], linhas: [] }; };
  var mesesAno = function (ano) { return MESES.map(function (_, i) { return ano + '-' + String(i + 1).padStart(2, '0'); }); };
  FIN.ultimoMes = function () { var ms = D().linhas.filter(function (l) { return l.realizado != null; }).map(function (l) { return l.mes; }).sort(); return ms[ms.length - 1] || mesesAno(D().ano)[new Date().getMonth()]; };
  /* soma de um campo, filtrando por grupo, meses, centro e conta */
  FIN.soma = function (f) { return D().linhas.reduce(function (a, l) { if (f.grupo && l.grupo !== f.grupo) return a; if (f.meses && f.meses.indexOf(l.mes) < 0) return a; if (f.centro && l.centro !== f.centro) return a; if (f.conta && l.conta !== f.conta) return a; if (f.glosa && !/glosa/i.test(l.conta)) return a; var v = l[f.campo || 'realizado']; return a + (v == null ? 0 : +v); }, 0); };
  FIN.temRealizado = function (mes) { return D().linhas.some(function (l) { return l.mes === mes && l.realizado != null; }); };
  /* DRE gerencial de um conjunto de meses */
  FIN.dre = function (meses, campo, centro) {
    var s = function (g, extra) { return FIN.soma(Object.assign({ grupo: g, meses: meses, campo: campo, centro: centro }, extra || {})); };
    var bruta = s('receita'), ded = s('deducao'), glosas = s('deducao', { glosa: true }), liquida = bruta - ded, custos = s('custo'), bruto = liquida - custos, despesas = s('despesa'), resultado = bruto - despesas;
    return { bruta: bruta, deducoes: ded, glosas: glosas, liquida: liquida, custos: custos, resultadoBruto: bruto, despesas: despesas, resultado: resultado, margem: liquida ? resultado / liquida * 100 : null, glosaPct: bruta ? glosas / bruta * 100 : null };
  };
  /* gráfico Margem e glosas: % por mês, metas dos KPIs ligados e detalhe em R$ ao passar o mouse */
  FIN.specMargem = function (ms) {
    var R = function (v) { return 'R$ ' + (Math.round((+v || 0) / 100) / 10).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' mil'; };
    var metas = []; FIN.kpisLigados().forEach(function (k) { var v = parseFloat(String(k.meta).replace(',', '.')); if (isFinite(v)) metas.push({ nome: 'Meta ' + (/glosa/i.test(k.nome) ? 'glosas' : 'margem'), valor: v, cor: /glosa/i.test(k.nome) ? '#E08A7E' : '#7FCFA4' }); });
    var num = function (v) { return v == null ? null : +v.toFixed(1); };
    return { tipo: 'linha', sufixo: '%', metas: metas, rotulos: ms.map(function (m) { return MESES[+m.slice(5) - 1]; }),
      series: [{ nome: 'Margem operacional', valores: ms.map(function (m) { return num(FIN.dre([m]).margem); }), cor: '#2F8A5F' }, { nome: 'Índice de glosas', valores: ms.map(function (m) { return num(FIN.dre([m]).glosaPct); }), cor: '#C0392B' }],
      detalhes: ms.map(function (m) { var d = FIN.dre([m]); return 'Receita bruta: ' + R(d.bruta) + '\nGlosas: ' + R(d.glosas) + '\nReceita líquida: ' + R(d.liquida) + '\nCustos + despesas: ' + R(d.custos + d.despesas) + '\nResultado: ' + R(d.resultado); }),
      nota: 'Margem operacional = resultado ÷ receita líquida. Índice de glosas = glosas ÷ receita bruta. Margem abaixo de zero = mês com prejuízo. Passe o mouse sobre o gráfico para ver os valores de cada mês.' };
  };
  /* o que cada nome significa (aparece ao passar o mouse) */
  FIN.DICAS = {
    'Conta': 'Linha do plano de contas: de onde vem o dinheiro (receita) ou para onde vai (dedução, custo, despesa).',
    'Orçado': 'Valor planejado para a conta no período escolhido.',
    'Realizado': 'Valor que de fato aconteceu no período, lançado pelo financeiro.',
    'Impacto': 'Quanto o desvio pesou contra o resultado, em R$. Receita: quanto entrou a menos do que o orçado. Dedução, custo ou despesa: quanto saiu a mais do que o orçado. Quanto maior, mais o desvio piorou o resultado.',
    'Receita bruta': 'Tudo o que a instituição faturou: SUS, convênios, particular e outros recursos, antes de qualquer desconto.',
    'Deduções da receita': 'Valores que saem da receita bruta antes de virar receita líquida, como glosas e impostos sobre o faturamento.',
    'Custos assistenciais': 'Gastos ligados diretamente ao atendimento: pessoal assistencial, medicamentos, materiais, exames.',
    'Despesas operacionais': 'Gastos da estrutura administrativa: administração, manutenção, serviços de apoio.',
    'Glosas': 'Valores faturados que o pagador (SUS ou convênio) recusou pagar, por erro de cobrança, documentação ou regra do contrato.',
    'Receita líquida': 'Receita bruta menos as deduções (glosas e impostos). É o dinheiro que de fato fica para pagar custos e despesas.',
    'Custos + despesas': 'Soma de tudo o que a instituição gastou para funcionar no período.',
    'Resultado operacional': 'Receita líquida menos custos e despesas. Positivo: sobrou dinheiro. Negativo: prejuízo no período.',
    'Margem operacional': 'Resultado operacional ÷ receita líquida, em %. Mostra quanto sobra de cada R$ 100 recebidos. Abaixo de zero = prejuízo.',
    'Índice de glosas': 'Glosas ÷ receita bruta, em %. Mostra quanto do que foi faturado o pagador recusou. Quanto menor, melhor.',
    'Desvio': 'Realizado menos orçado, em R$. Na receita, positivo é bom (entrou mais). Em dedução, custo e despesa, negativo é bom (saiu menos).',
    'Desvio %': 'O desvio em relação ao orçado, em %. Ex.: −5% = o realizado ficou 5% abaixo do orçado.',
    'Status': 'Farol do desvio. Verde: favorável ao resultado. Amarelo: dentro de 2% do orçado. Vermelho: desfavorável. Cinza: conta sem orçamento.',
    'Execução': 'Quanto do orçado já foi realizado, em %. 100% = realizou exatamente o orçado.',
    'Favorável': 'O desvio ajudou o resultado: receita acima do orçado ou gasto abaixo do orçado.',
    'Desfavorável': 'O desvio piorou o resultado: receita abaixo do orçado ou gasto acima do orçado.',
    'No orçamento': 'Realizado dentro de 2% do orçado, para mais ou para menos.',
    'Sem orçamento': 'Esta conta não tem valor orçado no período, então não há como comparar.',
    'Resultado bruto': 'Receita líquida menos os custos assistenciais, antes das despesas administrativas.',
    'Acumulado': 'Soma de todos os meses já realizados no ano.',
    '% RL': 'Peso da linha sobre a receita líquida. Ex.: custos com 70% RL = de cada R$ 100 recebidos, R$ 70 foram para custos.',
    'Linha': 'Linhas da DRE, de cima para baixo: o que entrou, o que saiu e o que sobrou.',
    'Só o mês': 'Mostra só os números do mês escolhido.',
    'Acumulado no ano': 'Soma de janeiro até o mês escolhido.',
    'Centro de custo': 'Área ou setor que gerou a receita ou o gasto (ex.: Maternidade, Centro Cirúrgico). Use para ver o orçado × realizado de um setor só.'
  };
  FIN.DICAS['(−) Deduções'] = FIN.DICAS['Deduções da receita']; FIN.DICAS['= Receita líquida'] = FIN.DICAS['Receita líquida'];
  FIN.DICAS['(−) Custos assistenciais'] = FIN.DICAS['Custos assistenciais']; FIN.DICAS['= Resultado bruto'] = FIN.DICAS['Resultado bruto'];
  FIN.DICAS['(−) Despesas operacionais'] = FIN.DICAS['Despesas operacionais']; FIN.DICAS['= Resultado operacional'] = FIN.DICAS['Resultado operacional'];
  /* contas comuns de hospital: explicação pelo nome */
  var CONTAS_DICA = [
    [/^sus|sesab|sus/i, 'Repasse do SUS pelos atendimentos feitos (contrato com o Estado ou o Município).'],
    [/conv[eê]nio/i, 'Receita de planos de saúde e convênios pelos atendimentos de seus beneficiários.'],
    [/particular/i, 'Pagamento direto do paciente, sem SUS nem convênio.'],
    [/emenda|programa|n[aã]o operaciona/i, 'Recursos que não vêm do atendimento: emendas parlamentares, programas e doações.'],
    [/glosa/i, FIN.DICAS['Glosas']],
    [/imposto|tribut|iss|pis|cofins/i, 'Impostos e tributos sobre o faturamento.'],
    [/pessoal|folha|sal[aá]r|encargo/i, 'Salários, encargos e benefícios da equipe.'],
    [/medicament|f[aá]rmac/i, 'Compra de medicamentos.'],
    [/materia/i, 'Materiais médicos e de consumo.'],
    [/m[eé]dic|honor/i, 'Pagamento de médicos e honorários profissionais.'],
    [/exame|laborat|imagem|sadt/i, 'Exames de laboratório e imagem (próprios ou terceirizados).'],
    [/alimenta|nutri/i, 'Alimentação de pacientes e equipe.'],
    [/energia|[aá]gua|utilidade/i, 'Contas de energia, água, gás e telefone.'],
    [/manuten/i, 'Manutenção de prédio e equipamentos.'],
    [/administra/i, 'Gastos da administração: escritório, sistemas, serviços de apoio.'],
    [/financ|juros|banc/i, 'Juros, tarifas bancárias e encargos financeiros.']
  ];
  FIN.dicaConta = function (conta) { var t = CONTAS_DICA.find(function (x) { return x[0].test(String(conta)); }); return t ? '<span class="dica" data-dica="' + esc(t[1]) + '">' + esc(conta) + '</span>' : esc(conta); };
  /* guia "como ler esta tela" no topo de cada aba (fica aberto até a pessoa fechar) */
  var GUIAS = {
    visao: ['Como ler a Visão geral', ['Escolha o mês e se quer ver <b>só o mês</b> ou o <b>acumulado no ano</b>.', 'Os cartões do topo comparam o <b>realizado</b> (o que aconteceu) com o <b>orçado</b> (o que foi planejado). ▲ verde = melhor que o orçado; ▼ vermelho = pior.', 'O gráfico de barras mostra mês a mês quanto entrou (receita líquida) e quanto saiu (custos + despesas). Barra azul maior que a dourada = mês com sobra.', 'O gráfico de linhas mostra a margem (quanto sobra) e as glosas (quanto foi recusado). Passe o mouse para ver os valores de cada mês.', '<b>Maiores desvios</b> lista as contas que mais pioraram o resultado em relação ao orçado.', 'Passe o mouse sobre qualquer nome sublinhado com pontinhos para ver o que ele significa.']],
    orcado: ['Como ler o Orçado × Realizado', ['Cada bloco é um grupo da DRE: receita, deduções, custos e despesas.', '<b>Desvio</b> = realizado − orçado. O farol já diz se foi bom (verde) ou ruim (vermelho) para o resultado.', 'Na receita, realizar mais é bom. Em gastos, realizar menos é bom.', '<b>Execução</b> mostra quanto do orçado já foi realizado.', 'Use o filtro de centro de custo para ver um setor só.']],
    dre: ['Como ler a DRE gerencial', ['A DRE (Demonstração do Resultado) mostra, de cima para baixo, o caminho do dinheiro.', 'Começa no que foi faturado (<b>receita bruta</b>), tira glosas e impostos (<b>receita líquida</b>), tira os custos do atendimento (<b>resultado bruto</b>) e as despesas da estrutura (<b>resultado operacional</b>).', 'Resultado operacional positivo = sobrou dinheiro; negativo = prejuízo.', '<b>% RL</b> mostra o peso de cada linha sobre a receita líquida.', 'Linhas em cinza mostram o detalhe por conta.']]
  };
  FIN.guia = function (aba) {
    var g = GUIAS[aba]; if (!g) return '';
    var fechado = false; try { fechado = localStorage.getItem('vision-fin-guia-' + aba) === '0'; } catch (e) { /* ok */ }
    return '<details class="card fin-como" data-guia="' + aba + '"' + (fechado ? '' : ' open') + '><summary>' + ic('olho', 'ic-sm') + g[0] + '</summary><ul>' + g[1].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></details>';
  };
  document.addEventListener('toggle', function (e) { var d = e.target; if (d && d.dataset && d.dataset.guia) try { localStorage.setItem('vision-fin-guia-' + d.dataset.guia, d.open ? '1' : '0'); } catch (x) { /* ok */ } }, true);
  FIN.dica = function (nome, html) { var d = FIN.DICAS[nome]; return d ? '<span class="dica" data-dica="' + esc(d) + '">' + (html || esc(nome)) + '</span>' : (html || esc(nome)); };
  FIN.periodo = function (mes, acumulado) { var ano = mes.slice(0, 4), ms = mesesAno(ano); return acumulado ? ms.slice(0, ms.indexOf(mes) + 1) : [mes]; };
  /* desvio favorável? receita acima do orçado é bom; custo/despesa/dedução abaixo é bom */
  FIN.desvio = function (grupo, orc, real) { if (orc == null || real == null) return { cls: 'none', nome: 'Sem orçamento' }; var d = real - orc, bomSeMaior = grupo === 'receita', tol = Math.abs(orc) * 0.02; if (Math.abs(d) <= tol) return { cls: 'ok', nome: 'No orçamento' }; var fav = bomSeMaior ? d > 0 : d < 0; return { cls: fav ? 'ok' : Math.abs(d) <= Math.abs(orc) * 0.05 ? 'warn' : 'bad', nome: fav ? 'Favorável' : 'Desfavorável' }; };
  FIN.contas = function () { var vistos = {}, out = []; D().linhas.forEach(function (l) { var k = l.grupo + '|' + l.conta; if (!vistos[k]) { vistos[k] = 1; out.push({ grupo: l.grupo, conta: l.conta }); } }); return out.sort(function (a, b) { return GR.findIndex(function (g) { return g.id === a.grupo; }) - GR.findIndex(function (g) { return g.id === b.grupo; }) || a.conta.localeCompare(b.conta, 'pt-BR'); }); };

  /* ---------- KPIs do Planejamento: margem operacional e índice de glosas ---------- */
  FIN.kpisLigados = function () { var e = V.ESTR && V.ESTR.dados(); if (!e) return []; return e.kpis.filter(function (k) { return /margem operacional/i.test(k.nome) || /glosa/i.test(k.nome); }); };
  FIN.atualizarKpis = function () {
    var e = V.ESTR && V.ESTR.dados(); if (!e) { V.toast('Cadastre o Planejamento Estratégico antes.'); return 0; }
    var meses = mesesAno(D().ano).filter(FIN.temRealizado), n = 0;
    FIN.kpisLigados().forEach(function (k) {
      meses.forEach(function (m) { var r = FIN.dre([m]), v = /glosa/i.test(k.nome) ? r.glosaPct : r.margem; if (v == null) return; v = Math.round(v * 10) / 10; k.medicoes = (k.medicoes || []).filter(function (x) { return x.periodo !== m; }).concat([{ periodo: m, valor: v, por: V.eu.id, em: new Date().toISOString(), fonte: 'Painel Financeiro' }]); n++; });
    });
    V.salvar(); V.registrar('KPIs atualizados pelo financeiro', n + ' medição(ões)'); return n;
  };

  /* ---------- importar lançamentos (modelo VISION ou planilha com as mesmas colunas) ---------- */
  var COLS = ['Mês (AAAA-MM)', 'Grupo (receita/dedução/custo/despesa)', 'Conta', 'Centro de custo', 'Orçado (R$)', 'Realizado (R$)'];
  FIN.grupoDe = function (t) { var s = sem(t); return /^rec/.test(s) ? 'receita' : /^ded|glosa|impost/.test(s) ? 'deducao' : /^cust/.test(s) ? 'custo' : /^desp/.test(s) ? 'despesa' : ''; };
  var mesDe = function (v) { if (typeof v === 'number') { var d = new Date(Math.round((v - 25569) * 864e5)); return d.toISOString().slice(0, 7); } if (v instanceof Date) return v.toISOString().slice(0, 7); var s = String(v || '').trim(), m = /^(\d{4})-(\d{1,2})/.exec(s) || /^(\d{1,2})\/(\d{4})$/.exec(s); return m ? (m[1].length === 4 ? m[1] + '-' + m[2].padStart(2, '0') : m[2] + '-' + m[1].padStart(2, '0')) : ''; };
  FIN.lerLancamentos = function (wb) {
    var X2 = window.XLSX, nomes = wb.SheetNames, alvo = nomes.find(function (n) { return /lan[cç]amento/i.test(n); }) || nomes[0];
    var ls = X2.utils.sheet_to_json(wb.Sheets[alvo], { header: 1, defval: '' }), h = -1;
    for (var i = 0; i < Math.min(15, ls.length); i++) { var t = ls[i].map(sem).join('|'); if (/mes/.test(t) && /grupo/.test(t) && /conta/.test(t)) { h = i; break; } }
    if (h < 0) return null;
    var cab = ls[h].map(sem), col = function (re) { return cab.findIndex(function (c) { return re.test(c); }); };
    var cM = col(/^mes/), cG = col(/^grupo/), cC = col(/^conta/), cCe = col(/centro/), cO = col(/^orcad/), cR = col(/^realiz/), out = [];
    ls.slice(h + 1).forEach(function (l) { var m = mesDe(l[cM]), g = FIN.grupoDe(l[cG]), c = String(l[cC] || '').trim(); if (!m || !g || !c) return; out.push({ mes: m, grupo: g, conta: c.slice(0, 80), centro: String(cCe >= 0 ? l[cCe] : '').trim().slice(0, 60) || 'Geral', orcado: num(l[cO]), realizado: num(l[cR]) }); });
    return { aba: alvo, linhas: out };
  };
  FIN.aplicarLancamentos = function (r, n) { aplicarLancamentos(r, n); };
  function aplicarLancamentos(r, nomeArq) {
    var anos = r.linhas.map(function (l) { return l.mes.slice(0, 4); }).sort(), ano = +anos[anos.length - 1];
    V.janela({ titulo: 'Importar lançamentos', corpo: '<p>Aba <b>' + esc(r.aba) + '</b> de <b>' + esc(nomeArq) + '</b>: <b>' + r.linhas.length + '</b> lançamento(s), ' + FIN.reais(r.linhas.reduce(function (a, l) { return a + (l.grupo === 'receita' ? +l.realizado || 0 : 0); }, 0), true) + ' de receita realizada.</p>' +
      '<label class="row" style="gap:8px"><input type="radio" name="modo" value="mesclar" checked> Atualizar: substitui só os meses que vieram na planilha</label><label class="row" style="gap:8px;margin-top:6px"><input type="radio" name="modo" value="trocar"> Trocar tudo pelo conteúdo da planilha</label>',
      rodape: '<button class="btn" data-n>Cancelar</button><button class="btn gold" data-s>' + ic('check') + 'Importar</button>',
      aoAbrir: function (el, fechar) {
        el.querySelector('[data-n]').onclick = fechar;
        el.querySelector('[data-s]').onclick = function () {
          var d = FIN.dados() || { ano: ano, centros: [], linhas: [] }, modo = el.querySelector('[name="modo"]:checked').value, meses = {};
          r.linhas.forEach(function (l) { meses[l.mes] = 1; });
          d.linhas = (modo === 'trocar' ? [] : d.linhas.filter(function (l) { return !meses[l.mes]; })).concat(r.linhas);
          d.ano = ano; d.centros = uniq(d.linhas.map(function (l) { return l.centro; })); V.S.config.financeiro = d; V.salvar(); V.registrar('Financeiro importado', nomeArq + ' (' + r.linhas.length + ')');
          fechar(); V.toast('Lançamentos importados.'); location.hash = '#/financeiro'; V.rota();
        };
      } });
  }
  function uniq(l) { return l.filter(function (x, i) { return x && l.indexOf(x) === i; }); }

  /* ---------- Excel visual do financeiro ---------- */
  FIN.excel = function (soModelo) {
    var XV = X.XV, d = D(), ano = d.ano, mes = FIN.ultimoMes(), acum = FIN.periodo(mes, true), R = FIN.dre(acum), O = FIN.dre(acum, 'orcado');
    var nome = soModelo ? 'VISION - modelo de lancamentos financeiros' : 'VISION - financeiro ' + ano + ' ate ' + mes;
    return XV.carregar().then(function (ExcelJS) {
      var wb = new ExcelJS.Workbook(); wb.creator = 'VISION'; var R$ = '"R$" #,##0;[Red]-"R$" #,##0';
      if (!soModelo) {
        XV.capa(wb, { titulo: 'Painel Financeiro ' + ano, subtitulo: (V.S.org.nome || '') + ' · acumulado até ' + MESES[+mes.slice(5) - 1] + '/' + ano,
          textos: [['FONTE', 'Lançamentos do Painel Financeiro do VISION (orçado e realizado por conta e centro de custo).'], ['LEITURA', 'Desvio favorável: receita acima do orçado ou custo/despesa abaixo. Margem operacional = resultado operacional ÷ receita líquida. Índice de glosas = glosas ÷ receita bruta.']],
          cartoes: [{ valor: FIN.reais(R.liquida, true), rotulo: 'RECEITA LÍQUIDA', cor: XV.C.azul }, { valor: FIN.reais(R.custos + R.despesas, true), rotulo: 'CUSTOS + DESPESAS', cor: XV.C.marinho }, { valor: FIN.reais(R.resultado, true), rotulo: 'RESULTADO OPERACIONAL', cor: R.resultado >= 0 ? 'FF2F8A5F' : 'FFC0392B' }, { valor: pct(R.margem), rotulo: 'MARGEM (orçado ' + pct(O.margem) + ')', cor: R.margem >= O.margem ? 'FF2F8A5F' : 'FFC98A12' }, { valor: pct(R.glosaPct), rotulo: 'ÍNDICE DE GLOSAS (orçado ' + pct(O.glosaPct) + ')', cor: R.glosaPct <= O.glosaPct ? 'FF2F8A5F' : 'FFC0392B' }],
          abas: [['DRE gerencial', 'Mês a mês, realizado, com acumulado e % da receita líquida'], ['Orçado x Realizado', 'Por conta: orçado, realizado, desvio e status (acumulado)'], ['Lançamentos', 'Base completa (também serve de modelo para importar)']] });
        /* DRE mês a mês */
        var ms = mesesAno(ano), linhasDre = [], marca = [];
        var lin = function (rot, f, forte) { var vs = ms.map(function (m) { return FIN.temRealizado(m) ? f(FIN.dre([m])) : ''; }), tot = f(R); linhasDre.push([rot].concat(vs, [tot, R.liquida ? tot / R.liquida : ''])); if (forte) marca.push(linhasDre.length); };
        lin('Receita bruta', function (r) { return r.bruta; }, true);
        FIN.contas().filter(function (c) { return c.grupo === 'receita'; }).forEach(function (c) { lin('   ' + c.conta, function (r, m) { return null; }); linhasDre.pop(); var vs = ms.map(function (m) { return FIN.temRealizado(m) ? FIN.soma({ grupo: 'receita', conta: c.conta, meses: [m] }) : ''; }), t = FIN.soma({ grupo: 'receita', conta: c.conta, meses: acum }); linhasDre.push(['   ' + c.conta].concat(vs, [t, R.liquida ? t / R.liquida : ''])); });
        lin('(−) Deduções (glosas e impostos)', function (r) { return -r.deducoes; });
        lin('= Receita líquida', function (r) { return r.liquida; }, true);
        lin('(−) Custos assistenciais', function (r) { return -r.custos; });
        lin('= Resultado bruto', function (r) { return r.resultadoBruto; }, true);
        lin('(−) Despesas operacionais', function (r) { return -r.despesas; });
        lin('= Resultado operacional', function (r) { return r.resultado; }, true);
        var wd = XV.tabela(wb, 'DRE gerencial', ['Linha'].concat(MESES, ['Acumulado', '% da RL']), linhasDre, { titulo: 'DRE gerencial ' + ano + ' (realizado)', cor: XV.C.azul });
        linhasDre.forEach(function (l, i) { var row = wd.getRow(5 + i); for (var c = 2; c <= 14; c++) row.getCell(c).numFmt = R$; row.getCell(15).numFmt = '0.0%'; if (marca.indexOf(i + 1) >= 0) row.eachCell(function (cel) { cel.font = { bold: true, color: { argb: XV.C.branco } }; XV.preencher(cel, XV.C.marinho); }); });
        var lm = 5 + linhasDre.length; wd.getCell(lm, 1).value = 'Margem operacional'; wd.getCell(lm + 1, 1).value = 'Índice de glosas';
        ms.forEach(function (m, i) { if (!FIN.temRealizado(m)) return; var r = FIN.dre([m]); wd.getCell(lm, i + 2).value = r.margem / 100; wd.getCell(lm + 1, i + 2).value = r.glosaPct / 100; });
        wd.getCell(lm, 14).value = R.margem / 100; wd.getCell(lm + 1, 14).value = R.glosaPct / 100;
        [lm, lm + 1].forEach(function (r) { var row = wd.getRow(r); row.eachCell({ includeEmpty: true }, function (cel, c) { if (c > 15) return; cel.numFmt = '0.0%'; cel.font = { bold: true, color: { argb: XV.C.ouro } }; XV.preencher(cel, XV.C.ouroClaro); }); });
        wd.getColumn(1).width = 36; for (var c2 = 2; c2 <= 14; c2++) wd.getColumn(c2).width = 13;
        /* orçado × realizado acumulado */
        var ov = FIN.contas().map(function (c) { var o = FIN.soma({ grupo: c.grupo, conta: c.conta, meses: acum, campo: 'orcado' }), r = FIN.soma({ grupo: c.grupo, conta: c.conta, meses: acum }), dv = FIN.desvio(c.grupo, o, r); return [GR.find(function (g) { return g.id === c.grupo; }).nome, c.conta, o, r, r - o, o ? (r - o) / Math.abs(o) : '', dv.nome, o ? r / o : '']; });
        var wo = XV.tabela(wb, 'Orçado x Realizado', ['Grupo', 'Conta', 'Orçado', 'Realizado', 'Desvio (R$)', 'Desvio %', 'Status', 'Execução'], ov, { titulo: 'Orçado × realizado — acumulado até ' + MESES[+mes.slice(5) - 1] + '/' + ano, cor: 'FFB88A4A' });
        ov.forEach(function (_, i) { var row = wo.getRow(5 + i); [3, 4, 5].forEach(function (c) { row.getCell(c).numFmt = R$; }); row.getCell(6).numFmt = '0.0%'; row.getCell(8).numFmt = '0%'; });
      }
      var base = d.linhas.slice().sort(function (a, b) { return a.mes.localeCompare(b.mes) || GR.findIndex(function (g) { return g.id === a.grupo; }) - GR.findIndex(function (g) { return g.id === b.grupo; }); }).map(function (l) { return [l.mes, { receita: 'receita', deducao: 'dedução', custo: 'custo', despesa: 'despesa' }[l.grupo], l.conta, l.centro, l.orcado == null ? '' : l.orcado, l.realizado == null ? '' : l.realizado]; });
      var wl = XV.tabela(wb, 'Lançamentos', COLS, soModelo ? [[mesesAno(ano)[0], 'receita', 'Convênios', 'Internação', 1000000, 950000], [mesesAno(ano)[0], 'dedução', 'Glosas', 'Faturamento', 40000, 52000], [mesesAno(ano)[0], 'custo', 'Pessoal assistencial', 'UTI', 300000, 310000]] : base, { modelo: true, cor: 'FF8A99A6' });
      for (var r2 = 2; r2 <= Math.max(400, base.length + 50); r2++) { wl.getCell(r2, 2).dataValidation = { type: 'list', allowBlank: true, formulae: ['"receita,dedução,custo,despesa"'] }; wl.getCell(r2, 5).numFmt = R$; wl.getCell(r2, 6).numFmt = R$; }
      return XV.salvar(wb, nome);
    }).then(function () { V.registrar('Excel financeiro', nome); V.toast(soModelo ? 'Modelo baixado: preencha a aba Lançamentos e importe.' : 'Excel financeiro baixado.'); })
      .catch(function (e) { console.warn(e); V.toast('Não consegui gerar o Excel: ' + e.message); });
  };

  /* ---------- resumo para a IA (só Diretoria) ---------- */
  FIN.resumoIA = function () {
    if (!FIN.pode() || !FIN.dados()) return null;
    var d = D(), mes = FIN.ultimoMes(), acum = FIN.periodo(mes, true), r = FIN.dre(acum), o = FIN.dre(acum, 'orcado');
    return { ano: d.ano, ultimo_mes_realizado: mes, acumulado_realizado: r, acumulado_orcado: o,
      por_mes: mesesAno(d.ano).filter(FIN.temRealizado).map(function (m) { var x = FIN.dre([m]); return { mes: m, receita_liquida: Math.round(x.liquida), resultado: Math.round(x.resultado), margem: x.margem && +x.margem.toFixed(1), glosas_pct: x.glosaPct && +x.glosaPct.toFixed(1) }; }),
      contas_acumulado: FIN.contas().map(function (c) { var orc = FIN.soma({ grupo: c.grupo, conta: c.conta, meses: acum, campo: 'orcado' }), rea = FIN.soma({ grupo: c.grupo, conta: c.conta, meses: acum }); return { grupo: c.grupo, conta: c.conta, orcado: Math.round(orc), realizado: Math.round(rea), status: FIN.desvio(c.grupo, orc, rea).nome }; }) };
  };

  /* ---------- base de apresentação: valores coerentes com os KPIs de margem e glosas ---------- */
  FIN.demo = function (ano, modo) {
    ano = ano || new Date().getFullYear();
    var hoje = new Date(), ultimo = hoje.getFullYear() === ano ? hoje.getMonth() - 1 : 11;
    var margens = [2.4, 2.6, 2.8, 2.9, 3.0, 3.1, 3.4, 3.9, 4.2, 4.6, 5.0], glosas = [8.6, 8.4, 8.2, 8.0, 7.9, 7.8, 7.2, 6.9, 6.1, 5.4, 4.9];
    var base0 = 9200000, orc0 = 9300000, margemOrc = 0.06;
    var REC = [['SUS', 'Internação', .20], ['SUS', 'Pronto-Socorro', .08], ['Convênios', 'Internação', .22], ['Convênios', 'Centro Cirúrgico', .18], ['Convênios', 'UTI', .14], ['Convênios', 'Pronto-Socorro', .08], ['Particular', 'Centro Cirúrgico', .06], ['Particular', 'Pronto-Socorro', .04]];
    var CUS = [['Pessoal assistencial', 'Internação', .17], ['Pessoal assistencial', 'UTI', .12], ['Pessoal assistencial', 'Pronto-Socorro', .10], ['Pessoal assistencial', 'Centro Cirúrgico', .09], ['Materiais e medicamentos', 'Farmácia', .19], ['Serviços médicos terceirizados', 'Centro Cirúrgico', .08], ['Exames de apoio (laboratório e imagem)', 'Internação', .05]];
    /* (conteúdo interno removido) */
    var DES = [['Pessoal administrativo', 'Administração', .07], ['Energia, água e gases', 'Administração', .04], ['Manutenção predial e de equipamentos', 'Administração', .03], ['Tecnologia da informação', 'TI', .03], ['Serviços administrativos terceirizados', 'Administração', .03]];
    var linhas = [], semente = 7, rnd = function () { semente = (semente * 9301 + 49297) % 233280; return semente / 233280; };
    var somaPeso = function (l) { return l.reduce(function (a, x) { return a + x[2]; }, 0); };
    mesesAno(ano).forEach(function (m, i) {
      var sazon = 1 + 0.04 * Math.sin((i + 2) / 12 * 2 * Math.PI), B = base0 * sazon * (1 + i * 0.004);
      var orcB = orc0 * sazon * (1 + i * 0.004), orcG = 0.05, orcM = margemOrc;
      var real = i <= ultimo, g = real ? glosas[i] / 100 : null, mg = real ? margens[i] / 100 : null;
      var gerar = function (lista, grupo, totalOrc, totalReal) {
        var p = somaPeso(lista), ruido = lista.map(function () { return 1 + (rnd() - 0.5) * 0.06; }), pr = lista.reduce(function (a, x, k) { return a + x[2] * ruido[k]; }, 0);
        lista.forEach(function (x, k) { linhas.push({ mes: m, grupo: grupo, conta: x[0], centro: x[1], orcado: Math.round(totalOrc * x[2] / p), realizado: totalReal == null ? null : Math.round(totalReal * x[2] * ruido[k] / pr) }); });
      };
      gerar(REC, 'receita', orcB, real ? B : null);
      linhas.push({ mes: m, grupo: 'deducao', conta: 'Glosas', centro: 'Faturamento', orcado: Math.round(orcB * orcG), realizado: real ? Math.round(B * g) : null });
      linhas.push({ mes: m, grupo: 'deducao', conta: 'Impostos sobre a receita', centro: 'Faturamento', orcado: Math.round(orcB * 0.03), realizado: real ? Math.round(B * 0.03) : null });
      var Lo = orcB * (1 - orcG - 0.03), Lr = real ? B * (1 - g - 0.03) : null, Co = Lo * (1 - orcM), Cr = real ? Lr * (1 - mg) : null, kc = somaPeso(CUS) / (somaPeso(CUS) + somaPeso(DES));
      gerar(CUS, 'custo', Co * kc, real ? Cr * kc : null);
      gerar(DES, 'despesa', Co * (1 - kc), real ? Cr * (1 - kc) : null);
    });
    /* fecha a conta: margem e glosas exatas do mês (arredondamento) */
    mesesAno(ano).forEach(function (m, i) {
      if (i > ultimo) return; var ls = linhas.filter(function (l) { return l.mes === m; }), b = ls.filter(function (l) { return l.grupo === 'receita'; }).reduce(function (a, l) { return a + l.realizado; }, 0);
      var gl = ls.find(function (l) { return l.conta === 'Glosas'; }); gl.realizado = Math.round(b * glosas[i] / 100);
      var imp = ls.find(function (l) { return /Impostos/.test(l.conta); }); imp.realizado = Math.round(b * 0.03);
      var L = b - gl.realizado - imp.realizado, alvo = L * (1 - margens[i] / 100), cd = ls.filter(function (l) { return l.grupo === 'custo' || l.grupo === 'despesa'; }), atual = cd.reduce(function (a, l) { return a + l.realizado; }, 0);
      cd[0].realizado += Math.round(alvo - atual);
    });
    return { ano: ano, centros: uniq(linhas.map(function (l) { return l.centro; })), linhas: linhas };
  };

  /* =================== TELA =================== */
  var ABAS = [['visao', 'Visão geral', 'painel'], ['orcado', 'Orçado × Realizado', 'grafico'], ['dre', 'DRE gerencial', 'lista'], ['planilhas', 'Planilhas (Excel)', 'planilha']];
  V.telas.financeiro = function (main, params) {
    if (!FIN.pode()) { main.insertAdjacentHTML('beforeend', '<div class="card empty">' + ic('escudo') + 'O Painel Financeiro é restrito à Diretoria.</div>'); return; }
    var aba = ABAS.some(function (a) { return a[0] === params.aba; }) ? params.aba : 'visao', d = FIN.dados();
    main.insertAdjacentHTML('beforeend', '<div class="row estr-cab"><div class="tabs" role="tablist">' + ABAS.map(function (a) { return '<a role="tab" href="#/financeiro?aba=' + a[0] + '" aria-selected="' + (a[0] === aba) + '">' + ic(a[2], 'ic-sm') + a[1] + '</a>'; }).join('') + '</div>' +
      '<div class="row estr-botoes"><button class="btn" data-imp>' + ic('subir') + 'Importar Excel</button><button class="btn" data-modelo>' + ic('baixar') + 'Modelo de lançamentos</button>' + (d ? '<button class="btn gold" data-xl>' + ic('planilha') + 'Excel do financeiro</button>' : '') + '<button class="btn ai-btn" data-ia>' + ic('ia') + 'Analisar com IA</button></div></div><div data-fin></div>');
    var c = main.querySelector('[data-fin]');
    main.querySelector('[data-imp]').onclick = function () { abrirExcel(function (wb, f) { var r = FIN.lerLancamentos(wb); if (r && r.linhas.length) aplicarLancamentos(r, f.name); else { V.toast('Não achei a aba de lançamentos: abrindo em Planilhas.'); planilhaAberta = { wb: wb, nome: f.name, file: f }; location.hash = '#/financeiro?aba=planilhas'; } }); };
    main.querySelector('[data-modelo]').onclick = function () { FIN.excel(true); };
    if (!FIN.editar()) main.querySelector('[data-imp]').hidden = true; // TI: só leitura
    if (main.querySelector('[data-xl]')) main.querySelector('[data-xl]').onclick = function () { V.toast('Montando o Excel…'); FIN.excel(); };
    main.querySelector('[data-ia]').onclick = function () { V.assistenteCom('Analise o Painel Financeiro (dados em planejamento/financeiro do contexto): resultado, margem, glosas, maiores desvios do orçado e o que fazer. Use só os números do VISION.', [], 'analise-variacao'); };
    if (!d && aba !== 'planilhas') { c.innerHTML = vazio(); ligarVazio(c); return; }
    ({ visao: visao, orcado: orcado, dre: dre, planilhas: planilhas })[aba](c, params);
  };
  function vazio() {
    return '<div class="card estr-vazio"><div class="estr-vazio-ic">' + ic('grafico') + '</div><h2>Painel Financeiro</h2><p>Receita, custos, resultado, margem e glosas, com <b>orçado × realizado</b> e <b>DRE gerencial</b> mês a mês. Os números alimentam os KPIs de margem e glosas do Planejamento.</p>' + guia() + '</div>';
  }
  function ligarVazio(c) { var b = c.querySelector('[data-guia-modelo]'); if (b) b.onclick = function () { FIN.excel(true); }; }
  function guia() {
    return '<div class="fin-guia">' + [['1', 'Baixe o modelo', 'Botão <b>Modelo de lançamentos</b>: uma linha por mês, conta e centro de custo, com orçado e realizado.', 'baixar'], ['2', 'Preencha ou cole', 'Use a exportação do seu sistema contábil: as colunas Mês, Grupo, Conta, Centro, Orçado e Realizado bastam.', 'planilha'], ['3', 'Importe', '<b>Importar Excel</b>: o VISION confere e mostra antes de gravar. Pode atualizar só os meses novos.', 'subir'], ['4', 'Analise e gere', 'Painel, DRE e desvios prontos. <b>Analisar com IA</b> explica os desvios; <b>Excel do financeiro</b> sai formatado.', 'ia']]
      .map(function (p) { return '<div class="fin-passo"><span>' + p[0] + '</span><div><b>' + ic(p[3], 'ic-sm') + p[1] + '</b><small>' + p[2] + '</small></div></div>'; }).join('') + '</div>';
  }
  function periodoUI(c, params, cb) {
    var mes = params.mes && /^\d{4}-\d{2}$/.test(params.mes) ? params.mes : FIN.ultimoMes(), acum = params.ac !== '0', ms = mesesAno(D().ano).filter(FIN.temRealizado);
    var html = '<div class="row fin-per">' + (params.aba === 'visao' || !params.aba ? '<span class="fin-saida">' + X.botoesSaida() + '</span>' : '') + '<select class="input" data-mes style="width:auto">' + ms.map(function (m) { return '<option value="' + m + '"' + (m === mes ? ' selected' : '') + '>' + MESES[+m.slice(5) - 1] + '/' + m.slice(0, 4) + '</option>'; }).join('') + '</select><div class="chips"><button class="chip" data-ac="0" aria-pressed="' + !acum + '" data-dica="' + esc(FIN.DICAS['Só o mês']) + '">Só o mês</button><button class="chip" data-ac="1" aria-pressed="' + acum + '" data-dica="' + esc(FIN.DICAS['Acumulado no ano']) + '">Acumulado no ano</button></div></div>';
    return { html: html, mes: mes, acum: acum, ligar: function () { var aba = params.aba || 'visao'; c.querySelector('[data-mes]').onchange = function () { location.hash = '#/financeiro?aba=' + aba + '&mes=' + this.value + '&ac=' + (acum ? 1 : 0); }; V.$$('[data-ac]', c).forEach(function (b) { b.onclick = function () { location.hash = '#/financeiro?aba=' + aba + '&mes=' + mes + '&ac=' + b.dataset.ac; }; }); } };
  }
  var FAROL = { ok: '#2F8A5F', warn: '#C98A12', bad: '#C0392B', none: '#8A99A6' };
  function visao(c, params) {
    var p = periodoUI(c, params), meses = FIN.periodo(p.mes, p.acum), R = FIN.dre(meses), O = FIN.dre(meses, 'orcado'), ms = mesesAno(D().ano).filter(FIN.temRealizado);
    var card = function (rot, val, sub, cls, icone) { return '<div class="card kpi ' + (cls || '') + '"><div class="lbl">' + ic(icone || 'grafico') + FIN.dica(rot) + '</div><div class="val num">' + val + '</div><div class="sub">' + sub + '</div></div>'; };
    var var1 = function (r, o, maiorBom) { if (!o) return ''; var d = (r - o) / Math.abs(o) * 100, bom = maiorBom ? d >= 0 : d <= 0; return '<span style="color:' + (bom ? FAROL.ok : FAROL.bad) + ';font-weight:700">' + (d >= 0 ? '▲ ' : '▼ ') + pct(Math.abs(d)) + '</span> vs orçado'; };
    var cd = FIN.contas().map(function (x) { var o = FIN.soma({ grupo: x.grupo, conta: x.conta, meses: meses, campo: 'orcado' }), r = FIN.soma({ grupo: x.grupo, conta: x.conta, meses: meses }), dv = FIN.desvio(x.grupo, o, r); return { x: x, o: o, r: r, d: r - o, dv: dv, impacto: x.grupo === 'receita' ? o - r : r - o }; }).filter(function (z) { return z.dv.nome === 'Desfavorável'; }).sort(function (a, b) { return b.impacto - a.impacto; }).slice(0, 6);
    var kl = FIN.kpisLigados();
    c.innerHTML = FIN.guia('visao') + p.html + '<div class="kpis">' +
      card('Receita líquida', FIN.reais(R.liquida, true), var1(R.liquida, O.liquida, true), '', 'grafico') +
      card('Custos + despesas', FIN.reais(R.custos + R.despesas, true), var1(R.custos + R.despesas, O.custos + O.despesas, false), '', 'lista') +
      card('Resultado operacional', FIN.reais(R.resultado, true), 'orçado ' + FIN.reais(O.resultado, true), R.resultado >= O.resultado ? 'ok' : 'alerta', 'alvo') +
      card('Margem operacional', pct(R.margem), 'orçado ' + pct(O.margem), R.margem >= O.margem ? 'ok' : 'alerta', 'grafico') +
      card('Índice de glosas', pct(R.glosaPct), 'orçado ' + pct(O.glosaPct) + ' · ' + FIN.reais(R.glosas, true), R.glosaPct <= O.glosaPct ? 'ok' : 'alerta', 'alerta') + '</div>' +
      '<div class="dash" style="margin-top:14px"><div class="card s7"><h2>' + ic('grafico') + 'Receita líquida × custos e despesas (R$ mil)</h2>' + V.grafico({ tipo: 'barras', rotulos: ms.map(function (m) { return MESES[+m.slice(5) - 1]; }), series: [{ nome: 'Receita líquida', valores: ms.map(function (m) { return Math.round(FIN.dre([m]).liquida / 1000); }), cor: '#164C72' }, { nome: 'Custos + despesas', valores: ms.map(function (m) { var r = FIN.dre([m]); return Math.round((r.custos + r.despesas) / 1000); }), cor: '#B88A4A' }], nota: 'Valores em milhares de reais (R$ mil). Barra azul = o que ficou para a instituição depois de glosas e impostos. Barra dourada = tudo o que foi gasto. Azul maior que dourada = mês com sobra; menor = mês com prejuízo. Passe o mouse em uma barra para ver o valor.' }) + '</div>' +
      '<div class="card s5"><h2>' + ic('alvo') + 'Margem e glosas (%)</h2>' + V.grafico(FIN.specMargem(ms)) + '</div>' +
      '<div class="card s7"><h2>' + ic('alerta') + 'Maiores desvios desfavoráveis</h2>' + (cd.length ? '<div class="table-wrap"><table class="tb"><thead><tr><th>' + FIN.dica('Conta') + '</th><th>' + FIN.dica('Orçado') + '</th><th>' + FIN.dica('Realizado') + '</th><th>' + FIN.dica('Impacto') + '</th></tr></thead><tbody>' + cd.map(function (z) { return '<tr><td><b>' + (FIN.DICAS[z.x.conta] ? FIN.dica(z.x.conta) : FIN.dicaConta(z.x.conta)) + '</b><div class="t-sub">' + FIN.dica(GR.find(function (g) { return g.id === z.x.grupo; }).nome) + '</div></td><td class="num">' + FIN.reais(z.o) + '</td><td class="num">' + FIN.reais(z.r) + '</td><td class="num" style="color:' + FAROL[z.dv.cls] + ';font-weight:700"><span class="dica" data-dica="' + esc(z.x.grupo === 'receita' ? 'Entrou ' + FIN.reais(z.impacto) + ' a menos do que o orçado nesta receita (' + FIN.reais(z.r) + ' realizado contra ' + FIN.reais(z.o) + ' orçado).' : 'Saiu ' + FIN.reais(z.impacto) + ' a mais do que o orçado nesta conta (' + FIN.reais(z.r) + ' realizado contra ' + FIN.reais(z.o) + ' orçado).') + ' Esse valor reduziu o resultado do período.">' + FIN.reais(z.impacto) + '</span></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">' + ic('check') + 'Nenhum desvio desfavorável no período.</div>') + '</div>' +
      '<div class="card s5"><h2>' + ic('alvo') + 'Ligado ao Planejamento</h2>' + (kl.length ? kl.map(function (k) { var f = V.ESTR.farol(k); return '<div class="row" style="gap:8px;margin:6px 0"><i class="farol f-' + f.cls + '"></i><a href="#" data-k="' + k.id + '"><b>' + esc(k.nome) + '</b></a><span class="spacer"></span><small class="num">' + (f.ultimo ? f.ultimo.valor + (k.unidade === '%' ? '%' : '') + ' (' + esc(f.ultimo.periodo) + ')' : '—') + ' / meta ' + esc(String(k.meta)) + '</small></div>'; }).join('') + '<button class="btn sm gold" data-sync style="margin-top:8px">' + ic('atualizar', 'ic-sm') + 'Atualizar estes KPIs com o financeiro</button><p class="muted" style="font-size:12.5px;margin:6px 0 0">Lança a margem e o índice de glosas de cada mês realizado como medição dos KPIs.</p>' : '<p class="muted">Nenhum KPI de margem ou glosas no Planejamento Estratégico.</p>') + '</div></div>';
    p.ligar();
    var s = c.querySelector('[data-sync]'); if (s) s.onclick = function () { var n = FIN.atualizarKpis(); V.toast(n + ' medição(ões) lançadas nos KPIs.'); V.rota(); };
    V.$$('[data-k]', c).forEach(function (a) { a.onclick = function (e) { e.preventDefault(); V.ESTR.detalheKpi(a.dataset.k); }; });
    X.saida(c.querySelector('.fin-per'), function () { return { titulo: 'Painel Financeiro', subtitulo: (V.S.org.nome || '') + ' · ' + (p.acum ? 'acumulado até ' : '') + MESES[+p.mes.slice(5) - 1] + '/' + p.mes.slice(0, 4), html: '<h2>Resumo</h2>' + X.tabelaHtml([['Indicador', 'Realizado', 'Orçado'], ['Receita líquida', FIN.reais(R.liquida), FIN.reais(O.liquida)], ['Custos + despesas', FIN.reais(R.custos + R.despesas), FIN.reais(O.custos + O.despesas)], ['Resultado operacional', FIN.reais(R.resultado), FIN.reais(O.resultado)], ['Margem operacional', pct(R.margem), pct(O.margem)], ['Índice de glosas', pct(R.glosaPct), pct(O.glosaPct)]]) + '<h2>Maiores desvios desfavoráveis</h2>' + X.tabelaHtml([['Conta', 'Orçado', 'Realizado', 'Impacto']].concat(cd.map(function (z) { return [z.x.conta, FIN.reais(z.o), FIN.reais(z.r), FIN.reais(z.impacto)]; }))) }; });
  }
  function orcado(c, params) {
    var p = periodoUI(c, params), meses = FIN.periodo(p.mes, p.acum), centro = params.centro || '';
    var linhaHtml = function (x) { var o = FIN.soma({ grupo: x.grupo, conta: x.conta, meses: meses, campo: 'orcado', centro: centro }), r = FIN.soma({ grupo: x.grupo, conta: x.conta, meses: meses, centro: centro }); if (!o && !r) return ''; var dv = FIN.desvio(x.grupo, o, r), ex = o ? r / o * 100 : 0; return '<tr><td>' + FIN.dicaConta(x.conta) + '</td><td class="num">' + FIN.reais(o) + '</td><td class="num">' + FIN.reais(r) + '</td><td class="num">' + FIN.reais(r - o) + '</td><td class="num">' + (o ? pct((r - o) / Math.abs(o) * 100) : '—') + '</td><td><span class="badge" style="background:' + FAROL[dv.cls] + ';color:#fff" data-dica="' + esc(FIN.DICAS[dv.nome] || '') + '">' + dv.nome + '</span></td><td style="min-width:120px"><div class="progress"><i style="width:' + Math.min(100, ex) + '%;background:' + FAROL[dv.cls] + '"></i></div><small class="num">' + pct(ex, 0) + '</small></td></tr>'; };
    c.innerHTML = FIN.guia('orcado') + p.html.replace('</div></div>', '</div><select class="input" data-centro style="width:auto" data-dica="' + esc(FIN.DICAS['Centro de custo']) + '"><option value="">Todos os centros de custo</option>' + D().centros.map(function (x) { return '<option' + (x === centro ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></div>') +
      GR.map(function (g) { var o = FIN.soma({ grupo: g.id, meses: meses, campo: 'orcado', centro: centro }), r = FIN.soma({ grupo: g.id, meses: meses, centro: centro }), dv = FIN.desvio(g.id, o, r); return '<div class="card fin-grupo"><h3>' + FIN.dica(g.nome) + '<span class="spacer"></span><small class="num">orçado ' + FIN.reais(o, true) + ' · realizado ' + FIN.reais(r, true) + '</small><span class="badge" style="background:' + FAROL[dv.cls] + ';color:#fff;margin-left:8px" data-dica="' + esc(FIN.DICAS[dv.nome] || '') + '">' + dv.nome + '</span></h3><div class="table-wrap"><table class="tb"><thead><tr>' + ['Conta', 'Orçado', 'Realizado', 'Desvio', 'Desvio %', 'Status', 'Execução'].map(function (h) { return '<th>' + FIN.dica(h) + '</th>'; }).join('') + '</tr></thead><tbody>' + FIN.contas().filter(function (x) { return x.grupo === g.id; }).map(linhaHtml).join('') + '</tbody></table></div></div>'; }).join('');
    p.ligar();
    c.querySelector('[data-centro]').onchange = function () { location.hash = '#/financeiro?aba=orcado&mes=' + p.mes + '&ac=' + (p.acum ? 1 : 0) + (this.value ? '&centro=' + encodeURIComponent(this.value) : ''); };
  }
  function dre(c) {
    var ms = mesesAno(D().ano), feitos = ms.filter(FIN.temRealizado), R = FIN.dre(feitos);
    var lin = function (rot, f, cls) { return '<tr class="' + (cls || '') + '"><td>' + FIN.dica(rot) + '</td>' + ms.map(function (m) { return '<td class="num">' + (FIN.temRealizado(m) ? FIN.reais(f(FIN.dre([m])), true) : '<span class="muted">—</span>') + '</td>'; }).join('') + '<td class="num"><b>' + FIN.reais(f(R), true) + '</b></td><td class="num">' + (R.liquida ? pct(f(R) / R.liquida * 100) : '—') + '</td></tr>'; };
    var porConta = function (g) { return FIN.contas().filter(function (x) { return x.grupo === g; }).map(function (x) { return '<tr class="fin-sub"><td>' + FIN.dicaConta(x.conta) + '</td>' + ms.map(function (m) { return '<td class="num">' + (FIN.temRealizado(m) ? FIN.reais(FIN.soma({ grupo: g, conta: x.conta, meses: [m] }), true) : '') + '</td>'; }).join('') + '<td class="num">' + FIN.reais(FIN.soma({ grupo: g, conta: x.conta, meses: feitos }), true) + '</td><td></td></tr>'; }).join(''); };
    c.innerHTML = FIN.guia('dre') + '<div class="card"><h2>' + ic('lista') + 'DRE gerencial ' + D().ano + ' <small class="muted">— realizado; acumulado até ' + (feitos.length ? MESES[feitos.length - 1] : '—') + '</small></h2><div class="table-wrap"><table class="tb fin-dre"><thead><tr><th>' + FIN.dica('Linha') + '</th>' + MESES.map(function (m) { return '<th>' + m + '</th>'; }).join('') + '<th>' + FIN.dica('Acumulado') + '</th><th>' + FIN.dica('% RL') + '</th></tr></thead><tbody>' +
      lin('Receita bruta', function (r) { return r.bruta; }, 'fin-forte') + porConta('receita') + lin('(−) Deduções', function (r) { return -r.deducoes; }) + porConta('deducao') + lin('= Receita líquida', function (r) { return r.liquida; }, 'fin-forte') +
      lin('(−) Custos assistenciais', function (r) { return -r.custos; }) + porConta('custo') + lin('= Resultado bruto', function (r) { return r.resultadoBruto; }, 'fin-forte') + lin('(−) Despesas operacionais', function (r) { return -r.despesas; }) + porConta('despesa') + lin('= Resultado operacional', function (r) { return r.resultado; }, 'fin-total') +
      '<tr class="fin-ind"><td>' + FIN.dica('Margem operacional') + '</td>' + ms.map(function (m) { return '<td class="num">' + (FIN.temRealizado(m) ? pct(FIN.dre([m]).margem) : '') + '</td>'; }).join('') + '<td class="num"><b>' + pct(R.margem) + '</b></td><td></td></tr>' +
      '<tr class="fin-ind"><td>' + FIN.dica('Índice de glosas') + '</td>' + ms.map(function (m) { return '<td class="num">' + (FIN.temRealizado(m) ? pct(FIN.dre([m]).glosaPct) : '') + '</td>'; }).join('') + '<td class="num"><b>' + pct(R.glosaPct) + '</b></td><td></td></tr></tbody></table></div></div>';
  }

  /* ---------- Planilhas: qualquer Excel ---------- */
  var planilhaAberta = null;
  function lerArquivo(f, cb) { if (f.size > 20 * 1048576) { V.toast('Arquivo acima de 20 MB.'); return; } V.toast('Lendo ' + f.name + '…'); V.carregarScript(X.CDN.xlsx).then(function () { return f.arrayBuffer(); }).then(function (b) { cb(window.XLSX.read(b, { type: 'array', cellDates: true }), f); }).catch(function (e) { V.toast('Não consegui ler: ' + e.message); }); }
  FIN.abrirArquivo = function (f) { lerArquivo(f, function (wb, ff) { planilhaAberta = { wb: wb, nome: ff.name, file: ff }; if (location.hash.indexOf('aba=planilhas') < 0 || /&s=/.test(location.hash)) location.hash = '#/financeiro?aba=planilhas'; else V.rota(); }); };
  function abrirExcel(cb) {
    var i = document.createElement('input'); i.type = 'file'; i.accept = '.xlsx,.xls,.xlsm,.csv,.ods';
    i.onchange = function () { var f = i.files[0]; if (f) lerArquivo(f, cb); };
    i.click();
  }
  function planilhas(c, params) {
    var pa = planilhaAberta, abaSel = +(params.s || 0);
    var topo = '<div class="card fin-wb-topo"><div class="row" style="gap:10px;flex-wrap:wrap"><div style="flex:1;min-width:240px"><h2 style="margin:0">' + ic('planilha') + 'Trabalhar com Excel</h2><small class="muted">Abra ou arraste qualquer planilha para cá: o VISION mostra, confere, manda para a IA analisar ou gerar novas planilhas e baixa com o layout VISION.</small></div><button class="btn gold" data-abrir>' + ic('subir') + (pa ? 'Abrir outra planilha' : 'Abrir planilha') + '</button></div></div>';
    if (!pa) {
      c.innerHTML = topo + '<div class="card"><h3 style="margin-top:0">' + ic('ia', 'ic-sm') + ' Como usar</h3><div class="fin-guia">' + [['1', 'Abra a planilha', 'Excel (.xlsx, .xls), CSV ou ODS de qualquer sistema: faturamento, folha, estoque, orçamento.'], ['2', 'Confira', 'Veja abas, colunas, totais e problemas de dados (células vazias, texto em coluna de número).'], ['3', 'Peça à IA', '“Resuma por convênio”, “monte o fluxo de caixa”, “ache as glosas mais caras”: a IA responde e entrega uma planilha nova.'], ['4', 'Baixe formatado', 'Qualquer planilha sai com capa, cabeçalho, filtros, cores de status e barras de progresso.']].map(function (p) { return '<div class="fin-passo"><span>' + p[0] + '</span><div><b>' + p[1] + '</b><small>' + p[2] + '</small></div></div>'; }).join('') + '</div>' +
        '<p class="muted" style="font-size:13px;margin:10px 0 0">Dica: se a planilha tiver as colunas <b>Mês, Grupo, Conta, Centro de custo, Orçado, Realizado</b>, ela alimenta o Painel Financeiro direto.</p></div>';
      c.querySelector('[data-abrir]').onclick = abrirPl(c);
      return;
    }
    var wb = pa.wb, nomes = wb.SheetNames, nome = nomes[Math.min(abaSel, nomes.length - 1)], ls = window.XLSX.utils.sheet_to_json(wb.Sheets[nome], { header: 1, defval: '', raw: true });
    var ncol = ls.reduce(function (a, l) { return Math.max(a, l.length); }, 0), cab = ls[0] || [], dadosL = ls.slice(1).filter(function (l) { return l.some(function (x) { return String(x).trim(); }); });
    var info = [];
    for (var cI = 0; cI < ncol; cI++) { var vals = dadosL.map(function (l) { return l[cI]; }).filter(function (v) { return v !== '' && v != null; }), nums = vals.filter(function (v) { return typeof v === 'number'; }), txtNum = vals.filter(function (v) { return typeof v === 'string' && num(v) != null && /\d/.test(v); }); info.push({ nome: String(cab[cI] || 'Coluna ' + (cI + 1)), vazias: dadosL.length - vals.length, soma: nums.length ? nums.reduce(function (a, b) { return a + b; }, 0) : null, numerica: nums.length > vals.length * 0.6, textoNumero: txtNum.length }); }
    var problemas = []; info.forEach(function (x) { if (x.vazias && x.vazias > dadosL.length * 0.2) problemas.push(x.nome + ': ' + x.vazias + ' célula(s) vazia(s)'); if (x.textoNumero) problemas.push(x.nome + ': ' + x.textoNumero + ' número(s) guardado(s) como texto'); });
    var cel = function (v) { return v instanceof Date ? V.data(v.toISOString().slice(0, 10)) : typeof v === 'number' ? v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : esc(String(v)); };
    var lan = FIN.lerLancamentos(wb);
    c.innerHTML = topo + '<div class="card"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><b>' + ic('arquivo', 'ic-sm') + esc(pa.nome) + '</b><span class="muted">· ' + nomes.length + ' aba(s)</span><span class="spacer"></span>' +
        (lan && lan.linhas.length ? '<button class="btn sm gold" data-usar>' + ic('grafico', 'ic-sm') + 'Usar no Painel Financeiro (' + lan.linhas.length + ')</button>' : '') + '<button class="btn sm" data-bonito>' + ic('baixar', 'ic-sm') + 'Baixar com layout VISION</button></div>' +
        '<div class="chips" style="margin:10px 0">' + nomes.map(function (n, i) { return '<a class="chip" href="#/financeiro?aba=planilhas&s=' + i + '" aria-pressed="' + (n === nome) + '">' + esc(n) + '</a>'; }).join('') + '</div>' +
        '<div class="fin-wb-info"><span><b>' + dadosL.length + '</b> linhas</span><span><b>' + ncol + '</b> colunas</span>' + info.filter(function (x) { return x.soma != null && x.numerica; }).slice(0, 4).map(function (x) { return '<span>Σ ' + esc(x.nome) + ': <b>' + x.soma.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '</b></span>'; }).join('') + '</div>' +
        (problemas.length ? '<div class="notice warn" style="margin:8px 0">' + ic('alerta') + '<div><b>Conferência:</b> ' + problemas.slice(0, 6).map(esc).join(' · ') + '</div></div>' : '<div class="notice" style="margin:8px 0">' + ic('check') + '<div>Nenhum problema evidente de preenchimento nesta aba.</div></div>') +
        '<div class="table-wrap fin-wb-grade"><table class="tb"><thead><tr><th>#</th>' + Array.apply(null, Array(ncol)).map(function (_, i) { return '<th>' + esc(String(cab[i] || '')) + '</th>'; }).join('') + '</tr></thead><tbody>' + dadosL.slice(0, 200).map(function (l, i) { return '<tr><td class="muted">' + (i + 2) + '</td>' + Array.apply(null, Array(ncol)).map(function (_, k) { return '<td' + (typeof l[k] === 'number' ? ' class="num"' : '') + '>' + cel(l[k] == null ? '' : l[k]) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' + (dadosL.length > 200 ? '<small class="muted">Mostrando 200 de ' + dadosL.length + ' linhas.</small>' : '') + '</div>' +
      '<div class="card fin-pedir"><h3 style="margin-top:0">' + ic('ia', 'ic-sm') + ' Pedir à IA</h3><div class="chips" style="margin-bottom:8px">' + ['Analise esta planilha: estrutura, totais, problemas e o que ela mostra', 'Monte uma planilha resumo por mês e por categoria', 'Encontre valores fora do padrão e explique', 'Monte o fluxo de caixa dos próximos 12 meses só com estes dados', 'Compare orçado e realizado e explique os desvios'].map(function (t) { return '<button class="chip" data-sug>' + esc(t) + '</button>'; }).join('') + '</div>' +
        '<textarea class="input" rows="2" data-pedido placeholder="Escreva o que você quer: ex. “consolide as abas por convênio e gere um Excel com gráfico de barras”"></textarea><div class="row end" style="margin-top:8px"><button class="btn ai-btn" data-mandar>' + ic('enviar') + 'Enviar para o VISION IA</button></div>' +
        '<small class="muted">A IA lê a planilha anexada e responde com números dela. Quando pedir planilha nova, ela aparece com o botão Excel (layout VISION).</small></div>';
    c.querySelector('[data-abrir]').onclick = abrirPl(c);
    var u = c.querySelector('[data-usar]'); if (u) u.onclick = function () { aplicarLancamentos(lan, pa.nome); };
    c.querySelector('[data-bonito]').onclick = function () { X.excel(pa.nome.replace(/\.\w+$/, '') + ' - VISION', nomes.map(function (n) { var l = window.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' }).filter(function (r) { return r.some(function (x) { return String(x).trim(); }); }).map(function (r) { return r.map(function (v) { return v instanceof Date ? v.toISOString().slice(0, 10) : v; }); }); return { nome: n, linhas: l.length ? l : [['(vazia)']] }; })); };
    V.$$('[data-sug]', c).forEach(function (b) { b.onclick = function () { c.querySelector('[data-pedido]').value = b.textContent; }; });
    c.querySelector('[data-mandar]').onclick = function () { var t = c.querySelector('[data-pedido]').value.trim(); if (!t) { V.toast('Escreva o pedido.'); return; } V.assistenteCom(t + '\n\n(Planilha anexada: ' + pa.nome + '. Use só os dados dela. Se o pedido for uma planilha, entregue em vision-planilha.)', [pa.file], 'planilha-excel'); };
  }
  function abrirPl(c) {
    /* arrastar e soltar em qualquer ponto da aba */
    c.ondragover = function (e) { e.preventDefault(); c.classList.add('fin-arrastando'); }; c.ondragleave = function () { c.classList.remove('fin-arrastando'); };
    c.ondrop = function (e) { e.preventDefault(); c.classList.remove('fin-arrastando'); var f = e.dataTransfer && e.dataTransfer.files[0]; if (f) FIN.abrirArquivo(f); };
    return function () { var i = document.createElement('input'); i.type = 'file'; i.accept = '.xlsx,.xls,.xlsm,.csv,.ods'; i.onchange = function () { if (i.files[0]) FIN.abrirArquivo(i.files[0]); }; i.click(); };
  }
})();

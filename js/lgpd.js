/* VISION — privacidade e proteção de dados (LGPD, Lei 13.709/2018).
   - Aviso de privacidade com ciência registrada de cada usuário (transparência, art. 6º VI e art. 9º)
   - IA: a instituição pode desligar; por padrão os nomes de pessoas, e-mails e CPFs são trocados por códigos antes do envio
     e restaurados na resposta (minimização e pseudonimização, art. 6º III e art. 13 §4º; transferência internacional, art. 33)
   - Alerta ao digitar dados de pacientes (dado sensível de saúde, art. 11): o VISION não é prontuário
   - Painel do encarregado: configuração, trilha de auditoria (servidor) e direitos do titular (exportar/anonimizar, art. 18) */
(function () {
  'use strict';
  var V = window.V, esc = V.esc, ic = V.ic;
  var L = V.LGPD = {};
  var VERSAO_PADRAO = '1.2'; // 1.1: inclui o reconhecimento de voz

  L.cfg = function () {
    var c = V.S.config; c.lgpd = c.lgpd || {};
    var d = { versaoAviso: VERSAO_PADRAO, controlador: '', encarregadoNome: '', encarregadoEmail: '', iaPermitida: true, pseudonimizar: true, reterAudioDias: 90, reterAuditoriaDias: 1825, alertaPacientes: true, vozPermitida: true };
    Object.keys(d).forEach(function (k) { if (c.lgpd[k] === undefined) c.lgpd[k] = d[k]; });
    if (c.lgpd.versaoAviso === '1.0' || c.lgpd.versaoAviso === '1.1') c.lgpd.versaoAviso = VERSAO_PADRAO; // o texto mudou: pede nova ciência
    return c.lgpd;
  };

  /* ---------- aviso de privacidade ---------- */
  L.textoAviso = function () {
    var c = L.cfg(), org = V.S.org.nome || 'a instituição';
    return '# Aviso de privacidade do VISION\n\n' +
      '**Controlador:** ' + (c.controlador || org) + '  \n**Encarregado (DPO):** ' + (c.encarregadoNome || 'a definir') + (c.encarregadoEmail ? ' — ' + c.encarregadoEmail : '') + '\n\n' +
      '## Quais dados tratamos\n- Seus dados de cadastro: nome, e-mail corporativo, celular, foto (opcional), cargo, setor, nível de acesso e chefe imediato.\n- Registros de trabalho: ações, prazos, atualizações, justificativas, cobranças, reuniões (inclusive gravação e transcrição de áudio) e anexos.\n- Registros de uso (auditoria): entradas no sistema, acessos, alterações e arquivos abertos, com data, hora e endereço da rede.\n\n' +
      '## Para quê\nGestão de projetos e ações da instituição: acompanhamento de prazos, cobranças, atas de reunião e indicadores. Base legal: execução de contrato de trabalho e legítimo interesse da instituição na gestão (art. 7º, V e IX da LGPD).\n\n' +
      '## Inteligência artificial\n' + (c.iaPermitida === false ? 'O uso de IA está **desligado** pela instituição.' :
        'Quando você usa recursos de IA, os dados necessários ao pedido são enviados ao provedor de IA contratado pela instituição, que pode estar fora do Brasil. ' + (c.pseudonimizar !== false ? 'Antes do envio, **nomes de pessoas, e-mails e CPFs são trocados por códigos**, e restaurados só na sua tela.' : '')) + '\n\n' +
      'A **pesquisa na web** da IA só funciona quando você liga ou pede. A **memória da IA** guarda preferências suas, que você vê e apaga em Meu perfil. Se a instituição usar a integração com o **GitHub** (exterior), diretores podem enviar título, prazo, prioridade, situação e 5W2H de ações a um repositório privado, sem nomes de usuários cadastrados.\n\n' +
      '## Reconhecimento de voz (opcional)\n' + (c.vozPermitida === false ? 'Desligado pela instituição.' : 'Quem quiser pode cadastrar a própria voz em **Meu perfil**, com **consentimento específico** (dado biométrico, art. 11, I). O VISION guarda apenas uma assinatura numérica da voz (não o áudio), usada somente para identificar suas falas nas atas. A assinatura fica no servidor do hospital, não vai para a IA nem para terceiros e pode ser apagada a qualquer momento, revogando o consentimento. Sem cadastro, suas falas aparecem como "Falante".') + '\n\n' +
      '## Quem acessa\nCada pessoa vê apenas o que o seu nível de acesso permite. Diretores têm visão geral. O provedor de IA e o serviço de e-mail recebem apenas o necessário para cada envio.\n\n' +
      '## Por quanto tempo\nGravações de áudio de reuniões: ' + c.reterAudioDias + ' dias. Registros de auditoria: ' + Math.round(c.reterAuditoriaDias / 365) + ' anos. Demais dados: enquanto necessários à gestão e às obrigações legais da instituição.\n\n' +
      '## Seus direitos (art. 18)\nConfirmação e acesso aos seus dados, correção, anonimização, informação sobre compartilhamento e demais direitos — solicite ao encarregado' + (c.encarregadoEmail ? ' (' + c.encarregadoEmail + ')' : '') + '.\n\n' +
      '## Importante\n**Não registre no VISION dados de pacientes** (nome, CPF, número de prontuário, diagnóstico). O VISION é uma ferramenta de gestão, não de assistência.';
  };
  /* termo de ciência e responsabilidade do VISION: aparece após o cadastro e a cada nova versão */
  L.TERMO_VERSAO = '2026-12';
  L.termoHtml = function () {
    return '<p class="muted" style="margin:-4px 0 12px">Versão ' + L.TERMO_VERSAO + ' · leia antes de acessar o VISION</p>' +
      '<div class="notice warn termo-alerta">' + ic('alerta') + '<div>O VISION reúne <b>informações estratégicas e confidenciais</b> do Hospital São Francisco (planejamento, BSC, indicadores, dados financeiros) e <b>dados pessoais</b> de colaboradores. A Lei Geral de Proteção de Dados (Lei 13.709/2018) exige base legal e medidas de segurança para tratá-los.</div></div>' +
      '<p>Ao acessar o VISION, declaro estar ciente de que:</p><ul class="termo-lista">' +
      '<li>Uso o VISION <b>apenas para a gestão estratégica</b> da instituição e para as atribuições do meu cargo.</li>' +
      '<li><b>É proibido</b> copiar, exportar, fotografar ou enviar dados do VISION (planejamento, KPIs, financeiro, atas, dados de pessoas) a ferramentas de inteligência artificial externas (ChatGPT, Gemini, Copilot, Claude e similares), serviços de mensagem pessoais ou qualquer sistema não autorizado. A IA autorizada é a do próprio VISION.</li>' +
      '<li><b>Não registro dados de pacientes</b> (nome, CPF, prontuário, diagnóstico): o VISION é ferramenta de gestão, não de assistência.</li>' +
      '<li>Não compartilho meu usuário e senha. A senha é pessoal e intransferível.</li>' +
      '<li>Meus acessos e alterações (login, projetos, ações, KPIs, relatórios e e-mails enviados) <b>são registrados</b> e podem ser auditados.</li>' +
      '<li>O uso indevido pode gerar responsabilização administrativa, civil e penal, nos termos da lei e das normas internas.</li></ul>';
  };
  L.termo = function (depois) {
    var eu = V.eu;
    var j = V.janela({ titulo: 'Termo de ciência e responsabilidade', largo: true, semFoco: true,
      corpo: L.termoHtml() + '<label class="row" style="gap:8px;flex-wrap:nowrap;margin-top:8px"><input type="checkbox" data-li> <b>Li o termo acima e estou ciente das minhas responsabilidades.</b></label>',
      rodape: '<button class="btn primary" data-ok disabled>' + ic('check') + 'Aceitar e continuar</button>',
      aoAbrir: function (el, fechar) {
        var x = el.querySelector('[data-fechar]'); if (x) x.style.display = 'none'; // não dá para pular
        var li = el.querySelector('[data-li]'), ok = el.querySelector('[data-ok]');
        li.onchange = function () { ok.disabled = !li.checked; };
        ok.onclick = function () { eu.termoVision = { versao: L.TERMO_VERSAO, em: new Date().toISOString() }; V.salvar(); V.registrar('Aceite do termo de ciência e responsabilidade', 'versão ' + L.TERMO_VERSAO); fechar(); if (depois) depois(); };
      } });
    var scrim = j.el.parentNode.querySelector('.scrim'); if (scrim) scrim.onclick = null;
  };
  L.exigirCiencia = function (depois) {
    var eu = V.eu;
    if (eu && (!V.modoDemo || eu.autoCadastro) && !(eu.termoVision && eu.termoVision.versao === L.TERMO_VERSAO)) { L.termo(function () { L.exigirAviso(depois); }); return; }
    L.exigirAviso(depois);
  };
  L.exigirAviso = function (depois) {
    var c = L.cfg(), eu = V.eu;
    if (!eu || V.modoDemo || (eu.lgpdCiencia && eu.lgpdCiencia.versao === c.versaoAviso)) { if (depois) depois(); return; }
    var j = V.janela({ titulo: 'Aviso de privacidade (LGPD)', largo: true, semFoco: true,
      corpo: '<div class="doc" style="max-height:52vh;overflow:auto;padding-right:6px">' + V.md(L.textoAviso()) + '</div>' +
        '<label class="row" style="gap:8px;margin-top:6px"><input type="checkbox" data-li> <b>Li e estou ciente</b> de como meus dados são tratados no VISION.</label>',
      rodape: '<button class="btn primary" data-ok disabled>' + ic('check') + 'Confirmar e entrar</button>',
      aoAbrir: function (el, fechar) {
        var x = el.querySelector('[data-fechar]'); if (x) x.style.display = 'none'; // não dá para pular
        var li = el.querySelector('[data-li]'), ok = el.querySelector('[data-ok]');
        li.onchange = function () { ok.disabled = !li.checked; };
        ok.onclick = function () { eu.lgpdCiencia = { versao: c.versaoAviso, em: new Date().toISOString() }; V.salvar(); V.registrar('Ciência do aviso de privacidade', 'versão ' + c.versaoAviso); fechar(); if (depois) depois(); };
      } });
    var scrim = j.el.parentNode.querySelector('.scrim'); if (scrim) scrim.onclick = null;
  };

  /* ---------- alerta de dados de pacientes ---------- */
  var CPF = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/, PRONT = /\b(prontu[aá]rio|atendimento|registro)\s*(n[ºo°.]*|n[uú]mero)?\s*:?\s*\d{4,}/i, PAC = /\bpaciente\s+[A-ZÁÉÍÓÚÂÊÔÃÕ][a-záéíóúâêôãõç]+\s+[A-ZÁÉÍÓÚÂÊÔÃÕ]/;
  L.temDadoPaciente = function (txt) { txt = String(txt || ''); return CPF.test(txt) || PRONT.test(txt) || PAC.test(txt); };
  L.conferirTexto = function (txt) {
    if (L.cfg().alertaPacientes === false || !L.temDadoPaciente(txt)) return Promise.resolve(true);
    return V.confirmar('O texto parece conter dados de paciente (CPF, número de prontuário ou nome). Pela LGPD, dados de saúde são sensíveis e não devem ser registrados no VISION. Deseja salvar mesmo assim?', 'Salvar mesmo assim');
  };

  /* ---------- IA: pseudonimização ---------- */
  L.preparaIA = function (o) {
    var c = L.cfg();
    if (c.iaPermitida === false) throw new Error('O uso de IA está desligado pela instituição (Configurações › Privacidade).');
    if (c.pseudonimizar === false) return function (t) { return t; };
    var mapa = [], n = 0, emails = [];
    V.S.usuarios.filter(function (u) { return u.nome && u.nome.length >= 3; }).sort(function (a, b) { return b.nome.length - a.nome.length; }).forEach(function (u) {
      n++; var cod = 'PESSOA_' + (n < 10 ? '0' : '') + n; mapa.push({ nome: u.nome, cod: cod });
      var primeiro = u.nome.split(' ')[0]; if (primeiro.length >= 4 && primeiro !== u.nome) mapa.push({ nome: primeiro, cod: cod + '_N' });
    });
    var re = function (s) { return new RegExp('\\b' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g'); };
    var limpar = function (t) {
      t = String(t || '');
      t = t.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, function (e) { e = e.toLowerCase(); var k = emails.indexOf(e); if (k < 0) { emails.push(e); k = emails.length - 1; } return 'EMAIL_' + (k < 9 ? '0' : '') + (k + 1); });
      mapa.forEach(function (m) { t = t.replace(re(m.nome), m.cod); });
      return t.replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[CPF]');
    };
    o.sistema = limpar(o.sistema) + '\n\nPrivacidade: nomes de pessoas aparecem como códigos (ex.: PESSOA_01). Use exatamente esses códigos ao se referir às pessoas. Endereços de e-mail aparecem como EMAIL_01, EMAIL_02…; para enviar a eles, coloque o código exatamente assim no campo "para".';
    /* copia: alterar o original trocaria os códigos entre rodadas e poderia apontar para a pessoa errada */
    o.mensagens = (o.mensagens || []).map(function (m) { return Object.assign({}, m, { partes: (m.partes || []).map(function (p) { return p.tipo === 'texto' ? Object.assign({}, p, { texto: limpar(p.texto) }) : p; }) }); });
    var volta = mapa.slice().sort(function (a, b) { return b.cod.length - a.cod.length; });
    return function (t) { t = String(t || ''); t = t.replace(/EMAIL_(\d{2,})/g, function (x, k) { return emails[+k - 1] || x; }); volta.forEach(function (m) { t = t.split(m.cod).join(m.nome); }); return t; };
  };

  /* ---------- painel de privacidade (administrador) ---------- */
  L.tela = function (c) {
    var g = L.cfg(), srv = V.SRV && V.SRV.ativo;
    var pessoas = V.S.usuarios.slice().sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome)); });
    c.innerHTML = '<div class="dash"><div class="card s7"><h2>' + ic('escudo') + 'Privacidade e LGPD</h2><div class="grid">' +
      '<div class="grid g2"><label class="field"><span>Controlador (instituição)</span><input class="input" name="controlador" value="' + esc(g.controlador || V.S.org.nome || '') + '"></label>' +
      '<label class="field"><span>Versão do aviso</span><input class="input" name="versaoAviso" value="' + esc(g.versaoAviso) + '"><small class="muted">Mudar a versão pede nova ciência a todos.</small></label>' +
      '<label class="field"><span>Encarregado (DPO)</span><input class="input" name="encarregadoNome" value="' + esc(g.encarregadoNome) + '"></label>' +
      '<label class="field"><span>E-mail do encarregado</span><input class="input" name="encarregadoEmail" value="' + esc(g.encarregadoEmail) + '"></label></div>' +
      '<div class="grid g2"><label class="field"><span>Uso de inteligência artificial</span><select class="input" name="iaPermitida"><option value="1"' + (g.iaPermitida !== false ? ' selected' : '') + '>Permitido</option><option value="0"' + (g.iaPermitida === false ? ' selected' : '') + '>Desligado (nenhum dado vai à IA)</option></select></label>' +
      '<label class="field"><span>Proteger nomes enviados à IA</span><select class="input" name="pseudonimizar"><option value="1"' + (g.pseudonimizar !== false ? ' selected' : '') + '>Sim — trocar nomes, e-mails e CPF por códigos</option><option value="0"' + (g.pseudonimizar === false ? ' selected' : '') + '>Não</option></select></label>' +
      '<label class="field"><span>Guardar gravações de reunião por (dias)</span><input class="input" type="number" min="1" name="reterAudioDias" value="' + g.reterAudioDias + '"></label>' +
      '<label class="field"><span>Guardar auditoria por (dias)</span><input class="input" type="number" min="180" name="reterAuditoriaDias" value="' + g.reterAuditoriaDias + '"></label>' +
      '<label class="field"><span>Reconhecimento de voz (biometria)</span><select class="input" name="vozPermitida"><option value="1"' + (g.vozPermitida !== false ? ' selected' : '') + '>Permitido, com consentimento de cada pessoa</option><option value="0"' + (g.vozPermitida === false ? ' selected' : '') + '>Desligado</option></select></label>' +
      '<label class="field"><span>Alerta de dados de pacientes</span><select class="input" name="alertaPacientes"><option value="1"' + (g.alertaPacientes !== false ? ' selected' : '') + '>Ligado</option><option value="0"' + (g.alertaPacientes === false ? ' selected' : '') + '>Desligado</option></select></label></div>' +
      '<div class="row end"><button class="btn" data-ver>' + ic('olho') + 'Ver aviso</button><button class="btn primary" data-salvar>' + ic('check') + 'Salvar</button></div></div></div>' +
      '<div class="s5" style="display:grid;gap:14px;align-content:start"><div class="card"><h2>' + ic('usuario') + 'Direitos do titular</h2><p class="muted" style="margin-top:0">Atenda pedidos de acesso e de anonimização (art. 18).</p>' +
      '<label class="field"><span>Pessoa</span><select class="input" data-tit>' + pessoas.map(function (u) { return '<option value="' + u.id + '">' + esc(u.nome) + (u.ativo === false ? ' (inativo)' : '') + '</option>'; }).join('') + '</select></label>' +
      '<div class="row" style="margin-top:10px"><button class="btn" data-exp>' + ic('baixar') + 'Exportar dados</button><button class="btn danger" data-anon>' + ic('lixo') + 'Anonimizar</button></div></div>' +
      '<div class="card"><h2>' + ic('relogio') + 'Ciência do aviso</h2><p class="muted" style="margin:0">' + pessoas.filter(function (u) { return u.lgpdCiencia && u.lgpdCiencia.versao === g.versaoAviso; }).length + ' de ' + pessoas.filter(function (u) { return u.ativo !== false; }).length + ' pessoas ativas confirmaram a versão ' + esc(g.versaoAviso) + '.</p><p class="muted" style="margin:6px 0 0">Vozes cadastradas (com consentimento): ' + pessoas.filter(function (u) { return u.voz && (u.voz.vetor || u.voz.ativo); }).length + '.</p></div></div>' +
      '<div class="card s12"><div class="card-head"><h2>' + ic('escudo') + 'Trilha de auditoria</h2>' + (srv ? '<a class="btn sm" href="/api/auditoria.csv" data-csv>' + ic('planilha', 'ic-sm') + 'Baixar CSV</a>' : '') + '</div><div data-aud>' + (srv ? '<span class="typing"><i></i><i></i><i></i></span>' : '<p class="muted">A trilha de auditoria completa (acessos, alterações, arquivos, IA) é registrada no <b>servidor do hospital</b>. Neste computador há só o histórico local (aba Auditoria).</p>') + '</div></div></div>';
    var q = function (n) { return c.querySelector('[name=' + n + ']'); };
    c.querySelector('[data-salvar]').onclick = function () {
      g = L.cfg();
      ['controlador', 'versaoAviso', 'encarregadoNome', 'encarregadoEmail'].forEach(function (k) { g[k] = q(k).value.trim(); });
      g.iaPermitida = q('iaPermitida').value === '1'; g.pseudonimizar = q('pseudonimizar').value === '1'; g.alertaPacientes = q('alertaPacientes').value === '1'; g.vozPermitida = q('vozPermitida').value === '1';
      g.reterAudioDias = Math.max(1, +q('reterAudioDias').value || 90); g.reterAuditoriaDias = Math.max(180, +q('reterAuditoriaDias').value || 1825);
      V.salvar(); V.registrar('Configurações de privacidade alteradas'); if (V.IA) V.IA.atualizarChips(); V.toast('Privacidade salva.');
    };
    c.querySelector('[data-ver]').onclick = function () { V.janela({ titulo: 'Aviso de privacidade', largo: true, corpo: '<div class="doc">' + V.md(L.textoAviso()) + '</div>' }); };
    var sel = c.querySelector('[data-tit]');
    c.querySelector('[data-exp]').onclick = function () {
      var u = V.usuario(sel.value); if (!u) return;
      var p = srv ? V.SRV.titular(u.id) : Promise.resolve({ geradoEm: new Date().toISOString(), titular: Object.assign({}, u, { senhaHash: undefined, sal: undefined, chaves: undefined }),
        acoesResponsavel: V.S.tarefas.filter(function (t) { return t.responsavelId === u.id; }).map(function (t) { return { titulo: t.titulo, prazo: t.prazo, status: t.status }; }),
        registrosEscritos: [].concat.apply([], V.S.tarefas.map(function (t) { return (t.atualizacoes || []).filter(function (a) { return a.autorId === u.id; }).map(function (a) { return { acao: t.titulo, em: a.em, texto: a.texto }; }); })) });
      p.then(function (j) { V.baixar('VISION-titular-' + (u.nome || u.id).replace(/[^\w]+/g, '-') + '-' + V.iso() + '.json', JSON.stringify(j, null, 2), 'application/json'); V.registrar('Dados do titular exportados', u.nome); })
        .catch(function (e) { V.toast(e.message); });
    };
    c.querySelector('[data-anon]').onclick = function () {
      var u = V.usuario(sel.value); if (!u) return; if (u.id === V.eu.id) { V.toast('Não é possível anonimizar a si mesmo.'); return; }
      V.confirmar('Anonimizar "' + u.nome + '"? O nome, e-mail, cargo e setor serão apagados, o acesso será desativado e as conversas com a IA dessa pessoa serão excluídas. As ações e registros ficam, mas sem identificação. Não há como desfazer.', 'Anonimizar').then(function (ok) {
        if (!ok) return;
        if (srv) return fetch('/api/titular/' + encodeURIComponent(u.id) + '/anonimizar', { method: 'POST' }).then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.erro || 'falhou'); V.toast('Titular anonimizado.'); return V.SRV.carregarCompleto(); }).then(function () { V.rota(); }).catch(function (e) { V.toast(e.message); });
        var cod = Math.random().toString(16).slice(2, 8).toUpperCase();
        Object.keys(u).forEach(function (k) { if (['id', 'chefeId'].indexOf(k) < 0) delete u[k]; });
        Object.assign(u, { nome: 'Titular anonimizado ' + cod, email: '', cargo: '', setor: '', papel: 'colaborador', cor: '#8A8F96', ativo: false, anonimizadoEm: new Date().toISOString() });
        V.S.conversas = V.S.conversas.filter(function (x) { return x.userId !== u.id; });
        V.salvar(); V.registrar('Titular anonimizado', cod); V.toast('Titular anonimizado.'); V.rota();
      });
    };
    if (srv) {
      var csv = c.querySelector('[data-csv]');
      if (csv) csv.onclick = function (e) { e.preventDefault(); fetch('/api/auditoria.csv?limite=5000').then(function (r) { return r.blob(); }).then(function (b) { V.baixar('VISION-auditoria-' + V.iso() + '.csv', b); }); };
      V.SRV.auditoria({ limite: 300 }).then(function (j) {
        c.querySelector('[data-aud]').innerHTML = '<div class="table-wrap" style="max-height:420px;overflow:auto"><table class="tb"><thead><tr><th>Quando</th><th>Quem</th><th>IP</th><th>Ação</th><th>Alvo</th><th>Detalhe</th></tr></thead><tbody>' +
          j.linhas.map(function (l) { return '<tr style="cursor:default"><td class="num">' + V.dataHora(new Date(l.em).toISOString()) + '</td><td>' + esc(V.nome(l.uid) === '—' ? (l.uid || 'sistema') : V.nome(l.uid)) + '</td><td class="num">' + esc(l.ip || '') + '</td><td>' + esc(l.acao) + '</td><td>' + esc(l.alvo || '') + '</td><td class="t-sub">' + esc(l.detalhe || '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
      }).catch(function (e) { c.querySelector('[data-aud]').innerHTML = '<div class="notice bad">' + ic('alerta') + '<div>' + esc(e.message) + '</div></div>'; });
    }
  };
})();

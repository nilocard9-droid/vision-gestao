/* VISION — envio automático de cobranças por e-mail (EmailJS).
   O EmailJS (emailjs.com) conecta a conta de e-mail da instituição (Outlook/Microsoft 365, Gmail) e permite
   enviar direto do navegador, sem servidor próprio. A rotina roda enquanto o VISION estiver aberto:
   ao entrar e a cada 30 minutos, no horário configurado, uma vez por dia. */
(function () {
  'use strict';
  var V = window.V;
  var A = V.AUTO = {};

  A.padrao = function () {
    return { metodo: 'emailjs', smtpHost: '', smtpPorta: 587, smtpSeguranca: 'starttls', smtpUsuario: '', smtpSenha: '', smtpRemetente: '', smtpNome: '', ativo: false, servico: '', modelo: '', chavePublica: '', chavePrivada: '', horario: '08:00', intervaloDias: 2, copiaChefe: true, usarIA: false, avisarVencimento: true, avisarAcoes: true, avisarProjetos: true, anexarPdf: true, ultimaExecucao: '', historico: [] };
  };
  function cfg() {
    var c = V.S.config, p = A.padrao(); c.envio = c.envio || {};
    Object.keys(p).forEach(function (k) { if (c.envio[k] === undefined) c.envio[k] = p[k]; }); // completa sem trocar o objeto
    return c.envio;
  }
  A.cfg = cfg;
  /* SMTP = conta de e-mail da instituição, enviada pelo servidor do VISION (sem serviço intermediário e sem limite mensal) */
  A.usaSmtp = function () { return cfg().metodo === 'smtp' && !!(V.SRV && V.SRV.ativo); };
  A.configurado = function () { var c = cfg(); if (A.usaSmtp()) return !!(c.smtpHost && c.smtpUsuario && c.smtpSenha); return !!(c.servico && c.modelo && c.chavePublica); };
  function enviarSmtp(msg, pdf) {
    var para = [].concat(msg.para || []).filter(Boolean);
    if (!para.length) return Promise.reject(new Error('Destinatário sem e-mail cadastrado.'));
    return fetch('/api/email', { method: 'POST', headers: { 'content-type': 'application/json', 'x-vision-token': V.SRV.token || '' },
      body: JSON.stringify({ para: para, cc: [].concat(msg.cc || []).filter(Boolean), assunto: msg.assunto, corpo: msg.corpo, pdf: pdf && pdf.dataUrl ? { nome: pdf.nome, dataUrl: pdf.dataUrl } : null }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.erro || ('Falha no envio (' + r.status + ')')); return j; }); });
  }

  /* envia um e-mail pelo EmailJS. O modelo (template) do EmailJS deve usar as variáveis
     {{to_email}}, {{cc_email}}, {{subject}}, {{message}}, {{from_name}} e {{reply_to}}. */
  /* pdf (opcional) = { nome, dataUrl }: vai como anexo variável do EmailJS (parâmetro pdf_briefing, nome {{pdf_nome}}) */
  /* ===== central de e-mails automáticos: o que sai sozinho, para quem, liga/desliga e registro ===== */
  A.TIPOS = [
    { id: 'cobranca', nome: 'Cobrança de ações sem atualização ou atrasadas', quando: 'Rotina diária, conforme as regras de cobrança', para: 'Responsável pela ação (cópia ao líder, se marcado)', auto: true },
    { id: 'vencimento', nome: 'Aviso de data limite chegando', quando: 'Dias antes do vencimento (regras de cobrança)', para: 'Responsável pela ação', auto: true },
    { id: 'atrasoDiretoria', nome: 'Aviso de atraso à Diretoria', quando: 'Quando ações vencem sem justificativa', para: 'Diretores', auto: true },
    { id: 'justificativa', nome: 'Justificativa de atraso registrada', quando: 'Quando o responsável registra justificativa e nova data', para: 'Líder do projeto, quem criou a ação e chefe imediato', auto: true },
    { id: 'aprovacao', nome: 'Pedido de validação (selo da Direção)', quando: 'Coordenador cria projeto ou ação que precisa de selo', para: 'Diretores', auto: true },
    { id: 'decisao', nome: 'Resultado da validação', quando: 'Diretor valida ou recusa', para: 'Quem pediu', auto: true },
    { id: 'parecer', nome: 'Consideração da Direção (com PDF)', quando: 'Diretor registra consideração numa ação', para: 'Líder do projeto e responsável pela ação', auto: true },
    { id: 'briefing', nome: 'Briefing de projeto ou ação nova (com PDF)', quando: 'Projeto ou ação criada', para: 'Equipe do projeto / responsável', auto: true },
    { id: 'ia', nome: 'E-mails pedidos ao VISION IA', quando: 'Quando você pede “envie” no VISION IA', para: 'Quem você indicar', auto: true },
    { id: 'convite', nome: 'Convite de acesso (senha provisória)', quando: 'Só quando um gestor manda (Equipe › Membros)', para: 'A pessoa convidada', auto: false },
    { id: 'manual', nome: 'Envios manuais (botões E-mail, PDF)', quando: 'Quando alguém clica em enviar', para: 'Quem a pessoa escolher', auto: false }
  ];
  A.ligado = function (tipo) { var a = cfg().auto || {}; return !tipo || a[tipo] !== false; };
  function registrarEnvio(msg, ok, erro) {
    try {
      var c = V.S.config.envio; if (!c) return;
      c.registro = c.registro || [];
      c.registro.unshift({ em: new Date().toISOString(), tipo: msg.tipo || 'outro', para: [].concat(msg.para || []).filter(Boolean).length, destino: [].concat(msg.para || []).filter(Boolean).slice(0, 3).join(', '), assunto: String(msg.assunto || '').slice(0, 140), ok: !!ok, erro: erro ? String(erro).slice(0, 160) : '', por: V.eu ? V.eu.id : '' });
      if (c.registro.length > 300) c.registro.length = 300;
      V.salvar();
    } catch (e) { /* registro é auxiliar */ }
  }
  A.enviar = function (msg, pdf) {
    if (msg && msg.tipo && !A.ligado(msg.tipo)) return Promise.reject(new Error('Este tipo de e-mail automático está desligado (Configurações › E-mails e cobranças).'));
    return enviarDe(msg, pdf).then(function (r) { registrarEnvio(msg || {}, true); return r; }, function (e) { if (A.configurado() && !V.modoDemo) registrarEnvio(msg || {}, false, e && e.message); throw e; });
  };
  function enviarDe(msg, pdf) {
    var c = cfg();
    if (!A.configurado()) return Promise.reject(new Error('Envio automático não configurado (Configurações › E-mails e cobranças).'));
    if (V.modoDemo) return Promise.reject(new Error(V.PUBLICO ? 'Envio de e-mails desligado neste ambiente.' : 'Na demonstração os e-mails não são enviados.'));
    if (A.usaSmtp()) return enviarSmtp(msg, pdf);
    var para = [].concat(msg.para || []).filter(Boolean);
    if (!para.length) return Promise.reject(new Error('Destinatário sem e-mail cadastrado.'));
    var corpo = { service_id: c.servico, template_id: c.modelo, user_id: c.chavePublica,
      template_params: { to_email: para.join(','), cc_email: [].concat(msg.cc || []).filter(Boolean).join(','), subject: msg.assunto, message: msg.corpo,
        from_name: (V.eu ? V.eu.nome + ' · ' : '') + (V.S.org.nome || 'VISION'), reply_to: (V.eu && V.eu.email) || '' } };
    if (pdf && pdf.dataUrl) { corpo.template_params.pdf_briefing = pdf.dataUrl; corpo.template_params.pdf_nome = pdf.nome; }
    if (c.chavePrivada) corpo.accessToken = c.chavePrivada;
    return fetch('https://api.emailjs.com/api/v1.0/email/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) })
      .then(function (r) { return r.text().then(function (t) { if (!r.ok) throw new Error('EmailJS (' + r.status + '): ' + t.slice(0, 200)); return t; }); })
      .catch(function (e) { if (e instanceof TypeError) throw new Error('Sem conexão com o EmailJS (verifique a internet).'); throw e; });
  };

  function registrarCobranca(ts, msg, canal, autorId) {
    var em = new Date().toISOString();
    ts.forEach(function (t) {
      t.cobrancas = t.cobrancas || []; t.atualizacoes = t.atualizacoes || [];
      t.cobrancas.unshift({ id: V.uid(), em: em, autorId: autorId, canal: canal, assunto: msg.assunto });
      t.atualizacoes.unshift({ id: V.uid(), autorId: autorId, em: em, texto: 'Cobrança enviada a ' + V.nome(t.responsavelId) + ' (' + canal + '): ' + msg.assunto, cobranca: true });
      t.atualizadoEm = em;
    });
  }
  A.registrarCobranca = registrarCobranca;

  /* tarefas que devem ser cobradas agora: atrasadas, vencendo ou paradas, e sem cobrança no intervalo definido */
  A.pendentes = function () {
    var c = cfg(), lim = Date.now() - c.intervaloDias * 864e5;
    return V.S.tarefas.filter(function (t) {
      if (t.status === 'concluida' || t.status === 'cancelada' || !V.precisaCobranca(t)) return false;
      var u = V.usuario(t.responsavelId); if (!u || u.ativo === false || !u.email) return false;
      var ult = (t.cobrancas || [])[0]; return !ult || new Date(ult.em).getTime() < lim;
    });
  };

  function textoIA(u, ts, base) {
    if (!cfg().usarIA || !V.IA.pronta()) return Promise.resolve(base);
    return V.IA.json('Você redige e-mails corporativos de cobrança de prazo: cordiais, firmes, objetivos, em português do Brasil. Assine como a coordenação do projeto.',
      'E-mail de cobrança automática para ' + u.nome + ' (' + (u.cargo || '') + '), ' + V.S.org.nome + '. Assinatura: ' + (V.S.config.cobranca.assinatura || 'Equipe de gestão — VISION') + '\nRetorne {"assunto","corpo"}.\nAções: ' +
      JSON.stringify(ts.map(function (t) { return { titulo: t.titulo, prazo: t.prazo, situacao: V.situacao(t).nome, progresso: t.progresso, cobrancas_anteriores: (t.cobrancas || []).length }; })), { esforco: 'low' })
      .then(function (j) {
        /* sai sem revisão humana: só usa o texto da IA se a conferência não achar nada sem base */
        var corpo = String(j.corpo || ''); if (!corpo) return base;
        return V.IA.auditar({ sistema: 'Auditor de e-mails.', mensagens: [{ papel: 'user', partes: [{ tipo: 'texto', texto: 'Fontes do e-mail. Destinatário: ' + u.nome + ' (' + (u.cargo || '') + '), ' + V.S.org.nome + '. Assinatura: ' + (V.S.config.cobranca.assinatura || 'Equipe de gestão — VISION') + '. Modelo padrão: ' + base.corpo + '\nAções: ' + JSON.stringify(ts.map(function (t) { return { titulo: t.titulo, prazo: t.prazo, situacao: V.situacao(t).nome, progresso: t.progresso, cobrancas_anteriores: (t.cobrancas || []).length }; })) + '\nRedija o e-mail de cobrança.' }] }] }, (j.assunto || '') + '\n\n' + corpo)
          .then(function (l) { return l && !l.length ? { para: base.para, cc: base.cc, assunto: j.assunto || base.assunto, corpo: corpo } : base; });
      })
      .catch(function () { return base; });
  }

  /* executa a rotina: um e-mail consolidado por responsável */
  A.executar = function (manual) {
    var c = cfg();
    if (!A.configurado()) return Promise.reject(new Error('Configure o envio automático primeiro.'));
    var porResp = {}; A.pendentes().forEach(function (t) { (porResp[t.responsavelId] = porResp[t.responsavelId] || []).push(t); });
    var resps = Object.keys(porResp), enviados = 0, falhas = [];
    var fila = resps.reduce(function (p, rid) {
      return p.then(function () {
        var u = V.usuario(rid), ts = porResp[rid], base = V.emailModelo(rid, ts), chefe = V.usuario(u.chefeId);
        base.cc = c.copiaChefe && chefe && chefe.email ? [chefe.email] : [];
        base.corpo += '\n\n—\nMensagem automática do VISION. Atualize suas ações no app para encerrar as cobranças.';
        return textoIA(u, ts, base).then(function (msg) { return A.enviar(Object.assign({ tipo: 'cobranca' }, msg)).then(function () { registrarCobranca(ts, msg, 'automático', V.eu ? V.eu.id : ''); enviados++; }); })
          .catch(function (e) { falhas.push(u.nome + ': ' + e.message); });
      });
    }, Promise.resolve());
    return fila.then(function () {
      c.ultimaExecucao = V.iso();
      c.historico.unshift({ em: new Date().toISOString(), enviados: enviados, falhas: falhas, manual: !!manual });
      if (c.historico.length > 60) c.historico.length = 60;
      V.salvar(); V.registrar('Cobranças automáticas', enviados + ' enviada(s)' + (falhas.length ? ', ' + falhas.length + ' falha(s)' : ''));
      return { enviados: enviados, falhas: falhas, pessoas: resps.length };
    });
  };

  /* e-mail imediato quando a data limite passa: pede a justificativa (uma vez por data limite) */
  A.verificarVencidas = function () {
    var c = cfg(); if (!V.eu || V.modoDemo || !c.ativo || !A.configurado() || c.avisarVencimento === false) return Promise.resolve(0);
    var porResp = {};
    V.S.tarefas.forEach(function (t) {
      if (!V.vencida(t) || t.avisoVencimento === t.prazo) return;
      var u = V.usuario(V.liderDaAcao(t)); if (!u || u.ativo === false || !u.email) return; // líder do projeto da ação
      (porResp[u.id] = porResp[u.id] || []).push(t);
    });
    var ids = Object.keys(porResp), n = 0, avisadas = [];
    return ids.reduce(function (pr, uid) {
      return pr.then(function () {
        var u = V.usuario(uid), ts = porResp[uid];
        var cc = []; ts.forEach(function (t) { var r = V.usuario(t.responsavelId); if (r && r.email && r.id !== u.id && cc.indexOf(r.email) < 0) cc.push(r.email); }); // responsáveis em cópia
        var msg = { para: [u.email], cc: cc, assunto: '[VISION] Data limite vencida — justificativa obrigatória' + (ts.length === 1 ? ': ' + ts[0].titulo : ' (' + ts.length + ' ações)'),
          corpo: 'Olá, ' + u.nome.split(' ')[0] + '.\n\nA data limite ' + (ts.length === 1 ? 'desta ação venceu' : 'destas ações venceu') + ' sem conclusão:\n\n' +
            ts.map(function (t) { var p = V.projeto(t.projetoId); return '• ' + t.titulo + (p ? ' (projeto ' + p.nome + ')' : '') + ' — responsável: ' + V.nome(t.responsavelId) + '\n  Criada em ' + V.data(V.iso(t.criadoEm)) + ' · data limite ' + V.data(t.prazo) + ' · ' + (t.progresso || 0) + '% concluído'; }).join('\n') +
            '\n\nA ação passou a constar como ATRASADA no VISION e fica bloqueada. Como líder do projeto, abra o VISION, entre na ação e registre, obrigatoriamente:\n1. a justificativa do atraso (alinhe com o responsável, em cópia);\n2. a nova data limite (ou a conclusão, se já foi feita).\n\nA justificativa registrada será enviada automaticamente ao responsável e à coordenação.\n\n— VISION · ' + (V.S.org.nome || '') };
        return A.enviar(Object.assign({ tipo: 'vencimento' }, msg)).then(function () { registrarCobranca(ts, msg, 'vencimento', V.eu.id); ts.forEach(function (t) { t.avisoVencimento = t.prazo; }); avisadas = avisadas.concat(ts); n++; }).catch(function () { /* tenta de novo na próxima verificação */ });
      });
    }, Promise.resolve()).then(function () {
      /* e-mail separado aos gestores: aviso do atraso para cobrarem o líder */
      var gest = V.S.usuarios.filter(function (g) { return g.ativo !== false && (g.papel === 'gestor' || g.papel === 'admin') && g.email; }).map(function (g) { return g.email; });
      if (!avisadas.length || !gest.length) return;
      var lideres = {}; avisadas.forEach(function (t) { var l = V.liderDaAcao(t); (lideres[l] = lideres[l] || []).push(t); });
      return A.enviar({ tipo: 'atrasoDiretoria', para: gest, assunto: '[VISION] Aviso de atraso: ' + avisadas.length + ' ação(ões) com data limite vencida — cobrar os líderes',
        corpo: 'Gestão,\n\nAs ações abaixo venceram sem conclusão. Os líderes de projeto já receberam a cobrança para registrar a justificativa e a nova data limite no VISION. Acompanhe e cobre os líderes:\n\n' +
          Object.keys(lideres).map(function (l) {
            return 'LÍDER: ' + V.nome(l) + ((V.usuario(l) || {}).email ? ' (' + V.usuario(l).email + ')' : '') + '\n' + lideres[l].map(function (t) { var p = V.projeto(t.projetoId); return '  • ' + t.titulo + (p ? ' — projeto ' + p.nome : '') + '\n    responsável: ' + V.nome(t.responsavelId) + ' · criada em ' + V.data(V.iso(t.criadoEm)) + ' · data limite ' + V.data(t.prazo) + ' · ' + (t.progresso || 0) + '% concluído'; }).join('\n');
          }).join('\n\n') + '\n\nVocê receberá a justificativa assim que o líder registrar.\n\n— VISION · ' + (V.S.org.nome || '') })
        .then(function () { V.registrar('Aviso de atraso enviado aos gestores', avisadas.length + ' ação(ões)'); }).catch(function () { /* o aviso ao líder já foi */ });
    }).then(function () { if (n) { V.salvar(); V.registrar('Avisos de vencimento enviados', n + ' e-mail(s)'); V.toast('Data limite vencida: ' + n + ' e-mail(s) de cobrança enviado(s).'); } return n; });
  };
  /* depois da justificativa: avisa quem criou a ação, o chefe do projeto e o chefe imediato */
  A.avisarJustificativa = function (t, reg) {
    var c = cfg(); if (V.modoDemo || !c.ativo || !A.configurado()) return;
    var p = V.projeto(t.projetoId), resp = V.usuario(t.responsavelId) || {};
    var ids = [t.responsavelId, t.criadorId, p && p.chefeId, resp.chefeId].filter(function (x, i, a) { return x && x !== V.eu.id && a.indexOf(x) === i; });
    var mails = ids.map(function (x) { return (V.usuario(x) || {}).email; }).filter(Boolean); if (!mails.length) return;
    A.enviar({ tipo: 'justificativa', para: mails, assunto: '[VISION] Justificativa de atraso: ' + t.titulo,
      corpo: V.nome(V.eu.id) + ' registrou a justificativa do atraso da ação "' + t.titulo + '"' + (p ? ' (projeto ' + p.nome + ')' : '') + '.\n\n' +
        'Criada em: ' + V.data(V.iso(t.criadoEm)) + '\nData limite vencida: ' + V.data(reg.prazoAnterior) + '\n' + (reg.concluida ? 'Situação: concluída com atraso.' : 'Nova data limite: ' + V.data(reg.novoPrazo)) +
        '\n\nJustificativa:\n' + reg.justificativa + '\n\nHistórico completo no VISION (ação › Atualizações).\n\n— VISION' })
      .then(function () { V.registrar('Justificativa enviada por e-mail', t.titulo); }).catch(function () { /* fica registrada no sistema */ });
  };

  /* verificação periódica: roda uma vez por dia, a partir do horário definido */
  var rodando = false;
  A.verificar = function () {
    var c = cfg();
    if (!V.eu || rodando || V.modoDemo || !c.ativo || !A.configurado()) return;
    A.verificarVencidas(); // a qualquer hora: venceu, avisa
    var agora = new Date(), hm = (c.horario || '08:00').split(':');
    var alvo = new Date(); alvo.setHours(+hm[0] || 0, +hm[1] || 0, 0, 0);
    if (c.ultimaExecucao === V.iso() || agora < alvo) return;
    rodando = true;
    if (V.SRV && V.SRV.ativo) { V.SRV.trava('cobranca-' + V.iso()).then(function (ok) { if (!ok) { c.ultimaExecucao = V.iso(); rodando = false; return; } executarHoje(); }); return; }
    executarHoje();
    function executarHoje() {
    A.executar(false).then(function (r) { if (r.enviados || r.falhas.length) V.toast('Cobranças automáticas: ' + r.enviados + ' e-mail(s) enviado(s)' + (r.falhas.length ? ', ' + r.falhas.length + ' falha(s)' : '') + '.'); })
      .catch(function () { /* configuração incompleta */ }).finally(function () { rodando = false; });
    }
  };
  setInterval(A.verificar, 30 * 60 * 1000);
})();

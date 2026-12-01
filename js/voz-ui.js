/* VISION — telas do reconhecimento de voz: cadastro com consentimento (Meu perfil) e "Quem falou" na reunião. */
(function () {
  'use strict';
  var V = window.V, esc = V.esc, ic = V.ic;
  var UI = V.VOZ_UI = {};
  var TERMO = 'Autorizo o VISION a criar e guardar uma assinatura numérica da minha voz (dado biométrico, LGPD art. 11, I), ' +
    'gerada a partir de uma amostra gravada por mim, com a finalidade exclusiva de identificar minhas falas nas atas de reunião do VISION. ' +
    'O áudio da amostra não é guardado. A assinatura fica no servidor do hospital, não é enviada a terceiros nem a serviços de IA, ' +
    'e posso revogar este consentimento a qualquer momento, o que apaga a assinatura imediatamente.';
  var TEXTO_LEITURA = 'O VISION organiza os projetos e as ações da nossa instituição. Nas reuniões, registramos as decisões, ' +
    'os responsáveis e os prazos de cada ação. Hoje é um bom dia para revisar o andamento dos nossos projetos, ' +
    'conferir os indicadores de qualidade e combinar os próximos passos com toda a equipe.';

  /* ---------- Meu perfil: cadastro da voz ---------- */
  UI.perfil = function (c) {
    if (!V.VOZ.permitido()) return;
    var eu = V.eu, tem = !!(eu.voz && (eu.voz.vetor || eu.voz.ativo));
    c.insertAdjacentHTML('beforeend', '<div class="card" style="max-width:640px;margin-top:16px" data-voz-card><h2>' + ic('reuniao') + 'Minha voz nas atas</h2>' +
      (tem ? '<div class="notice">' + ic('check') + '<div><b>Voz cadastrada</b> em ' + V.dataHora(eu.voz.em) + '. Suas falas são identificadas pelo nome nas atas.</div></div>' +
        '<div class="row end" style="margin-top:12px"><button class="btn" data-regravar>' + ic('atualizar') + 'Gravar de novo</button><button class="btn danger" data-revogar>' + ic('lixo') + 'Revogar consentimento e apagar</button></div>'
        : '<p class="muted" style="margin-top:0">Opcional. Com a voz cadastrada, o VISION reconhece quem falou nas reuniões e escreve seu nome na ata.</p>' +
          '<div class="notice warn">' + ic('escudo') + '<div style="font-size:13px">' + esc(TERMO) + '</div></div>' +
          '<label class="row" style="gap:8px;margin-top:10px"><input type="checkbox" data-consinto> <b>Li e concordo</b> com o uso da minha voz descrito acima.</label>' +
          '<div class="row end" style="margin-top:12px"><button class="btn primary" data-gravar disabled>' + ic('reuniao') + 'Gravar amostra (20 s)</button></div>') +
      '<div data-voz-status class="muted" style="margin-top:8px;font-size:13px"></div></div>');
    var card = c.querySelector('[data-voz-card]'), st = card.querySelector('[data-voz-status]');
    var cons = card.querySelector('[data-consinto]'), grav = card.querySelector('[data-gravar]');
    if (cons) cons.onchange = function () { grav.disabled = !cons.checked; };
    if (grav) grav.onclick = function () { gravarAmostra(st); };
    var reg = card.querySelector('[data-regravar]'); if (reg) reg.onclick = function () { gravarAmostra(st); };
    var rev = card.querySelector('[data-revogar]');
    if (rev) rev.onclick = function () {
      V.confirmar('Revogar o consentimento e apagar a assinatura da sua voz? Suas falas voltarão a aparecer como "Falante" nas próximas atas.', 'Revogar e apagar').then(function (ok) {
        if (!ok) return; eu.voz = null; V.salvar(); V.registrar('Consentimento de voz revogado', eu.nome); V.toast('Assinatura de voz apagada.'); V.rota();
      });
    };
  };
  function gravarAmostra(st) {
    if (!navigator.mediaDevices || !window.MediaRecorder) { V.toast('Este navegador não grava áudio.'); return; }
    var j = V.janela({ titulo: 'Amostra da sua voz', semFoco: true,
      corpo: '<p style="margin:0">Leia o texto abaixo em voz alta, no seu tom normal, perto do microfone:</p><div class="card" style="box-shadow:none;background:var(--surface-2);font:500 17px/1.6 var(--serif)">' + esc(TEXTO_LEITURA) + '</div>' +
        '<div class="rec" style="padding:6px"><div class="rec-time num" data-t>00:20</div><small class="muted" data-m>Clique em Começar quando estiver pronto.</small></div>',
      rodape: '<button class="btn" data-c>Cancelar</button><button class="btn primary" data-go>' + ic('reuniao') + 'Começar</button>',
      aoAbrir: function (el, fechar) {
        el.querySelector('[data-c]').onclick = fechar;
        el.querySelector('[data-go]').onclick = function () {
          var b = this; b.disabled = true;
          navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (stream) {
            var rec = new MediaRecorder(stream), pedacos = [], resta = 20, tm = el.querySelector('[data-t]'), msg = el.querySelector('[data-m]');
            rec.ondataavailable = function (e) { if (e.data.size) pedacos.push(e.data); };
            rec.onstop = function () {
              stream.getTracks().forEach(function (t) { t.stop(); });
              var blob = new Blob(pedacos, { type: rec.mimeType || 'audio/webm' });
              msg.innerHTML = '<span class="typing"><i></i><i></i><i></i></span> Calculando a assinatura da voz…';
              V.VOZ.assinatura(blob, function (m) { msg.textContent = m; }).then(function (r) {
                V.eu.voz = { vetor: r.vetor, modelo: 'wavlm-base-plus-sv', em: new Date().toISOString(), consentimentoEm: new Date().toISOString(), termo: TERMO };
                V.salvar(); V.registrar('Voz cadastrada (consentimento específico)', V.eu.nome); fechar(); V.toast('Voz cadastrada.'); V.rota();
              }).catch(function (e) { msg.innerHTML = '<span style="color:var(--bad)">' + esc(e.message) + '</span>'; b.disabled = false; });
            };
            rec.start(); msg.textContent = 'Gravando… leia o texto.';
            var iv = setInterval(function () { resta--; tm.textContent = '00:' + ('0' + Math.max(0, resta)).slice(-2); if (resta <= 0) { clearInterval(iv); rec.stop(); } }, 1000);
          }).catch(function (e) { V.toast('Microfone indisponível: ' + e.message); b.disabled = false; });
        };
      } });
    return j;
  }

  /* ---------- Reunião: "Quem falou" ---------- */
  /* resultado = { linhas:[{falante, texto}], centroides }, ident = { n: {uid, nome, score, certeza} } */
  UI.painelFalantes = function (alvo, r, resultado, ident, aoAplicar) {
    var falantes = []; resultado.linhas.forEach(function (l) { if (falantes.indexOf(l.falante) < 0) falantes.push(l.falante); });
    var pessoas = V.usuariosVisiveis(), escolha = {};
    falantes.forEach(function (n) { escolha[n] = ident[n] ? ident[n].uid : ''; });
    var amostra = function (n) { var l = resultado.linhas.find(function (x) { return x.falante === n; }); return l ? l.texto.slice(0, 90) + (l.texto.length > 90 ? '…' : '') : ''; };
    alvo.innerHTML = '<div class="card" style="box-shadow:none;background:var(--surface-2);margin-bottom:10px"><h2 style="font-size:15px">' + ic('equipe') + 'Quem falou — confirme os nomes</h2>' +
      '<div class="grid" style="gap:8px">' + falantes.map(function (n) {
        var idn = ident[n];
        return '<div class="row" style="flex-wrap:nowrap;align-items:flex-start"><span class="badge b-info" style="flex:none">Falante ' + n + '</span>' +
          '<div style="flex:1;min-width:0"><select class="input" data-fal="' + n + '">' + V.opcoes(pessoas.map(function (u) { return { id: u.id, nome: u.nome }; }), escolha[n], '— manter como "Falante ' + n + '" —') + '<option value="__ext">Convidado externo…</option></select>' +
          '<small class="muted">' + (idn ? (idn.certeza === 'alta' ? '✔ voz reconhecida' : '≈ provável') + ' (' + Math.round(idn.score * 100) + '%) · ' : '') + '“' + esc(amostra(n)) + '”</small></div></div>';
      }).join('') + '</div>' +
      '<div class="row end" style="margin-top:10px"><button class="btn primary" data-aplicar>' + ic('check') + 'Confirmar nomes e gerar a ATA</button></div></div>';
    V.$$('[data-fal]', alvo).forEach(function (s) {
      s.onchange = function () {
        if (s.value === '__ext') { var nm = prompt('Nome do convidado externo:'); if (nm) { escolha[s.dataset.fal] = '__ext:' + nm.trim(); var o = document.createElement('option'); o.value = escolha[s.dataset.fal]; o.textContent = nm.trim(); s.insertBefore(o, s.lastChild); s.value = o.value; } else s.value = escolha[s.dataset.fal] || ''; }
        else escolha[s.dataset.fal] = s.value;
      };
    });
    alvo.querySelector('[data-aplicar]').onclick = function () {
      var nome = function (n) { var v = escolha[n]; if (!v) return 'Falante ' + n; if (v.indexOf('__ext:') === 0) return v.slice(6) + ' (convidado)'; return V.nome(v); };
      var texto = resultado.linhas.map(function (l) { return nome(l.falante) + ': ' + l.texto; }).join('\n');
      r.falantes = falantes.map(function (n) { return { falante: n, uid: escolha[n] && escolha[n].indexOf('__ext:') !== 0 ? escolha[n] : null, nome: nome(n), reconhecido: !!ident[n] }; });
      V.registrar('Falantes confirmados na reunião', r.titulo + ' — ' + falantes.length + ' falante(s)');
      alvo.innerHTML = '';
      aoAplicar(texto);
    };
  };
})();

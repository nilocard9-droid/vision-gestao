/* VISION — mantém PC e celular sempre na mesma versão.
   Confere a versão publicada (index.html) a cada 3 minutos e sempre que o app volta para a tela.
   Havendo versão nova, avisa e recarrega quando a pessoa não está digitando nem com janela aberta. */
(function () {
  'use strict';
  var V = window.V;
  var atual = (function () { var s = document.querySelector('script[src*="app.js"]'), m = s && /v=([0-9.]+)/.exec(s.src); return m ? m[1] : ''; })();
  var aguardando = false;
  function ocupado() { return !!document.querySelector('#modal-root .sheet-root, #modal-root .modal') || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || ''); }
  function aplicar() {
    if (ocupado()) { setTimeout(aplicar, 5000); return; }
    try { V.toast && V.toast('Nova versão do VISION: atualizando…'); } catch (e) { /* ok */ }
    setTimeout(function () { location.reload(); }, 1200);
  }
  function conferir() {
    if (!atual || aguardando || !navigator.onLine) return;
    fetch('index.html?_=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (h) {
      var m = /app\.js\?v=([0-9.]+)/.exec(h || ''); if (!m || m[1] === atual) return;
      aguardando = true; aplicar();
    }).catch(function () { /* sem rede: tenta depois */ });
  }
  V.conferirVersao = conferir;
  setInterval(conferir, 3 * 60e3);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { conferir(); if (V.SRV && V.SRV.sincronizarJa) V.SRV.sincronizarJa(); } });
  window.addEventListener('online', function () { conferir(); if (V.SRV && V.SRV.sincronizarJa) V.SRV.sincronizarJa(); });
  setTimeout(conferir, 20000);
})();

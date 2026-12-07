/* VISION — motor de voz no próprio computador (nada vai para fora do hospital).
   - Transcrição: Whisper (transformers.js)
   - Assinatura de voz: WavLM x-vector (vetor numérico; o áudio não é guardado)
   - Quem falou: divide o áudio por voz (janelas de 3 s), agrupa vozes parecidas e transcreve cada trecho
   Tudo roda num processo separado (Web Worker), para a tela não travar. */
(function () {
  'use strict';
  var V = window.V;
  var VOZ = V.VOZ = {};
  var TJS = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.2';
  var MODELO_VOZ = 'Xenova/wavlm-base-plus-sv';
  /* transcritor local: 'small' (mais fiel, ~250 MB na 1ª vez) ou 'base' (mais rápido, ~80 MB) */
  function modeloAsr() { var m = ((V.S.config || {}).transcricao || {}).modeloLocal; return m === 'base' ? 'Xenova/whisper-base' : 'Xenova/whisper-small'; }
  VOZ.LIMIAR_MESMA = 0.86;   // mesma pessoa (recomendado para este modelo)
  VOZ.LIMIAR_PROVAVEL = 0.80;

  /* ---------- código do processo separado ---------- */
  function workerMain() {
    var T = null, asr = null, proc = null, xv = null;
    function lib() { return T ? Promise.resolve(T) : import(TJS).then(function (m) { T = m; T.env.allowLocalModels = false; return T; }); }
    function prog(tipo) { return function (p) { if (p.status === 'progress' && p.file && /onnx/.test(p.file)) self.postMessage({ tipo: 'baixando', modelo: tipo, pc: Math.round(p.progress || 0) }); }; }
    async function getAsr() { await lib(); if (!asr) asr = await T.pipeline('automatic-speech-recognition', MODELO_ASR, { progress_callback: prog('transcritor') }); return asr; }
    async function getXv() {
      await lib();
      if (!xv) { proc = await T.AutoProcessor.from_pretrained(MODELO_VOZ, { progress_callback: prog('voz') }); xv = await T.WavLMForXVector.from_pretrained(MODELO_VOZ, { progress_callback: prog('voz') }); }
      return xv;
    }
    function normalizar(e) { var n = 0; for (var i = 0; i < e.length; i++) n += e[i] * e[i]; n = Math.sqrt(n) || 1; return e.map(function (v) { return v / n; }); }
    function cos(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
    async function embed(audio) { var m = await getXv(); var inp = await proc(audio); var out = await m(inp); return normalizar(Array.from(out.embeddings.data)); }
    function rms(w) { var s = 0, n = 0; for (var k = 0; k < w.length; k += 4) { s += w[k] * w[k]; n++; } return Math.sqrt(s / (n || 1)); }
    var norm = function (w) { return w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, ''); };
    function juntar(partes) { // remove palavras repetidas na emenda entre trechos
      var texto = '';
      partes.filter(Boolean).forEach(function (parte) {
        var a = texto.split(/[ \t]+/).filter(Boolean), b = parte.split(/[ \t]+/).filter(Boolean), corte = 0;
        for (var k = Math.min(12, a.length, b.length); k >= 1 && !corte; k--) {
          if (a.slice(-k).map(norm).join(' ') === b.slice(0, k).map(norm).join(' ')) corte = k;
          else if (k >= 2) for (var j = 1; j <= 3 && j < b.length && !corte; j++) if (a.slice(-k).map(norm).join(' ') === b.slice(j, j + k).map(norm).join(' ')) corte = j + k;
        }
        texto = (texto ? texto + ' ' : '') + b.slice(corte).join(' ');
      });
      return texto.trim();
    }
    async function transcrever(dados, aviso) { // trechos de 30 s com 2 s de sobreposição; pausa longa vira parágrafo novo
      var SR = 16000, a = await getAsr(), TAM = SR * 30, PASSO = SR * 28, texto = '', ultimoFim = -1;
      for (var i = 0; i < dados.length; i += PASSO) {
        var trecho = dados.subarray(i, Math.min(dados.length, i + TAM)); if (trecho.length < 8000) break;
        var out = await a(trecho, { language: 'portuguese', task: 'transcribe', return_timestamps: true });
        (out.chunks || [{ timestamp: [0, trecho.length / SR], text: out.text }]).forEach(function (ch) {
          var t0 = i + Math.round(((ch.timestamp && ch.timestamp[0]) || 0) * SR), t1 = i + Math.round(((ch.timestamp && ch.timestamp[1] != null ? ch.timestamp[1] : trecho.length / SR)) * SR);
          var tx = String(ch.text || '').trim(); if (!tx || t1 <= ultimoFim + SR * 0.3) return; // já transcrito na sobreposição
          if (!texto) texto = tx;
          else if (t0 - ultimoFim > SR * 1.2) texto += '\n\n' + tx; // pausa de mais de 1,2 s
          else texto = juntar([texto, tx]);
          ultimoFim = Math.max(ultimoFim, t1);
        });
        if (aviso) aviso(Math.min(dados.length, i + TAM), dados.length);
      }
      return texto.trim();
    }
    async function diarizar(dados) {
      var SR = 16000, WIN = 3 * SR, HOP = Math.round(1.5 * SR), jan = [];
      for (var i = 0; i + SR <= dados.length; i += HOP) { var w = dados.subarray(i, Math.min(dados.length, i + WIN)); jan.push({ ini: i, fim: Math.min(dados.length, i + WIN), rms: rms(w) }); }
      var ord = jan.map(function (j) { return j.rms; }).sort(function (a, b) { return a - b; });
      var med = ord[Math.floor(ord.length / 2)] || 0, piso = ord[Math.floor(ord.length * 0.1)] || 0;
      var silencio = Math.max(0.004, Math.min(piso * 2.5, med * 0.3)); // abaixo disso é silêncio/ruído de fundo
      /* 1) assinatura de cada janela com fala */
      var feitas = 0, falas = jan.filter(function (j) { return j.rms >= silencio; });
      for (var f = 0; f < falas.length; f++) {
        falas[f].e = await embed(dados.subarray(falas[f].ini, falas[f].fim)); feitas++;
        if (feitas % 3 === 0) self.postMessage({ tipo: 'etapa', texto: 'Separando as vozes… ' + Math.round(feitas * 100 / falas.length) + '%' });
      }
      /* 2) agrupa vozes parecidas: grupos iniciais, fusão dos parecidos e refinamento (k-médias) */
      var grupos = [];
      falas.forEach(function (j) {
        var melhor = -1, ms = -1; grupos.forEach(function (g, k) { var s = cos(j.e, g.c); if (s > ms) { ms = s; melhor = k; } });
        if (ms >= 0.66) { var g = grupos[melhor]; g.soma = g.soma.map(function (v, x) { return v + j.e[x]; }); g.c = normalizar(g.soma); }
        else grupos.push({ soma: j.e.slice(), c: j.e.slice() });
      });
      var juntou = true;
      while (juntou && grupos.length > 1) {
        juntou = false; var bx = -1, by = -1, bs = 0.72;
        for (var x = 0; x < grupos.length; x++) for (var y = x + 1; y < grupos.length; y++) { var sc = cos(grupos[x].c, grupos[y].c); if (sc > bs) { bs = sc; bx = x; by = y; } }
        if (bx >= 0) { grupos[bx].soma = grupos[bx].soma.map(function (v, k) { return v + grupos[by].soma[k]; }); grupos[bx].c = normalizar(grupos[bx].soma); grupos.splice(by, 1); juntou = true; }
      }
      for (var it = 0; it < 4; it++) { // refinamento: cada janela vai para o grupo mais parecido
        falas.forEach(function (j) { var melhor = 0, ms = -2; grupos.forEach(function (g, k) { var s = cos(j.e, g.c); if (s > ms) { ms = s; melhor = k; } }); j.g = melhor; });
        grupos = grupos.map(function (g, k) { var m = falas.filter(function (j) { return j.g === k; }); if (!m.length) return null; var soma = m[0].e.map(function (_, x) { return m.reduce(function (a, j) { return a + j.e[x]; }, 0); }); return { soma: soma, c: normalizar(soma), n: m.length }; });
        var vivos = grupos.filter(Boolean); if (vivos.length !== grupos.length) { grupos = vivos; continue; }
        // descarta grupos com uma única janela (ruído/tosse)
        if (grupos.length > 1 && grupos.some(function (g) { return g.n < 2; }) && falas.length >= 6) { grupos = grupos.filter(function (g) { return g.n >= 2; }); }
      }
      falas.forEach(function (j) { var melhor = 0, ms = -2; grupos.forEach(function (g, k) { var s = cos(j.e, g.c); if (s > ms) { ms = s; melhor = k; } }); j.g = melhor; });
      /* suaviza trocas isoladas */
      for (var s2 = 1; s2 + 1 < falas.length; s2++) if (falas[s2 - 1].g === falas[s2 + 1].g && falas[s2].g !== falas[s2 - 1].g) falas[s2].g = falas[s2 - 1].g;
      /* numera os falantes pela ordem em que aparecem */
      var num = {}, prox = 1; falas.forEach(function (j) { if (!num[j.g]) num[j.g] = prox++; });
      var falanteEm = function (t0, t1) { // falante com mais janelas no intervalo [t0, t1] (amostras)
        var c = {}; falas.forEach(function (j) { var meio = (j.ini + j.fim) / 2; if (meio >= t0 - SR * 0.75 && meio <= t1 + SR * 0.75) c[j.g] = (c[j.g] || 0) + 1; });
        var best = null, bn = 0; Object.keys(c).forEach(function (g) { if (c[g] > bn) { bn = c[g]; best = +g; } });
        if (best === null) { var perto = null, dist = Infinity; falas.forEach(function (j) { var d = Math.abs((j.ini + j.fim) / 2 - (t0 + t1) / 2); if (d < dist) { dist = d; perto = j.g; } }); best = perto; }
        return num[best] || 1;
      };
      /* 3) transcreve o áudio inteiro com marcação de tempo e atribui cada frase a quem falou naquele momento */
      var a = await getAsr(), TAM = SR * 30, PASSO = SR * 28, frases = [], ultimoFim = -1;
      for (var i0 = 0; i0 < dados.length; i0 += PASSO) {
        var trecho = dados.subarray(i0, Math.min(dados.length, i0 + TAM)); if (trecho.length < SR * 0.5) break;
        self.postMessage({ tipo: 'etapa', texto: 'Transcrevendo as falas… ' + Math.round(i0 * 100 / dados.length) + '%' });
        var out = await a(trecho, { language: 'portuguese', task: 'transcribe', return_timestamps: true });
        (out.chunks || [{ timestamp: [0, trecho.length / SR], text: out.text }]).forEach(function (ch) {
          var t0 = i0 + Math.round(((ch.timestamp && ch.timestamp[0]) || 0) * SR), t1 = i0 + Math.round(((ch.timestamp && ch.timestamp[1] != null ? ch.timestamp[1] : trecho.length / SR)) * SR);
          var tx = String(ch.text || '').trim(); if (!tx || t1 <= ultimoFim + SR * 0.3) return; // inteiro dentro do que já foi transcrito
          frases.push({ falante: falanteEm(Math.max(t0, ultimoFim), t1), texto: tx }); ultimoFim = Math.max(ultimoFim, t1);
        });
      }
      var linhas = [];
      frases.forEach(function (f) { var u = linhas[linhas.length - 1]; if (u && u.falante === f.falante) u.texto = juntar([u.texto, f.texto]); else linhas.push({ falante: f.falante, texto: f.texto }); });
      var centroides = {}; Object.keys(num).forEach(function (g) { centroides[num[g]] = grupos[g].c; });
      return { linhas: linhas, centroides: centroides };
    }
    self.onmessage = async function (e) {
      var d = e.data;
      try {
        if (d.op === 'transcrever') self.postMessage({ tipo: 'ok', texto: await transcrever(d.dados, function (feito, total) { self.postMessage({ tipo: 'parte', feito: feito, total: total }); }) });
        else if (d.op === 'assinatura') {
          var dados = d.dados, SR = 16000, vets = [];
          for (var i = 0; i + 3 * SR <= dados.length; i += 2 * SR) { var w = dados.subarray(i, i + 3 * SR); if (rms(w) > 0.01) vets.push(await embed(w)); }
          if (vets.length < 3) throw new Error('Pouca fala detectada na amostra. Grave de novo, falando perto do microfone.');
          var soma = vets[0].map(function (_, k) { return vets.reduce(function (s, v) { return s + v[k]; }, 0); });
          self.postMessage({ tipo: 'ok', vetor: normalizar(soma).map(function (v) { return Math.round(v * 1e5) / 1e5; }), janelas: vets.length });
        }
        else if (d.op === 'diarizar') self.postMessage(Object.assign({ tipo: 'ok' }, await diarizar(d.dados)));
      } catch (err) { asr = null; xv = null; self.postMessage({ tipo: 'erro', msg: String((err && err.message) || err) }); }
    };
  }
  var worker = null, workerModelo = '', ocupado = Promise.resolve();
  function obterWorker() {
    if (worker && workerModelo !== modeloAsr()) { worker.terminate(); worker = null; } // trocou o modelo nas Configurações
    if (!worker) {
      workerModelo = modeloAsr();
      var codigo = 'var TJS = ' + JSON.stringify(TJS) + ', MODELO_VOZ = ' + JSON.stringify(MODELO_VOZ) + ', MODELO_ASR = ' + JSON.stringify(workerModelo) + ';\n(' + workerMain.toString() + ')();';
      worker = new Worker(URL.createObjectURL(new Blob([codigo], { type: 'text/javascript' })));
    }
    return worker;
  }
  function lerAudio(blob) {
    return blob.arrayBuffer().then(function (buf) {
      var Ctx = window.AudioContext || window.webkitAudioContext, ctx = new Ctx({ sampleRate: 16000 });
      return ctx.decodeAudioData(buf).then(function (a) { var d = a.getChannelData(0).slice(0); ctx.close(); return d; });
    });
  }
  /* executa uma operação no processo separado (uma por vez) */
  function executar(op, dados, avisar) {
    var tarefa = ocupado.then(function () {
      return new Promise(function (ok, erro) {
        var w; try { w = obterWorker(); } catch (e) { erro(new Error('Este navegador não permite o processamento de voz. Use o Edge ou o Chrome atualizados.')); return; }
        var inicio = Date.now(), relogio = null, base = '';
        var tick = function () { var s = Math.round((Date.now() - inicio) / 1000); avisar(base + ' ' + Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2) + ' (pode continuar usando o VISION)'); };
        var fim = function () { clearInterval(relogio); w.onmessage = null; w.onerror = null; };
        relogio = setInterval(function () { if (base) tick(); }, 1000);
        w.onmessage = function (e) {
          var m = e.data;
          if (m.tipo === 'baixando') { base = ''; avisar('Preparando ' + (m.modelo === 'voz' ? 'o reconhecimento de voz' : 'o transcritor') + ' (só na 1ª vez): ' + m.pc + '%'); }
          else if (m.tipo === 'parte') { base = 'Transcrevendo ' + Math.round(m.feito * 100 / m.total) + '% de ' + Math.max(1, Math.round(m.total / 16000 / 60)) + ' min de áudio…'; tick(); }
          else if (m.tipo === 'etapa') { base = m.texto; tick(); }
          else if (m.tipo === 'ok') { fim(); ok(m); }
          else if (m.tipo === 'erro') { fim(); erro(new Error(/fetch|network|import/i.test(m.msg) ? 'Não foi possível baixar os modelos de voz (verifique a internet ou a liberação de cdn.jsdelivr.net e huggingface.co).' : m.msg)); }
        };
        w.onerror = function (e) { fim(); worker = null; erro(new Error('Falha no processamento de voz: ' + (e.message || 'erro desconhecido'))); };
        base = op === 'diarizar' ? 'Separando as vozes…' : op === 'assinatura' ? 'Calculando a assinatura da voz…' : 'Transcrevendo…';
        w.postMessage({ op: op, dados: dados }, [dados.buffer]);
      });
    });
    ocupado = tarefa.catch(function () { /* libera a fila */ });
    return tarefa;
  }

  VOZ.lerAudio = lerAudio;
  VOZ.transcrever = function (blob, aoProgresso) {
    var avisar = aoProgresso || function () {};
    avisar('Lendo o áudio…');
    return lerAudio(blob).then(function (d) { return executar('transcrever', d, avisar); }).then(function (m) {
      var t = String(m.texto || '').trim(); if (!t) throw new Error('Não foi possível reconhecer fala nesta gravação (áudio vazio ou muito baixo).'); return t;
    });
  };
  VOZ.assinatura = function (blob, aoProgresso) { return lerAudio(blob).then(function (d) { return executar('assinatura', d, aoProgresso || function () {}); }); };
  /* transcreve separando quem falou; devolve { linhas:[{falante, texto}], centroides:{n: vetor} } */
  VOZ.diarizar = function (blob, aoProgresso) { var av = aoProgresso || function () {}; av('Lendo o áudio…'); return lerAudio(blob).then(function (d) { return executar('diarizar', d, av); }); };

  /* compara as vozes encontradas com as assinaturas cadastradas (no servidor, as assinaturas não saem de lá) */
  function cos(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
  VOZ.identificar = function (centroides) {
    var nums = Object.keys(centroides), vetores = nums.map(function (n) { return centroides[n]; });
    var p = V.SRV && V.SRV.ativo
      ? fetch('/api/voz/identificar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ vetores: vetores }) }).then(function (r) { return r.json(); }).then(function (j) { if (j.erro) throw new Error(j.erro); return j.resultados; })
      : Promise.resolve(vetores.map(function (v) {
          var melhor = null; V.S.usuarios.forEach(function (u) { if (u.ativo !== false && u.voz && u.voz.vetor) { var s = cos(v, u.voz.vetor); if (!melhor || s > melhor.score) melhor = { uid: u.id, nome: u.nome, score: s }; } });
          return melhor;
        }));
    return p.then(function (res) {
      var out = {}, usados = {};
      nums.forEach(function (n, i) { var r = res[i]; if (r && r.score >= VOZ.LIMIAR_PROVAVEL && !usados[r.uid]) { out[n] = { uid: r.uid, nome: r.nome, score: r.score, certeza: r.score >= VOZ.LIMIAR_MESMA ? 'alta' : 'provável' }; usados[r.uid] = 1; } });
      return out;
    });
  };
  VOZ.permitido = function () { return !(V.LGPD && V.LGPD.cfg().vozPermitida === false); };
  VOZ.temCadastros = function () { return V.S.usuarios.some(function (u) { return u.ativo !== false && u.voz && (u.voz.vetor || u.voz.ativo); }); };
})();

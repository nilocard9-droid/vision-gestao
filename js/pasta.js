/* VISION — pasta do computador conectada à IA (somente leitura).
   Usa a File System Access API do Edge/Chrome: o usuário escolhe uma pasta e autoriza a leitura.
   A IA vê a lista de arquivos e pede para ler ou buscar; o VISION lê e devolve o conteúdo. Nada é alterado no disco. */
(function () {
  'use strict';
  var V = window.V;
  var P = V.PASTA = { raiz: null, nome: '', arquivos: [], pronta: false };
  var IGNORAR = /^(node_modules|\.git|\.svn|\$recycle\.bin|system volume information|appdata|__pycache__|\.venv|venv)$/i;
  var LIMITE = 4000;

  P.suportado = function () { return typeof window.showDirectoryPicker === 'function'; };

  function indexar(dir, prefixo, lista) {
    var it = dir.values();
    function passo() {
      if (lista.length >= LIMITE) return Promise.resolve(lista);
      return it.next().then(function (r) {
        if (r.done) return lista;
        var h = r.value, cam = prefixo ? prefixo + '/' + h.name : h.name;
        if (h.kind === 'directory') { if (IGNORAR.test(h.name) || h.name.charAt(0) === '.') return passo(); return indexar(h, cam, lista).then(passo); }
        return h.getFile().then(function (f) { lista.push({ caminho: cam, tam: f.size, data: f.lastModified, h: h }); }, function () { /* sem acesso */ }).then(passo);
      });
    }
    return passo();
  }
  function usar(handle) {
    P.raiz = handle; P.nome = handle.name; P.pronta = false;
    return indexar(handle, '', []).then(function (l) { P.arquivos = l; P.pronta = true; return P; });
  }
  P.conectar = function () {
    if (!P.suportado()) return Promise.reject(new Error('Este navegador não permite acessar pastas. Use o Microsoft Edge ou o Google Chrome.'));
    return window.showDirectoryPicker({ id: 'vision-pasta', mode: 'read' }).then(function (h) {
      V.arq.salvar('pasta-ia-' + (V.eu ? V.eu.id : ''), h).catch(function () { /* não guardou: pedirá de novo */ });
      return usar(h);
    });
  };
  /* reabre a última pasta (o navegador pede confirmação de leitura de novo) */
  P.reconectar = function () {
    return V.arq.ler('pasta-ia-' + (V.eu ? V.eu.id : '')).then(function (h) {
      if (!h || !h.requestPermission) throw new Error('Nenhuma pasta conectada antes.');
      return h.requestPermission({ mode: 'read' }).then(function (st) { if (st !== 'granted') throw new Error('Leitura da pasta não autorizada.'); return usar(h); });
    });
  };
  P.desconectar = function () { P.raiz = null; P.nome = ''; P.arquivos = []; P.pronta = false; return V.arq.apagar('pasta-ia-' + (V.eu ? V.eu.id : '')); };

  /* lista resumida para o contexto da IA */
  P.listaTexto = function (max) {
    max = max || 600;
    var l = P.arquivos.slice().sort(function (a, b) { return b.data - a.data; });
    var linhas = l.slice(0, max).map(function (a) { return a.caminho + ' | ' + V.tamanho(a.tam) + ' | ' + new Date(a.data).toISOString().slice(0, 10); });
    return 'PASTA CONECTADA: "' + P.nome + '" (' + P.arquivos.length + ' arquivos' + (P.arquivos.length >= LIMITE ? ', lista limitada' : '') + '; mais recentes primeiro' + (l.length > max ? ', mostrando ' + max : '') + '):\n' + linhas.join('\n');
  };
  function achar(c) {
    c = String(c || '').replace(/\\/g, '/').replace(/^\.?\//, '');
    return P.arquivos.find(function (a) { return a.caminho === c; }) || P.arquivos.find(function (a) { return a.caminho.toLowerCase() === c.toLowerCase(); }) ||
      P.arquivos.find(function (a) { return a.caminho.toLowerCase().slice(-c.length) === c.toLowerCase(); });
  }
  /* lê arquivos para a IA: devolve partes (texto, PDF, imagem) prontas para a conversa */
  P.ler = function (caminhos) {
    return Promise.all(caminhos.slice(0, 6).map(function (c) {
      var a = achar(c); if (!a) return Promise.resolve({ tipo: 'texto', texto: '[' + c + ']: arquivo não encontrado na pasta.' });
      if (!/\.(pdf|png|jpe?g|webp|gif|xlsx?|ods|docx|txt|md|csv|json|html?|xml|log|js|ts|py|css|sql|ya?ml|ini|rtf)$/i.test(a.caminho))
        return Promise.resolve({ tipo: 'texto', texto: '[' + a.caminho + ']: formato não suportado para leitura (aceitos: PDF, imagens, Excel, Word .docx e texto).' });
      if (a.tam > 15 * 1048576) return Promise.resolve({ tipo: 'texto', texto: '[' + a.caminho + ']: arquivo grande demais (' + V.tamanho(a.tam) + ').' });
      return a.h.getFile().then(function (f) { return V.X.lerParaIA(f); }).then(function (parte) {
        if (parte.tipo === 'texto') parte.texto = '[ARQUIVO ' + a.caminho + ']\n' + parte.texto; else parte.nome = a.caminho;
        return parte;
      }).catch(function (e) { return { tipo: 'texto', texto: '[' + a.caminho + ']: não foi possível ler (' + e.message + ').' }; });
    }));
  };
  /* busca por nome e, nos arquivos de texto pequenos, pelo conteúdo */
  P.buscar = function (termo) {
    var t = String(termo || '').toLowerCase(); if (!t) return Promise.resolve('Termo vazio.');
    var porNome = P.arquivos.filter(function (a) { return a.caminho.toLowerCase().indexOf(t) >= 0; }).slice(0, 40).map(function (a) { return a.caminho; });
    var textos = P.arquivos.filter(function (a) { return /\.(txt|md|csv|json|html?|xml|js|py|ts|css|log)$/i.test(a.caminho) && a.tam < 400000; }).slice(0, 400);
    var achados = [];
    return textos.reduce(function (pr, a) {
      return pr.then(function () {
        if (achados.length >= 30) return;
        return a.h.getFile().then(function (f) { return f.text(); }).then(function (s) {
          var i = s.toLowerCase().indexOf(t); if (i >= 0) achados.push(a.caminho + ': …' + s.slice(Math.max(0, i - 80), i + 120).replace(/\s+/g, ' ') + '…');
        }, function () { /* ignora */ });
      });
    }, Promise.resolve()).then(function () {
      return 'Busca por "' + termo + '":\nArquivos com o termo no nome (' + porNome.length + '):\n' + (porNome.join('\n') || '—') + '\n\nTrechos encontrados no conteúdo de arquivos de texto (' + achados.length + '):\n' + (achados.join('\n') || '—') + '\n(PDF, Word e Excel não entram na busca de conteúdo; peça para ler o arquivo.)';
    });
  };
})();

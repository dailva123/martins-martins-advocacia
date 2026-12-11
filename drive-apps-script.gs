/**
 * Martins & Martins Advocacia - envio de documentos da Área do cliente para o Google Drive.
 * Desenvolvido pela DayIA.
 *
 * Este código fica na conta Google do escritório. O site manda o arquivo para cá,
 * e ele é salvo na pasta "Área do cliente - Documentos", com uma pasta para cada cliente.
 * Só aceita envios de clientes com login válido na Área do cliente.
 */

var FIREBASE_API_KEY = 'AIzaSyAkIKRhji4ApgXIcbykZG6FCpF89Kj-Da8';
var PASTA_PRINCIPAL = 'Área do cliente - Documentos';
var TAMANHO_MAXIMO = 25 * 1024 * 1024; // 25 MB

function doGet() {
  return resposta({ ok: true, msg: 'Envio de documentos ativo.' });
}

function doPost(e) {
  try {
    var dados = JSON.parse(e.postData.contents);

    // 1. Confere se quem está enviando fez login na Área do cliente
    var usuario = conferirLogin(dados.token);
    if (!usuario) return resposta({ ok: false, erro: 'Login inválido. Entre de novo na Área do cliente.' });

    // 2. Confere o arquivo
    var bytes = Utilities.base64Decode(dados.arquivo);
    if (bytes.length > TAMANHO_MAXIMO) return resposta({ ok: false, erro: 'Arquivo muito grande (máximo 25 MB).' });

    // 3. Salva na pasta do cliente
    var nomeCliente = (dados.nomeCliente || usuario.email || 'Cliente').toString().slice(0, 80);
    var pastaCliente = pastaDoCliente(nomeCliente + ' (' + usuario.email + ')');
    var data = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd HH-mm');
    var nomeArquivo = data + ' ' + (dados.nomeArquivo || 'documento').toString().slice(0, 120);
    var blob = Utilities.newBlob(bytes, dados.tipo || 'application/octet-stream', nomeArquivo);
    var arquivo = pastaCliente.createFile(blob);
    if (dados.descricao) arquivo.setDescription(dados.descricao.toString().slice(0, 500));

    return resposta({ ok: true, nome: nomeArquivo });
  } catch (err) {
    return resposta({ ok: false, erro: 'Não foi possível enviar agora. Tente de novo.' });
  }
}

function conferirLogin(token) {
  if (!token) return null;
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FIREBASE_API_KEY, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ idToken: token }),
    muteHttpExceptions: true
  });
  if (r.getResponseCode() !== 200) return null;
  var u = JSON.parse(r.getContentText()).users;
  return (u && u.length) ? { uid: u[0].localId, email: u[0].email } : null;
}

function pastaPrincipal() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('PASTA_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var it = DriveApp.getFoldersByName(PASTA_PRINCIPAL);
  var pasta = it.hasNext() ? it.next() : DriveApp.createFolder(PASTA_PRINCIPAL);
  props.setProperty('PASTA_ID', pasta.getId());
  return pasta;
}

function pastaDoCliente(nome) {
  var raiz = pastaPrincipal();
  var it = raiz.getFoldersByName(nome);
  return it.hasNext() ? it.next() : raiz.createFolder(nome);
}

function resposta(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Rode esta função uma vez para criar a pasta e liberar a permissão. */
function configurar() {
  pastaPrincipal();
  UrlFetchApp.fetch('https://www.google.com', { muteHttpExceptions: true });
}

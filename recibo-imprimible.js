// Recibo imprimible con código QR — Grupo DRAKON SHOP BARBER S.A.S.
// OT-DT-PARTNERS-06, Frente C (2026-12-04).
// Funciones puras compartidas por el portal (partners.html, script
// clásico) y por las pruebas Node (module.exports). Sin secretos, sin
// red, sin datos personales reales: todo dato llega por parámetro.
//
// El QR se genera LOCAL con la biblioteca vendorizada
// vendor/qrcode-generator-1.4.4.js (MIT, Kazuhiko Arase). El token lo
// prepara EF-02 (preparar-qr-recibo) y llega en su qr_payload; aquí
// solo se extrae el token y se construye la URL de la página pública
// de verificación del Frente B (verificar-recibo.html, parámetro ?token=, canónico).
//
// UNIFICACIÓN DEL PARÁMETRO (OT-DT-PARTNERS-07, Frente C; resuelve
// COORD-01): el parámetro canónico es ?token= en
// verificar-recibo.html. EF-02 emite qr_payload como
// URL_VERIFICACION_RECIBO + "?token=" + token (por defecto
// https://drakon.com.mx/verificar-recibo, sin .html); la página
// pública verificar-recibo.html acepta ?token= (canónico) y ?t=
// (respaldo); el modelo local verificar-recibo.mjs (enlaceVerificacion)
// emite ?token=. Este módulo acepta ambas formas al extraer el token
// y emite siempre la forma canónica (?token=).
//
// Valores institucionales acreditados (PARTNERS-03):
// - Emisor: Grupo DRAKON SHOP BARBER S.A.S.
// - Registro SEP-CONOCER: CE0059-OC181-25 (el registro erróneo, con
//   un cero de más, no aparece en este archivo ni en el recibo).
// - Importes en centavos: inscripción 40000 ($400); mensualidad
//   140000 ($1,400). Totales por duración: 6 meses 880000, 7 meses
//   1020000, 8 meses 1160000. Comisiones: inscripción 20000 ($200),
//   mensualidad 10000 ($100); totales 80000 / 90000 / 100000.
// - Leyenda obligatoria: "Recibo administrativo. No sustituye al CFDI."
// - SIN logotipo del organismo certificador (D-02 pendiente;
//   mitigación vigente).
(function (raiz) {
  'use strict';

  // En Node el generador QR se carga del archivo vendorizado; en el
  // navegador llega como global window.qrcode por el <script> del portal.
  var qrcodeLocal = null;
  if (typeof module !== 'undefined' && module.exports && typeof require === 'function') {
    try { qrcodeLocal = require('./vendor/qrcode-generator-1.4.4.js'); } catch (e) { qrcodeLocal = null; }
  }

  var EMISOR = 'Grupo DRAKON SHOP BARBER S.A.S.';
  var REGISTRO = 'CE0059-OC181-25';
  var LEYENDA_CFDI = 'Recibo administrativo. No sustituye al CFDI.';
  var URL_VERIFICACION_BASE = 'https://direccion-drakon.github.io/drakon-partners-pruebas/verificar-recibo.html';
  var TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

  function escapar(texto) {
    return String(texto === null || texto === undefined ? '' : texto)
      .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }

  // Extrae el token de la carga útil de EF-02. Acepta ?token= (forma
  // que emite EF-02) y ?t= (respaldo histórico). Devuelve '' si no
  // hay token válido.
  function extraerToken(qrPayload) {
    if (typeof qrPayload !== 'string' || !qrPayload) return '';
    var token = '';
    try {
      var url = new URL(qrPayload);
      token = url.searchParams.get('token') || url.searchParams.get('t') || '';
    } catch (e) {
      token = '';
    }
    return TOKEN_RE.test(token) ? token : '';
  }

  // Construye la URL pública de verificación del Frente B con el token
  // de EF-02. Lanza Error si la carga útil no trae un token válido.
  function construirUrlVerificacion(qrPayload, base) {
    var token = extraerToken(qrPayload);
    if (!token) throw new Error('Carga útil de EF-02 sin token de verificación válido');
    var b = typeof base === 'string' && base ? base : URL_VERIFICACION_BASE;
    return b + '?token=' + encodeURIComponent(token);
  }

  function obtenerGeneradorQR() {
    if (typeof qrcodeLocal === 'function') return qrcodeLocal;
    if (typeof qrcode === 'function') return qrcode;
    if (raiz && typeof raiz.qrcode === 'function') return raiz.qrcode;
    throw new Error('Generador QR local no cargado (vendor/qrcode-generator-1.4.4.js)');
  }

  // Genera la matriz QR (nivel de corrección M, versión automática)
  // para el texto dado. Devuelve { tamano, esOscuro(fila, columna) }.
  function crearMatrizQR(texto) {
    if (typeof texto !== 'string' || !texto) throw new Error('Texto QR vacío');
    var generador = obtenerGeneradorQR();
    var qr = generador(0, 'M');
    qr.addData(texto);
    qr.make();
    var n = qr.getModuleCount();
    return {
      tamano: n,
      esOscuro: function (fila, columna) { return qr.isDark(fila, columna); }
    };
  }

  // Dibuja la matriz QR en un <canvas> con zona silenciosa de 4 módulos.
  // escala = píxeles por módulo. Devuelve el canvas.
  function dibujarQR(canvas, texto, escala) {
    if (!canvas || typeof canvas.getContext !== 'function') throw new Error('Canvas no válido');
    var s = Number.isInteger(escala) && escala > 0 ? escala : 6;
    var matriz = crearMatrizQR(texto);
    var lado = (matriz.tamano + 8) * s;
    canvas.width = lado;
    canvas.height = lado;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, lado, lado);
    ctx.fillStyle = '#000000';
    for (var fila = 0; fila < matriz.tamano; fila++) {
      for (var col = 0; col < matriz.tamano; col++) {
        if (matriz.esOscuro(fila, col)) {
          ctx.fillRect((col + 4) * s, (fila + 4) * s, s, s);
        }
      }
    }
    return canvas;
  }

  // Centavos (entero) a pesos con 2 decimales: 140000 -> "1400.00".
  function formatearImporte(centavos) {
    if (!Number.isSafeInteger(centavos) || centavos < 0) throw new Error('Importe inválido');
    return (centavos / 100).toFixed(2);
  }

  // Fragmento HTML del recibo imprimible. datos: { folio, concepto,
  // mensualidad, importe (centavos), fecha, estado, urlVerificacion }.
  // El <canvas id="canvasQrRecibo"> lo dibuja el portal con dibujarQR
  // después de insertar este fragmento. Sin logotipo del organismo
  // certificador.
  function htmlRecibo(datos) {
    if (!datos || typeof datos.folio !== 'string' || !datos.folio) throw new Error('Folio obligatorio');
    if (!Number.isSafeInteger(datos.importe) || datos.importe <= 0) throw new Error('Importe inválido');
    if (typeof datos.urlVerificacion !== 'string' || !datos.urlVerificacion) throw new Error('URL de verificación obligatoria');
    var concepto = datos.concepto === 'inscripcion' ? 'Inscripción' : datos.concepto === 'mensualidad' ? 'Mensualidad' : String(datos.concepto || '');
    var detalleMensualidad = (datos.concepto === 'mensualidad' && Number.isInteger(datos.mensualidad) && datos.mensualidad > 0)
      ? ' - mensualidad ' + datos.mensualidad : '';
    return '<div class="recibo">'
      + '<h1>' + escapar(EMISOR) + '</h1>'
      + '<p class="folio">Recibo ' + escapar(datos.folio) + '</p>'
      + '<p>Concepto: ' + escapar(concepto) + escapar(detalleMensualidad) + '</p>'
      + '<p>Importe: $' + formatearImporte(datos.importe) + ' MXN (' + datos.importe + ' centavos)</p>'
      + '<p>Fecha: ' + escapar(datos.fecha || '') + '</p>'
      + '<p>Estado: ' + escapar(datos.estado || '') + '</p>'
      + '<p>Registro SEP-CONOCER ' + escapar(REGISTRO) + '</p>'
      + '<div class="recibo-qr"><canvas id="canvasQrRecibo" role="img" aria-label="Código QR de verificación del recibo"></canvas>'
      + '<p>Verificar este recibo: <span class="url-verificacion">' + escapar(datos.urlVerificacion) + '</span></p></div>'
      + '<p class="leyenda">' + escapar(LEYENDA_CFDI) + '</p>'
      + '</div>';
  }

  var api = {
    EMISOR: EMISOR,
    REGISTRO: REGISTRO,
    LEYENDA_CFDI: LEYENDA_CFDI,
    URL_VERIFICACION_BASE: URL_VERIFICACION_BASE,
    TOKEN_RE: TOKEN_RE,
    extraerToken: extraerToken,
    construirUrlVerificacion: construirUrlVerificacion,
    crearMatrizQR: crearMatrizQR,
    dibujarQR: dibujarQR,
    formatearImporte: formatearImporte,
    htmlRecibo: htmlRecibo,
    escapar: escapar
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    raiz.DrakonRecibo = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);

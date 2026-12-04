// ============================================================================
// config-entorno.js — Configuración de Supabase POR ENTORNO
// DRAKON PARTNERS — sitio de pruebas (repo direccion-drakon/drakon-partners-pruebas)
// Fuente: rama integracion/partners-cierre, commit f3eb3fd5 (DT, 2026-12-04).
// ADAPTACIÓN OT-DT-PARTNERS-09-LU, Frente B (2026-12-04): la entrada
// 'produccion' fue ELIMINADA de este archivo. Este sitio de pruebas SOLO
// conoce el entorno 'pruebas' (proyecto temporal); ?entorno=produccion
// responde "Entorno desconocido" y no conecta a nada.
//
// PROPÓSITO
// --------
// Fijar los globales window.DRAKON_SUPABASE_URL y
// window.DRAKON_SUPABASE_ANON_KEY que consumen partners.html (y el Frente B)
// ANTES de que se cargue supabase-js, con el entorno elegido de forma
// EXPLÍCITA. La única clave presente es la clave PUBLICABLE (anon) del
// proyecto temporal, colocada por DT en su commit 63f82037; es pública por
// diseño. No hay aquí ningún secreto: ni service_role, ni JWT, ni
// contraseña, ni clave de producción (la entrada 'produccion' no existe).
//
// MECANISMO DE SELECCIÓN (documentado, en orden de prioridad)
// ----------------------------------------------------------
// 1. Parámetro en la URL: ?entorno=pruebas (único entorno válido).
//    ?entorno=produccion u otro valor -> "Entorno desconocido", sin conexión.
// 2. Si no hay parámetro: campo ENTORNO_PREDETERMINADO de este archivo.
//    Valor actual: 'pruebas'.
//
// SALVAGUARDA
// ----------
// - La entrada 'produccion' NO EXISTE en este sitio de pruebas: el
//   endpoint de producción no es alcanzable por ningún parámetro ni por
//   defecto. Solo existe el entorno 'pruebas' (proyecto temporal).
// - Si el entorno pedido es desconocido, o la configuración del entorno
//   elegido está incompleta (URL o clave ausente, o todavía un MARCADOR),
//   el loader NO fija los globales y deja el motivo en
//   window.DRAKON_SUPABASE_CONFIG_ERROR. El portal, al ver ese error, NO
//   conecta a nada y muestra un error visible (nunca "Verificando sesión..."
//   infinito).
// - Defensa adicional: si la URL resuelta apuntara al host de producción
//   (comparación contra HOST_PRODUCCION, solo una cadena de comparación,
//   nunca un destino de conexión), se rechaza como error.
// ============================================================================
(function () {
  'use strict';

  // Host del proyecto de producción. Se conserva SOLO como cadena de
  // comparación para la salvaguarda de abajo: NUNCA se usa como valor por
  // defecto, NUNCA se construye una URL con él y NINGÚN entorno lo apunta.
  // Es solo un literal de comparación, no un destino de conexión.
  var HOST_PRODUCCION = 'dhfhkmkzceeclyfostde.supabase.co';

  // Entorno por defecto cuando la URL no trae ?entorno=. NUNCA 'produccion'.
  var ENTORNO_PREDETERMINADO = 'pruebas';

  // Entornos definidos explícitamente. Solo existe 'pruebas', con la
  // clave publicable (anon) del proyecto temporal colocada por DT en su
  // commit 63f82037. NUNCA se escribe aquí un JWT ni un service_role,
  // y la entrada 'produccion' fue eliminada (OT-DT-PARTNERS-09-LU).
  var ENTORNOS = {
    pruebas: {
      // Proyecto temporal de pruebas (definido por DT, commit 63f82037).
      url: 'https://kilusxphcybewodujsgh.supabase.co',
      anonKey: "sb_publishable_V145S3Rr45TROswVsrZx4Q_MHzOeN42"
    }
  };

  function esMarcador(valor) {
    return !valor || valor.indexOf('<') !== -1 || valor.indexOf('>') !== -1;
  }

  function urlValida(valor) {
    if (esMarcador(valor)) return false;
    if (valor.indexOf('https://') !== 0) return false;
    var resto = valor.slice('https://'.length);
    var host = resto.split('/')[0];
    return host.length > 0 && host.indexOf('.supabase.co') !== -1;
  }

  // Lee ?entorno=... de la URL. En Node (pruebas) se admite el override
  // globalThis.__DRAKON_ENTORNO_PARAM__.
  function entornoPedido() {
    var raiz = (typeof globalThis !== 'undefined') ? globalThis : this;
    if (raiz && typeof raiz.__DRAKON_ENTORNO_PARAM__ === 'string') {
      return raiz.__DRAKON_ENTORNO_PARAM__ || null;
    }
    if (typeof window !== 'undefined' && window.location && window.location.search) {
      var params = new URLSearchParams(window.location.search);
      return params.get('entorno');
    }
    return null;
  }

  // Resuelve la configuración. Devuelve { ok, entorno, explicito, url,
  // anonKey } o { ok: false, entorno, explicito, error }.
  function resolverConfig(entorno) {
    var pedido = entorno || null;
    var explicito = pedido !== null && pedido !== '';
    var nombre = explicito ? pedido : ENTORNO_PREDETERMINADO;
    if (!Object.prototype.hasOwnProperty.call(ENTORNOS, nombre)) {
      return { ok: false, entorno: nombre, explicito: explicito, error: 'Entorno desconocido: "' + nombre + '". Entornos válidos: pruebas.' };
    }
    var cfg = ENTORNOS[nombre];
    if (!urlValida(cfg.url)) {
      return { ok: false, entorno: nombre, explicito: explicito, error: 'Configuración incompleta para el entorno "' + nombre + '": falta la URL del proyecto.' };
    }
    if (esMarcador(cfg.anonKey)) {
      return { ok: false, entorno: nombre, explicito: explicito, error: 'Configuración incompleta para el entorno "' + nombre + '": falta la clave publicable.' };
    }
    var host = cfg.url.slice('https://'.length).split('/')[0];
    if (host === HOST_PRODUCCION) {
      return { ok: false, entorno: nombre, explicito: explicito, error: 'Salvaguarda: el entorno "' + nombre + '" apunta al host de producción. Conexión rechazada.' };
    }
    return { ok: true, entorno: nombre, explicito: explicito, url: cfg.url, anonKey: cfg.anonKey };
  }

  // Ejecución del loader (solo cuando hay un global donde fijar valores).
  var raiz = (typeof globalThis !== 'undefined') ? globalThis : this;
  if (raiz) {
    var resuelto = resolverConfig(entornoPedido());
    if (resuelto.ok) {
      raiz.DRAKON_SUPABASE_URL = resuelto.url;
      raiz.DRAKON_SUPABASE_ANON_KEY = resuelto.anonKey;
    } else {
      // No se fija NADA: el portal no conecta a ningún proyecto.
      raiz.DRAKON_SUPABASE_CONFIG_ERROR = resuelto.error;
    }
  }

  // Exportación solo para pruebas en Node; en el navegador no existe module.
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      resolverConfig: resolverConfig,
      ENTORNOS: ENTORNOS,
      HOST_PRODUCCION: HOST_PRODUCCION,
      ENTORNO_PREDETERMINADO: ENTORNO_PREDETERMINADO
    };
  }
})();

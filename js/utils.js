// ============================================
// UTILS.JS - Utilidades compartidas
// Sistema Inventario ICE/Kolbi
// ============================================

var ICE = window.ICE || {};

ICE.Utils = (function () {

  async function obtenerJSON(ruta) {
    try {
      var respuesta = await fetch(ruta);
      if (!respuesta.ok) {
        throw new Error('HTTP ' + respuesta.status + ': ' + respuesta.statusText);
      }
      return await respuesta.json();
    } catch (error) {
      console.error('Error cargando ' + ruta + ':', error);
      return null;
    }
  }

  function formatearFecha(cadenaFecha) {
    var fecha = new Date(cadenaFecha);
    var opciones = {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    };
    return fecha.toLocaleDateString('es-CR', opciones);
  }

  function formatearFechaCorta(cadenaFecha) {
    var fecha = new Date(cadenaFecha);
    return fecha.toLocaleDateString('es-CR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
  }

  function formatearFechaInput(fecha) {
    if (!fecha) return '';
    var d = new Date(fecha);
    var anio = d.getFullYear();
    var mes = String(d.getMonth() + 1).padStart(2, '0');
    var dia = String(d.getDate()).padStart(2, '0');
    return anio + '-' + mes + '-' + dia;
  }

  function obtenerFechaHoyISO() {
    return formatearFechaInput(new Date());
  }

  function validarNumero(valor) {
    var num = Number(valor);
    return Number.isInteger(num) && num > 0;
  }

  function validarNoVacio(valor) {
    return valor !== undefined && valor !== null && String(valor).trim() !== '';
  }

  function sanitizarEntrada(valor) {
    var div = document.createElement('div');
    div.textContent = valor;
    return div.innerHTML;
  }

  function crearElemento(etiqueta, atributos, hijos) {
    atributos = atributos || {};
    hijos = hijos || [];

    var el = document.createElement(etiqueta);

    for (var clave in atributos) {
      if (!atributos.hasOwnProperty(clave)) continue;
      var valor = atributos[clave];

      if (clave === 'className') {
        el.className = valor;
      } else if (clave === 'textContent') {
        el.textContent = valor;
      } else if (clave === 'innerHTML') {
        el.innerHTML = valor;
      } else if (clave.indexOf('on') === 0) {
        el.addEventListener(clave.slice(2).toLowerCase(), valor);
      } else if (clave === 'dataset') {
        for (var dk in valor) {
          if (!valor.hasOwnProperty(dk)) continue;
          el.dataset[dk] = valor[dk];
        }
      } else {
        el.setAttribute(clave, valor);
      }
    }

    var listaHijos = Array.isArray(hijos) ? hijos : [hijos];
    for (var i = 0; i < listaHijos.length; i++) {
      var hijo = listaHijos[i];
      if (typeof hijo === 'string') {
        el.appendChild(document.createTextNode(hijo));
      } else if (hijo instanceof Node) {
        el.appendChild(hijo);
      }
    }

    return el;
  }

  function limpiarErrores() {
    document.querySelectorAll('.form-error').forEach(function (el) {
      el.textContent = '';
    });
    document.querySelectorAll('.form-input--error, .form-select--error').forEach(function (el) {
      el.classList.remove('form-input--error', 'form-select--error');
    });
  }

  function mostrarErrorCampo(idCampo, mensaje) {
    var campo = document.getElementById(idCampo);
    var elemError = document.getElementById(idCampo.replace('Input', '').replace('Select', '').toLowerCase() + '-error')
      || document.getElementById(idCampo + '-error')
      || (campo ? campo.parentElement ? campo.parentElement.querySelector('.form-error') : null : null)
      || (campo ? campo.closest('.form-group') ? campo.closest('.form-group').querySelector('.form-error') : null : null);

    if (campo) {
      campo.classList.add(campo.tagName === 'SELECT' ? 'form-select--error' : 'form-input--error');
    }
    if (elemError) {
      elemError.textContent = mensaje;
    }
  }

  function limpiarErrorCampo(idCampo) {
    var campo = document.getElementById(idCampo);
    if (campo) {
      campo.classList.remove('form-input--error', 'form-select--error');
    }
    var elemError = (campo && campo.closest('.form-group'))
      ? campo.closest('.form-group').querySelector('.form-error')
      : document.getElementById(idCampo + '-error');
    if (elemError) {
      elemError.textContent = '';
    }
  }

  function mostrarNotificacion(mensaje, tipo) {
    tipo = tipo || 'info';
    var contenedor = document.getElementById('toastContainer');
    if (!contenedor) return;

    var iconos = {
      success: '<svg viewBox="0 0 24 24" width="20" height="20"><polyline points="20 6 9 17 4 12" fill="none" stroke="#21B786" stroke-width="2"/></svg>',
      error: '<svg viewBox="0 0 24 24" width="20" height="20"><circle cx="12" cy="12" r="10" fill="none" stroke="#E53E3E" stroke-width="2"/><line x1="15" y1="9" x2="9" y2="15" stroke="#E53E3E" stroke-width="2"/><line x1="9" y1="9" x2="15" y2="15" stroke="#E53E3E" stroke-width="2"/></svg>',
      warning: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" fill="none" stroke="#FFA70F" stroke-width="2"/><line x1="12" y1="9" x2="12" y2="13" stroke="#FFA70F" stroke-width="2"/><line x1="12" y1="17" x2="12.01" y2="17" stroke="#FFA70F" stroke-width="2"/></svg>',
      info: '<svg viewBox="0 0 24 24" width="20" height="20"><circle cx="12" cy="12" r="10" fill="none" stroke="#FAA70F" stroke-width="2"/><line x1="12" y1="16" x2="12" y2="12" stroke="#FAA70F" stroke-width="2"/><line x1="12" y1="8" x2="12.01" y2="8" stroke="#FAA70F" stroke-width="2"/></svg>'
    };

    var toast = crearElemento('div', {
      className: 'toast toast--' + tipo,
      role: 'alert'
    });

    toast.innerHTML =
      '<span class="toast__icon">' + (iconos[tipo] || iconos.info) + '</span>' +
      '<span class="toast__message">' + sanitizarEntrada(mensaje) + '</span>';

    contenedor.appendChild(toast);

    setTimeout(function () {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      toast.style.transition = 'opacity 300ms, transform 300ms';
      setTimeout(function () { toast.remove(); }, 300);
    }, 3500);
  }

  function guardarEnLocalStorage(clave, datos) {
    try {
      localStorage.setItem(clave, JSON.stringify(datos));
      return true;
    } catch (e) {
      console.error('Error guardando en localStorage:', e);
      return false;
    }
  }

  function cargarDeLocalStorage(clave) {
    try {
      var datos = localStorage.getItem(clave);
      return datos ? JSON.parse(datos) : null;
    } catch (e) {
      console.error('Error leyendo localStorage:', e);
      return null;
    }
  }

  function eliminarDeLocalStorage(clave) {
    try {
      localStorage.removeItem(clave);
      return true;
    } catch (e) {
      console.error('Error eliminando de localStorage:', e);
      return false;
    }
  }

  function obtenerNivelStock(stock) {
    if (stock <= 3) return 'critico';
    if (stock <= 10) return 'bajo';
    return 'normal';
  }

  function obtenerClaseTagStock(stock) {
    var nivel = obtenerNivelStock(stock);
    if (nivel === 'critico') return 'tag--stock-critical';
    if (nivel === 'bajo') return 'tag--stock-low';
    return 'tag--stock';
  }

  return {
    obtenerJSON: obtenerJSON,
    formatearFecha: formatearFecha,
    formatearFechaCorta: formatearFechaCorta,
    formatearFechaInput: formatearFechaInput,
    obtenerFechaHoyISO: obtenerFechaHoyISO,
    validarNumero: validarNumero,
    validarNoVacio: validarNoVacio,
    sanitizarEntrada: sanitizarEntrada,
    crearElemento: crearElemento,
    limpiarErrores: limpiarErrores,
    mostrarErrorCampo: mostrarErrorCampo,
    limpiarErrorCampo: limpiarErrorCampo,
    mostrarNotificacion: mostrarNotificacion,
    guardarEnLocalStorage: guardarEnLocalStorage,
    cargarDeLocalStorage: cargarDeLocalStorage,
    eliminarDeLocalStorage: eliminarDeLocalStorage,
    obtenerNivelStock: obtenerNivelStock,
    obtenerClaseTagStock: obtenerClaseTagStock
  };

})();

window.ICE = ICE;

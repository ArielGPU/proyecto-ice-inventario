// ============================================
// DESCARGA.JS - Modulo de descarga de materiales
// Sistema Inventario ICE/Kolbi
// ============================================

var ICE = window.ICE || {};

ICE.Descarga = (function () {

  var U = ICE.Utils;
  var A = ICE.Auth;

  var CLAVE_DESCARGA = 'ice_descarga_actual';
  var CLAVE_TRABAJOS = 'ice_trabajos';

  var materiales = [];
  var itemsDescarga = [];

  async function inicializar() {
    if (!A.requerirAuth()) return;

    A.renderizarNavegacion();

    materiales = await U.obtenerJSON('data/materiales.json');
    if (!materiales) {
      U.mostrarNotificacion('Error al cargar materiales', 'error');
      return;
    }

    llenarComboMateriales(materiales);
    cargarDescargaDeStorage();
    configurarEventos();
    configurarValidacionTiempoReal();
    actualizarVistaPrevia();
  }

  function llenarComboMateriales(listaMateriales) {
    var select = document.getElementById('materialSelect');
    if (!select) return;

    var usuario = A.obtenerUsuarioActual();
    var idsAsignados = usuario ? usuario.materialesAsignados : [];

    var materialesAsignados = listaMateriales.filter(function (m) {
      return idsAsignados.indexOf(m.id) !== -1;
    });

    materialesAsignados.forEach(function (m) {
      var option = document.createElement('option');
      option.value = m.id;
      option.textContent = m.codigo + ' - ' + m.nombre + ' (' + m.stock + ' ' + m.unidad + ')';
      option.dataset.stock = m.stock;
      select.appendChild(option);
    });
  }

  function configurarEventos() {
    var btnGuardar = document.getElementById('btnGuardar');
    var btnCancelar = document.getElementById('btnCancelar');
    var btnConfirmar = document.getElementById('btnConfirmar');
    var btnLimpiarTodo = document.getElementById('btnLimpiarTodo');

    if (btnGuardar) btnGuardar.addEventListener('click', agregarLinea);
    if (btnCancelar) btnCancelar.addEventListener('click', cancelarLinea);
    if (btnConfirmar) btnConfirmar.addEventListener('click', confirmarDescarga);
    if (btnLimpiarTodo) btnLimpiarTodo.addEventListener('click', limpiarTodo);
  }

  function configurarValidacionTiempoReal() {
    var inputCantidad = document.getElementById('cantidadInput');
    if (inputCantidad) {
      inputCantidad.addEventListener('input', function (e) {
        var valor = e.target.value;
        if (valor && !/^\d*$/.test(valor)) {
          e.target.value = valor.replace(/[^\d]/g, '');
        }
        if (U.validarNumero(valor)) {
          U.limpiarErrorCampo('cantidadInput');
          inputCantidad.classList.remove('form-input--error');
          inputCantidad.classList.add('form-input--success');
        } else if (valor !== '') {
          inputCantidad.classList.remove('form-input--success');
        }
      });
    }

    var selectMaterial = document.getElementById('materialSelect');
    var selectUnidad = document.getElementById('unidadSelect');

    if (selectMaterial) {
      selectMaterial.addEventListener('change', function () {
        if (selectMaterial.value) {
          var mat = materiales.find(function (m) { return m.id === parseInt(selectMaterial.value); });
          if (mat) {
            var selUnidad = document.getElementById('unidadSelect');
            if (selUnidad && mat.unidad) {
              for (var i = 0; i < selUnidad.options.length; i++) {
                if (selUnidad.options[i].value === mat.unidad) {
                  selUnidad.options[i].selected = true;
                  break;
                }
              }
            }
          }
          U.limpiarErrorCampo('materialSelect');
        }
      });
    }

    if (selectUnidad) {
      selectUnidad.addEventListener('change', function () {
        if (selectUnidad.value) {
          U.limpiarErrorCampo('unidadSelect');
        }
      });
    }
  }

  function agregarLinea() {
    limpiarTodosErroresCampos();

    var selectMaterial = document.getElementById('materialSelect');
    var inputCantidad = document.getElementById('cantidadInput');
    var selectUnidad = document.getElementById('unidadSelect');

    var materialId = selectMaterial ? parseInt(selectMaterial.value) : null;
    var cantidad = inputCantidad ? inputCantidad.value : '';
    var unidad = selectUnidad ? selectUnidad.value : '';

    var valido = true;

    if (!materialId) {
      mostrarErrorCampo('materialSelect', 'Seleccione un material');
      valido = false;
    }

    if (!U.validarNumero(cantidad)) {
      mostrarErrorCampo('cantidadInput', 'Ingrese una cantidad valida (numero entero mayor a 0)');
      valido = false;
    }

    if (!unidad) {
      mostrarErrorCampo('unidadSelect', 'Seleccione la unidad de medida');
      valido = false;
    }

    if (!valido) return;

    var material = materiales.find(function (m) { return m.id === materialId; });
    if (!material) {
      U.mostrarNotificacion('Material no encontrado', 'error');
      return;
    }

    var cantidadNum = parseInt(cantidad);

    if (cantidadNum > material.stock) {
      mostrarErrorCampo('cantidadInput', 'Stock insuficiente. Disponible: ' + material.stock + ' ' + material.unidad);
      return;
    }

    var itemExistente = itemsDescarga.find(function (item) {
      return item.materialId === materialId && item.unidad === unidad;
    });
    if (itemExistente) {
      var nuevaCantidad = itemExistente.cantidad + cantidadNum;
      if (nuevaCantidad > material.stock) {
        mostrarErrorCampo('cantidadInput', 'Ya tienes ' + itemExistente.cantidad + ' en lista. Stock disponible: ' + material.stock);
        return;
      }
      itemExistente.cantidad = nuevaCantidad;
      U.mostrarNotificacion('Cantidad actualizada: ' + material.nombre + ' (' + nuevaCantidad + ' ' + unidad + ')', 'info');
    } else {
      itemsDescarga.push({
        id: Date.now(),
        materialId: materialId,
        codigo: material.codigo,
        nombre: material.nombre,
        cantidad: cantidadNum,
        unidad: unidad,
        categoria: material.categoria
      });
      U.mostrarNotificacion('Material agregado: ' + material.nombre, 'success');
    }

    guardarDescargaEnStorage();
    cancelarLinea();
    actualizarVistaPrevia();
  }

  function cancelarLinea() {
    var selectMaterial = document.getElementById('materialSelect');
    var inputCantidad = document.getElementById('cantidadInput');
    var selectUnidad = document.getElementById('unidadSelect');

    if (selectMaterial) selectMaterial.value = '';
    if (inputCantidad) {
      inputCantidad.value = '';
      inputCantidad.classList.remove('form-input--error', 'form-input--success');
    }
    if (selectUnidad) selectUnidad.value = '';
    limpiarTodosErroresCampos();
  }

  function eliminarDeVistaPrevia(itemId) {
    itemsDescarga = itemsDescarga.filter(function (item) { return item.id !== itemId; });
    guardarDescargaEnStorage();
    actualizarVistaPrevia();
    U.mostrarNotificacion('Material removido de la lista', 'warning');
  }

  function actualizarVistaPrevia() {
    var listaPrevia = document.getElementById('previewList');
    var contadorPrevia = document.getElementById('previewCount');
    var resumenPrevia = document.getElementById('previewSummary');
    var accionesConfirmar = document.getElementById('confirmActions');
    var resumenLineas = document.getElementById('summaryLineas');
    var resumenUnidades = document.getElementById('summaryUnidades');
    var resumenMetros = document.getElementById('summaryMetros');

    if (!listaPrevia) return;

    listaPrevia.innerHTML = '';

    if (itemsDescarga.length === 0) {
      var elemVacio = U.crearElemento('div', { className: 'preview-empty' });
      elemVacio.innerHTML =
        '<svg viewBox="0 0 24 24" width="48" height="48" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" fill="none" stroke="currentColor" stroke-width="1.5"/><polyline points="17 21 17 13 7 13 7 21" fill="none" stroke="currentColor" stroke-width="1.5"/><polyline points="7 3 7 8 15 8" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>' +
        '<p>No hay materiales agregados</p>' +
        '<span>Agrega items desde el formulario superior</span>';
      listaPrevia.appendChild(elemVacio);

      if (contadorPrevia) contadorPrevia.textContent = '0 items';
      if (resumenPrevia) resumenPrevia.hidden = true;
      if (accionesConfirmar) accionesConfirmar.hidden = true;
      return;
    }

    itemsDescarga.forEach(function (item) {
      var fila = U.crearElemento('div', {
        className: 'preview-item',
        role: 'listitem'
      });

      var btnEliminar = U.crearElemento('button', {
        className: 'preview-item__remove',
        'aria-label': 'Eliminar ' + item.nombre,
        onClick: (function (id) {
          return function () { eliminarDeVistaPrevia(id); };
        })(item.id)
      });
      btnEliminar.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18"><line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" stroke-width="2"/><line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" stroke-width="2"/></svg>';

      fila.innerHTML =
        '<div class="preview-item__info">' +
        '<span class="preview-item__codigo">' + U.sanitizarEntrada(item.codigo) + '</span>' +
        '<span class="preview-item__nombre">' + U.sanitizarEntrada(item.nombre) + '</span>' +
        '</div>';

      fila.appendChild(U.crearElemento('span', {
        className: 'preview-item__cantidad',
        textContent: item.cantidad + ' ' + item.unidad
      }));

      fila.appendChild(btnEliminar);
      listaPrevia.appendChild(fila);
    });

    if (contadorPrevia) contadorPrevia.textContent = itemsDescarga.length + ' items';

    var totalUnidades = itemsDescarga.filter(function (i) { return i.unidad === 'unidades'; }).reduce(function (suma, i) { return suma + i.cantidad; }, 0);
    var totalMetros = itemsDescarga.filter(function (i) { return i.unidad === 'metros'; }).reduce(function (suma, i) { return suma + i.cantidad; }, 0);

    if (resumenLineas) resumenLineas.textContent = itemsDescarga.length;
    if (resumenUnidades) resumenUnidades.textContent = totalUnidades;
    if (resumenMetros) resumenMetros.textContent = totalMetros;

    if (resumenPrevia) resumenPrevia.hidden = false;
    if (accionesConfirmar) accionesConfirmar.hidden = false;
  }

  function guardarDescargaEnStorage() {
    U.guardarEnLocalStorage(CLAVE_DESCARGA, itemsDescarga);
  }

  function cargarDescargaDeStorage() {
    var guardado = U.cargarDeLocalStorage(CLAVE_DESCARGA);
    if (guardado && Array.isArray(guardado)) {
      itemsDescarga = guardado;
    }
  }

  async function confirmarDescarga() {
    if (itemsDescarga.length === 0) {
      U.mostrarNotificacion('No hay materiales para confirmar', 'warning');
      return;
    }

    var usuario = A.obtenerUsuarioActual();
    if (!usuario) {
      U.mostrarNotificacion('Sesion expirada, inicie sesion nuevamente', 'error');
      window.location.href = 'index.html';
      return;
    }

    if (!confirm('Desea confirmar la descarga? Esta accion guardara el trabajo de forma permanente.')) {
      return;
    }

    var trabajo = {
      id: Date.now(),
      usuario: usuario.usuario,
      nombreUsuario: usuario.nombre,
      fecha: new Date().toISOString(),
      materiales: itemsDescarga.map(function (item) {
        return {
          materialId: item.materialId,
          codigo: item.codigo,
          nombre: item.nombre,
          cantidad: item.cantidad,
          unidad: item.unidad,
          categoria: item.categoria
        };
      }),
      totalLineas: itemsDescarga.length,
      totalUnidades: itemsDescarga.filter(function (i) { return i.unidad === 'unidades'; }).reduce(function (s, i) { return s + i.cantidad; }, 0),
      totalMetros: itemsDescarga.filter(function (i) { return i.unidad === 'metros'; }).reduce(function (s, i) { return s + i.cantidad; }, 0)
    };

    var trabajos = U.cargarDeLocalStorage(CLAVE_TRABAJOS) || [];
    trabajos.push(trabajo);
    U.guardarEnLocalStorage(CLAVE_TRABAJOS, trabajos);

    itemsDescarga = [];
    U.eliminarDeLocalStorage(CLAVE_DESCARGA);
    cancelarLinea();
    actualizarVistaPrevia();

    U.mostrarNotificacion('Descarga confirmada y guardada exitosamente', 'success');

    setTimeout(function () {
      location.reload();
    }, 1000);
  }

  function limpiarTodo() {
    if (itemsDescarga.length === 0) return;

    if (!confirm('Desea eliminar todos los materiales de la lista?')) {
      return;
    }

    itemsDescarga = [];
    U.eliminarDeLocalStorage(CLAVE_DESCARGA);
    actualizarVistaPrevia();
    U.mostrarNotificacion('Lista de descarga limpiada', 'warning');
  }

  function mostrarErrorCampo(idCampo, mensaje) {
    var campo = document.getElementById(idCampo);
    if (campo) {
      campo.classList.add(campo.tagName === 'SELECT' ? 'form-select--error' : 'form-input--error');
    }
    var grupo = campo ? campo.closest('.form-group') : null;
    var elemError = grupo ? grupo.querySelector('.form-error') : null;
    if (elemError) {
      elemError.textContent = mensaje;
    }
  }

  function limpiarTodosErroresCampos() {
    document.querySelectorAll('.form-error').forEach(function (el) { el.textContent = ''; });
    document.querySelectorAll('.form-input--error, .form-select--error').forEach(function (el) {
      el.classList.remove('form-input--error', 'form-select--error');
    });
  }

  document.addEventListener('DOMContentLoaded', inicializar);

  return {};

})();

window.ICE = ICE;

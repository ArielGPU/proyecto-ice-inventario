// ============================================
// INVENTARIO.JS - Modulo de Inventario + Historial con tabs
// Sistema Inventario ICE/Kolbi
// ============================================

var ICE = window.ICE || {};

ICE.Inventario = (function () {

  var U = ICE.Utils;
  var A = ICE.Auth;

  var CLAVE_TRABAJOS = 'ice_trabajos';

  var materiales = [];
  var todosMateriales = [];
  var trabajos = [];
  var tabActual = 'inventario';

  async function inicializar() {
    if (!A.requerirAuth()) return;

    A.renderizarNavegacion();

    var usuario = A.obtenerUsuarioActual();
    var hashURL = window.location.hash.replace('#', '');

    if (hashURL === 'historial') {
      tabActual = 'historial';
    }

    var datosMateriales = await U.obtenerJSON('data/materiales.json');
    var datosTrabajos = await cargarTrabajosDeStorage();

    if (datosMateriales) {
      todosMateriales = datosMateriales;
      materiales = datosMateriales.filter(function (m) {
        return usuario.materialesAsignados.indexOf(m.id) !== -1 && m.stock >= 1;
      });
      renderizarGrillaInventario(materiales);
    }

    if (datosTrabajos) {
      trabajos = datosTrabajos;
      renderizarHistorial(trabajos);
    }

    configurarEventos();
    configurarTabs();
    cambiarTab(tabActual);
  }

  function configurarTabs() {
    var barraTabs = document.createElement('nav');
    barraTabs.className = 'tab-bar container';
    barraTabs.setAttribute('aria-label', 'Secciones de inventario');
    barraTabs.innerHTML =
      '<button class="tab-btn ' + (tabActual === 'inventario' ? 'tab-btn--active' : '') + '" data-tab="inventario" role="tab" aria-selected="' + (tabActual === 'inventario') + '" aria-controls="tab-inventario">Inventario</button>' +
      '<button class="tab-btn ' + (tabActual === 'historial' ? 'tab-btn--active' : '') + '" data-tab="historial" role="tab" aria-selected="' + (tabActual === 'historial') + '" aria-controls="tab-historial">Historial</button>';

    var main = document.getElementById('main');
    if (main && main.firstChild) {
      main.insertBefore(barraTabs, main.firstChild);
    }

    barraTabs.querySelectorAll('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        cambiarTab(btn.dataset.tab);
      });
    });

    aplicarVisibilidadTabs();
  }

  function cambiarTab(tab) {
    tabActual = tab;
    aplicarVisibilidadTabs();

    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      var esActivo = btn.dataset.tab === tab;
      btn.classList.toggle('tab-btn--active', esActivo);
      btn.setAttribute('aria-selected', String(esActivo));
    });

    if (tab === 'historial') {
      history.replaceState(null, '', '#historial');
    } else {
      history.replaceState(null, '', window.location.pathname);
    }
  }

  function aplicarVisibilidadTabs() {
    var panelInventario = document.getElementById('tab-inventario');
    var panelHistorial = document.getElementById('tab-historial');

    if (panelInventario) panelInventario.hidden = tabActual !== 'inventario';
    if (panelHistorial) panelHistorial.hidden = tabActual !== 'historial';
  }

  function configurarEventos() {
    var inputBusqueda = document.getElementById('searchInput');
    if (inputBusqueda) {
      inputBusqueda.addEventListener('input', function (e) {
        filtrarMateriales(e.target.value);
      });
    }

    var btnFiltrar = document.getElementById('btnFiltrarHistorial');
    if (btnFiltrar) {
      btnFiltrar.addEventListener('click', filtrarHistorial);
    }

    var btnLimpiar = document.getElementById('btnLimpiarFiltro');
    if (btnLimpiar) {
      btnLimpiar.addEventListener('click', limpiarFiltroHistorial);
    }

    var btnPDF = document.getElementById('btnDescargarPDF');
    if (btnPDF) {
      btnPDF.addEventListener('click', generarPDF);
    }
  }

  function filtrarMateriales(consulta) {
    var termino = consulta.toLowerCase().trim();

    var filtrados = materiales.filter(function (m) {
      if (!termino) return true;
      return m.nombre.toLowerCase().indexOf(termino) !== -1 ||
             m.codigo.toLowerCase().indexOf(termino) !== -1 ||
             m.categoria.toLowerCase().indexOf(termino) !== -1 ||
             m.descripcion.toLowerCase().indexOf(termino) !== -1;
    });

    renderizarGrillaInventario(filtrados);

    var infoResultados = document.getElementById('searchResultsInfo');
    var contadorResultados = document.getElementById('resultsCount');
    var contadorTotal = document.getElementById('totalCount');

    if (infoResultados) {
      infoResultados.hidden = !termino;
      if (contadorResultados) contadorResultados.textContent = filtrados.length;
      if (contadorTotal) contadorTotal.textContent = materiales.length;
    }
  }

  function renderizarGrillaInventario(lista) {
    var grilla = document.getElementById('inventarioGrid');
    if (!grilla) return;

    grilla.innerHTML = '';

    if (lista.length === 0) {
      var elemVacio = U.crearElemento('div', { className: 'inventario-empty', id: 'inventarioEmpty' });
      elemVacio.innerHTML =
        '<svg viewBox="0 0 24 24" width="48" height="48" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>' +
        '<p>No se encontraron materiales</p>' +
        '<span id="emptyMessage">Intenta con otra busqueda</span>';
      grilla.appendChild(elemVacio);
      actualizarEstadisticasGrilla(0, 0, 0);
      return;
    }

    var totalItems = lista.length;
    var stockBajo = 0;
    var stockCritico = 0;

    lista.forEach(function (m) {
      var nivel = U.obtenerNivelStock(m.stock);
      if (nivel === 'bajo') stockBajo++;
      if (nivel === 'critico') stockCritico++;

      var tarjeta = U.crearElemento('article', { className: 'material-card', role: 'listitem' });

      tarjeta.innerHTML =
        '<div class="material-card__header"><div>' +
        '<span class="material-card__codigo">' + U.sanitizarEntrada(m.codigo) + '</span>' +
        '<h4 class="material-card__nombre">' + U.sanitizarEntrada(m.nombre) + '</h4>' +
        '</div></div>' +
        '<p class="material-card__desc">' + U.sanitizarEntrada(m.descripcion) + '</p>' +
        '<div class="material-card__meta">' +
        '<span class="material-card__tag tag--categoria">' + U.sanitizarEntrada(m.categoria) + '</span>' +
        '<span class="material-card__tag ' + U.obtenerClaseTagStock(m.stock) + '">Stock: ' + m.stock + '</span>' +
        '<span class="material-card__tag tag--unidad">' + U.sanitizarEntrada(m.unidad) + '</span>' +
        '</div>';

      grilla.appendChild(tarjeta);
    });

    actualizarEstadisticasGrilla(totalItems, stockBajo, stockCritico);
  }

  function actualizarEstadisticasGrilla(total, bajo, critico) {
    var statTotal = document.getElementById('statTotal');
    var statLow = document.getElementById('statLow');
    var statCritical = document.getElementById('statCritical');

    if (statTotal) statTotal.textContent = 'Total: ' + total;
    if (statLow) {
      statLow.hidden = bajo === 0;
      statLow.textContent = 'Stock bajo: ' + bajo;
    }
    if (statCritical) {
      statCritical.hidden = critico === 0;
      statCritical.textContent = 'Critico: ' + critico;
    }
  }

  async function cargarTrabajosDeStorage() {
    var datos = U.cargarDeLocalStorage(CLAVE_TRABAJOS);
    if (datos && datos.length > 0) return datos;
    var datosArchivo = await U.obtenerJSON('data/trabajos.json');
    if (datosArchivo && datosArchivo.length > 0) {
      U.guardarEnLocalStorage(CLAVE_TRABAJOS, datosArchivo);
      return datosArchivo;
    }
    return [];
  }

  function renderizarHistorial(lista) {
    var contenedor = document.getElementById('historialList');
    if (!contenedor) return;

    contenedor.innerHTML = '';

    var usuario = A.obtenerUsuarioActual();
    var trabajosUsuario = lista.filter(function (t) { return t.usuario === usuario.usuario; });

    var ordenados = trabajosUsuario.sort(function (a, b) { return new Date(b.fecha) - new Date(a.fecha); });

    if (ordenados.length === 0) {
      var elemVacio = U.crearElemento('div', { className: 'historial-empty', id: 'historialEmpty' });
      elemVacio.innerHTML =
        '<svg viewBox="0 0 24 24" width="48" height="48" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><line x1="16" y1="2" x2="16" y2="6" fill="none" stroke="currentColor" stroke-width="1.5"/><line x1="8" y1="2" x2="8" y2="6" fill="none" stroke="currentColor" stroke-width="1.5"/><line x1="3" y1="10" x2="21" y2="10" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>' +
        '<p>No hay trabajos registrados</p>' +
        '<span>Los trabajos confirmados apareceran aqui</span>';
      contenedor.appendChild(elemVacio);
      return;
    }

    ordenados.forEach(function (trabajo) {
      var tarjeta = U.crearElemento('article', { className: 'trabajo-card', role: 'listitem' });

      var filasMateriales = trabajo.materiales.map(function (m) {
        return '<tr>' +
          '<td>' + U.sanitizarEntrada(m.codigo) + '</td>' +
          '<td>' + U.sanitizarEntrada(m.nombre) + '</td>' +
          '<td>' + m.cantidad + ' ' + m.unidad + '</td>' +
          '</tr>';
      }).join('');

      tarjeta.innerHTML =
        '<div class="trabajo-card__header">' +
        '<span class="trabajo-card__nombre">' + U.sanitizarEntrada(trabajo.nombreUsuario) + '</span>' +
        '<span class="trabajo-card__fecha">' + U.formatearFecha(trabajo.fecha) + '</span>' +
        '</div>' +
        '<table class="trabajo-card__items"><thead><tr>' +
        '<th>Codigo</th><th>Material</th><th>Cantidad</th>' +
        '</tr></thead><tbody>' + filasMateriales + '</tbody></table>' +
        '<div class="trabajo-card__total">Total: ' + (trabajo.totalLineas || trabajo.materiales.length) + ' lineas' +
        (trabajo.totalUnidades ? ' | ' + trabajo.totalUnidades + ' und' : '') +
        (trabajo.totalMetros ? ' | ' + trabajo.totalMetros + ' m' : '') +
        '</div>';

      contenedor.appendChild(tarjeta);
    });
  }

  function filtrarHistorial() {
    var fechaInicio = document.getElementById('fechaInicio').value;
    var fechaFin = document.getElementById('fechaFin').value;

    var usuario = A.obtenerUsuarioActual();
    var filtrados = trabajos.filter(function (t) { return t.usuario === usuario.usuario; });

    if (fechaInicio) {
      var inicio = new Date(fechaInicio);
      inicio.setHours(0, 0, 0, 0);
      filtrados = filtrados.filter(function (t) { return new Date(t.fecha) >= inicio; });
    }

    if (fechaFin) {
      var fin = new Date(fechaFin);
      fin.setHours(23, 59, 59, 999);
      filtrados = filtrados.filter(function (t) { return new Date(t.fecha) <= fin; });
    }

    renderizarHistorial(filtrados);

    if (filtrados.length === 0) {
      U.mostrarNotificacion('No se encontraron trabajos en ese rango de fechas', 'warning');
    } else {
      U.mostrarNotificacion(filtrados.length + ' trabajos encontrados', 'success');
    }
  }

  function limpiarFiltroHistorial() {
    var fechaInicio = document.getElementById('fechaInicio');
    var fechaFin = document.getElementById('fechaFin');
    if (fechaInicio) fechaInicio.value = '';
    if (fechaFin) fechaFin.value = '';
    renderizarHistorial(trabajos);
    U.mostrarNotificacion('Filtro limpiado', 'info');
  }

  function generarPDF() {
    var usuario = A.obtenerUsuarioActual();
    if (!usuario) {
      U.mostrarNotificacion('Sesion expirada', 'error');
      return;
    }

    var fechaInicio = document.getElementById('fechaInicio').value;
    var fechaFin = document.getElementById('fechaFin').value;

    var filtrados = trabajos.filter(function (t) { return t.usuario === usuario.usuario; });

    if (fechaInicio) {
      var inicio = new Date(fechaInicio);
      inicio.setHours(0, 0, 0, 0);
      filtrados = filtrados.filter(function (t) { return new Date(t.fecha) >= inicio; });
    }

    if (fechaFin) {
      var fin = new Date(fechaFin);
      fin.setHours(23, 59, 59, 999);
      filtrados = filtrados.filter(function (t) { return new Date(t.fecha) <= fin; });
    }

    if (filtrados.length === 0) {
      U.mostrarNotificacion('No hay trabajos para generar PDF', 'warning');
      return;
    }

    try {
      var jsPDF = window.jspdf.jsPDF;
      var doc = new jsPDF();

      var y = 20;

      doc.setFontSize(18);
      doc.setTextColor(250, 167, 15);
      doc.text('Sistema de Inventario ICE/Kolbi', 105, y, { align: 'center' });
      y += 12;

      doc.setFontSize(14);
      doc.setTextColor(33, 183, 134);
      doc.text('Historial de Trabajos - ' + usuario.nombre, 105, y, { align: 'center' });
      y += 10;

      doc.setFontSize(10);
      doc.setTextColor(100, 100, 100);

      var rangoFechas = 'Todas las fechas';
      if (fechaInicio && fechaFin) {
        rangoFechas = 'Del ' + U.formatearFechaCorta(fechaInicio) + ' al ' + U.formatearFechaCorta(fechaFin);
      } else if (fechaInicio) {
        rangoFechas = 'Desde ' + U.formatearFechaCorta(fechaInicio);
      } else if (fechaFin) {
        rangoFechas = 'Hasta ' + U.formatearFechaCorta(fechaFin);
      }

      doc.text('Rango: ' + rangoFechas, 105, y, { align: 'center' });
      y += 5;
      doc.text('Generado: ' + U.formatearFecha(new Date().toISOString()), 105, y, { align: 'center' });
      y += 15;

      var ordenados = filtrados.sort(function (a, b) { return new Date(b.fecha) - new Date(a.fecha); });

      ordenados.forEach(function (trabajo) {
        if (y > 260) {
          doc.addPage();
          y = 20;
        }

        doc.setFontSize(12);
        doc.setTextColor(26, 26, 46);
        doc.text('Trabajo: ' + trabajo.nombreUsuario, 14, y);
        y += 6;

        doc.setFontSize(9);
        doc.setTextColor(100, 100, 100);
        doc.text('Fecha: ' + U.formatearFecha(trabajo.fecha), 14, y);
        y += 8;

        doc.setFontSize(8);
        doc.setTextColor(107, 107, 122);
        doc.text('Codigo', 14, y);
        doc.text('Material', 54, y);
        doc.text('Cantidad', 154, y);
        y += 5;

        doc.setDrawColor(200, 200, 200);
        doc.line(14, y, 196, y);
        y += 4;

        trabajo.materiales.forEach(function (m) {
          if (y > 270) {
            doc.addPage();
            y = 20;
          }

          doc.setTextColor(26, 26, 46);
          doc.text(m.codigo, 14, y);
          doc.text(m.nombre, 54, y);
          doc.text(m.cantidad + ' ' + m.unidad, 154, y);
          y += 5;
        });

        doc.setDrawColor(230, 230, 230);
        doc.line(14, y + 2, 196, y + 2);
        y += 10;
      });

      var nombreArchivo = 'historial_' + usuario.usuario + '_' + U.obtenerFechaHoyISO() + '.pdf';
      doc.save(nombreArchivo);
      U.mostrarNotificacion('PDF descargado exitosamente', 'success');

    } catch (error) {
      console.error('Error generando PDF:', error);
      U.mostrarNotificacion('Error al generar PDF. Intente nuevamente.', 'error');
    }
  }

  document.addEventListener('DOMContentLoaded', inicializar);

  window.addEventListener('hashchange', function () {
    var hashURL = window.location.hash.replace('#', '');
    if (hashURL === 'historial' || hashURL === 'inventario') {
      cambiarTab(hashURL);
    }
  });

  return {};

})();

window.ICE = ICE;

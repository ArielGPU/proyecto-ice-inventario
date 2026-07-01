// ============================================
// AUTH.JS - Autenticacion y navegacion
// Sistema Inventario ICE/Kolbi
// ============================================

var ICE = window.ICE || {};

ICE.Auth = (function () {

  var U = ICE.Utils;

  var CLAVE_SESION = 'ice_session';
  var usuarioActual = null;

  function obtenerUsuarioActual() {
    if (usuarioActual) return usuarioActual;
    usuarioActual = U.cargarDeLocalStorage(CLAVE_SESION);
    return usuarioActual;
  }

  function sesionActiva() {
    return obtenerUsuarioActual() !== null;
  }

  async function iniciarSesion(usuario, contrasena) {
    var usuarios = await U.obtenerJSON('data/usuarios.json');
    if (!usuarios) {
      U.mostrarNotificacion('Error al cargar datos de usuarios', 'error');
      return false;
    }

    var usuarioEncontrado = null;
    for (var i = 0; i < usuarios.length; i++) {
      if (usuarios[i].usuario === usuario && usuarios[i].password === contrasena) {
        usuarioEncontrado = usuarios[i];
        break;
      }
    }

    if (!usuarioEncontrado) {
      U.mostrarNotificacion('Usuario o contrasena incorrectos', 'error');
      return false;
    }

    var sesion = {
      id: usuarioEncontrado.id,
      usuario: usuarioEncontrado.usuario,
      nombre: usuarioEncontrado.nombre,
      rol: usuarioEncontrado.rol,
      materialesAsignados: usuarioEncontrado.materialesAsignados,
      loginTime: new Date().toISOString()
    };

    U.guardarEnLocalStorage(CLAVE_SESION, sesion);
    usuarioActual = sesion;
    U.mostrarNotificacion('Bienvenido, ' + usuarioEncontrado.nombre, 'success');

    setTimeout(function () {
      window.location.href = 'descarga.html';
    }, 600);
    return true;
  }

  function cerrarSesion() {
    U.eliminarDeLocalStorage(CLAVE_SESION);
    usuarioActual = null;
    U.mostrarNotificacion('Sesion cerrada correctamente', 'info');
    setTimeout(function () {
      window.location.href = 'index.html';
    }, 400);
  }

  function requerirAuth() {
    if (!sesionActiva()) {
      window.location.href = 'index.html';
      return false;
    }
    return true;
  }

  function renderizarNavegacion() {
    var nav = document.getElementById('mainNav');
    var userInfo = document.getElementById('userInfo');
    var userBadge = document.getElementById('userBadge');
    var userName = document.getElementById('userName');
    var logoutBtn = document.getElementById('logoutBtn');

    if (!nav) return;

    var usuario = obtenerUsuarioActual();

    if (usuario) {
      nav.hidden = false;
      if (userInfo) userInfo.hidden = false;
      if (userBadge) userBadge.textContent = '';
      if (userName) userName.textContent = usuario.nombre;
      if (logoutBtn) {
        logoutBtn.replaceWith(logoutBtn.cloneNode(true));
        var nuevoLogoutBtn = document.getElementById('logoutBtn');
        if (nuevoLogoutBtn) {
          nuevoLogoutBtn.addEventListener('click', function (e) {
            e.preventDefault();
            cerrarSesion();
          });
        }
      }
    } else {
      nav.hidden = true;
      if (userInfo) userInfo.hidden = true;
    }

    resaltarPaginaActiva();
  }

  function resaltarPaginaActiva() {
    var paginaActual = window.location.pathname.split('/').pop() || 'index.html';
    var links = document.querySelectorAll('.header__nav-link');

    links.forEach(function (link) {
      link.classList.remove('header__nav-link--active');
      link.removeAttribute('aria-current');

      var href = link.getAttribute('href');
      var paginaLink = href.split('/').pop().split('#')[0];

      if (paginaActual === paginaLink) {
        link.classList.add('header__nav-link--active');
        link.setAttribute('aria-current', 'page');
      }
    });
  }

  async function inicializarAuth() {
    if (sesionActiva() && esPaginaLogin()) {
      window.location.href = 'descarga.html';
      return;
    }

    if (!sesionActiva() && !esPaginaLogin()) {
      return;
    }

    renderizarNavegacion();

    var formularioLogin = document.getElementById('loginForm');
    var toggleContrasena = document.getElementById('passwordToggle');
    var btnCancelar = document.getElementById('cancelBtn');

    if (toggleContrasena) {
      toggleContrasena.addEventListener('click', function () {
        var inputContrasena = document.getElementById('password');
        var estaPresionado = toggleContrasena.getAttribute('aria-pressed') === 'true';
        toggleContrasena.setAttribute('aria-pressed', String(!estaPresionado));
        inputContrasena.type = estaPresionado ? 'password' : 'text';
      });
    }

    if (formularioLogin) {
      formularioLogin.addEventListener('submit', async function (e) {
        e.preventDefault();
        limpiarErroresLogin();

        var usuario = document.getElementById('username').value.trim();
        var contrasena = document.getElementById('password').value;

        var valido = true;

        if (!usuario) {
          mostrarErrorLogin('username', 'El usuario es requerido');
          valido = false;
        }

        if (!contrasena) {
          mostrarErrorLogin('password', 'La contrasena es requerida');
          valido = false;
        }

        if (!valido) return;

        await iniciarSesion(usuario, contrasena);
      });
    }

    if (btnCancelar) {
      btnCancelar.addEventListener('click', function () {
        var inputUsuario = document.getElementById('username');
        var inputContrasena = document.getElementById('password');
        if (inputUsuario) inputUsuario.value = '';
        if (inputContrasena) inputContrasena.value = '';
        limpiarErroresLogin();
      });
    }

    // Configurar chips de demo en página de login
    configurarDemoChips();
  }

  function esPaginaLogin() {
    var pagina = window.location.pathname.split('/').pop() || 'index.html';
    return pagina === 'index.html' || pagina === '' || pagina === '/';
  }

  function mostrarErrorLogin(idCampo, mensaje) {
    var campo = document.getElementById(idCampo);
    var elemError = document.getElementById(idCampo + '-error');
    if (campo) campo.classList.add('form-input--error');
    if (elemError) elemError.textContent = mensaje;
  }

  function limpiarErroresLogin() {
    document.querySelectorAll('.form-error').forEach(function (el) { el.textContent = ''; });
    document.querySelectorAll('.form-input--error, .form-select--error').forEach(function (el) {
      el.classList.remove('form-input--error', 'form-select--error');
    });
  }

  // Configura los chips de demostración en la página de login
  // Permite llenar el formulario con credenciales de prueba al hacer click
  function configurarDemoChips() {
    document.querySelectorAll('.demo-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var usernameInput = document.getElementById('username');
        var passwordInput = document.getElementById('password');
        if (usernameInput) usernameInput.value = chip.dataset.user;
        if (passwordInput) passwordInput.value = chip.dataset.pass;
        if (usernameInput) usernameInput.focus();
        U.mostrarNotificacion('Credenciales cargadas para ' + chip.dataset.user, 'info');
      });
    });
  }

  return {
    obtenerUsuarioActual: obtenerUsuarioActual,
    sesionActiva: sesionActiva,
    iniciarSesion: iniciarSesion,
    cerrarSesion: cerrarSesion,
    requerirAuth: requerirAuth,
    renderizarNavegacion: renderizarNavegacion,
    inicializarAuth: inicializarAuth,
    configurarDemoChips: configurarDemoChips
  };

})();

window.ICE = ICE;

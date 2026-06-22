/* ════════════════════════════════════════════════════════════════
   DinosWiki — Auth Module
   ════════════════════════════════════════════════════════════════ */
'use strict';

const Auth = (() => {
  const TOKEN_KEY = 'dw_token';
  const USER_KEY  = 'dw_user';

  // ── Token/Session ─────────────────────────────────────────────
  function getToken() { return localStorage.getItem(TOKEN_KEY); }
  function getUser()  {
    try { return JSON.parse(localStorage.getItem(USER_KEY)); }
    catch { return null; }
  }
  function isLoggedIn() { return !!getToken(); }

  function setSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  // ── UI State ──────────────────────────────────────────────────
  function updateNavUI() {
    const user = getUser();
    const guestEl = document.getElementById('nav-guest');
    const userEl  = document.getElementById('nav-user');
    const usernameEl = document.getElementById('nav-username');
    const authLinks = document.querySelectorAll('.nav-auth-required');
    const heroRegBtn = document.getElementById('hero-register-btn');

    if (user) {
      guestEl?.classList.add('hidden');
      userEl?.classList.remove('hidden');
      if (usernameEl) usernameEl.textContent = `👤 ${user.username}`;
      authLinks.forEach(l => l.classList.remove('hidden'));
      if (heroRegBtn) heroRegBtn.classList.add('hidden');
    } else {
      guestEl?.classList.remove('hidden');
      userEl?.classList.add('hidden');
      authLinks.forEach(l => l.classList.add('hidden'));
      if (heroRegBtn) heroRegBtn.classList.remove('hidden');
    }
  }

  // ── Modal Management ──────────────────────────────────────────
  let activeModal = null;

  function openModal(name) {
    const overlay = document.getElementById('modal-overlay');
    const all = overlay.querySelectorAll('.modal');
    all.forEach(m => m.classList.add('hidden'));

    const target = document.getElementById(`modal-${name}`);
    if (target) {
      overlay.classList.remove('hidden');
      target.classList.remove('hidden');
      activeModal = name;
      // Focus first input
      setTimeout(() => target.querySelector('input')?.focus(), 100);
    }
  }

  function closeModal() {
    const overlay = document.getElementById('modal-overlay');
    overlay.classList.add('hidden');
    overlay.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
    activeModal = null;
  }

  // ── Form Helpers ──────────────────────────────────────────────
  function setFieldError(fieldId, msg) {
    const el = document.getElementById(`${fieldId}-error`);
    const input = document.getElementById(fieldId);
    if (el) el.textContent = msg || '';
    if (input) input.classList.toggle('error', !!msg);
  }

  function setFormError(formId, msg) {
    const el = document.getElementById(`${formId}-error`);
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  }

  function clearFormErrors(prefix, fields) {
    fields.forEach(f => setFieldError(`${prefix}-${f}`, ''));
    setFormError(prefix, '');
  }

  function setLoading(btnId, loading, text) {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    btn.disabled = loading;
    btn.textContent = loading ? '⌛ Procesando...' : text;
    btn.classList.toggle('btn-loading', loading);
  }

  // ── Password Strength ─────────────────────────────────────────
  function checkPasswordStrength(password) {
    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^a-zA-Z0-9]/.test(password)) score++;

    const colors = ['', '#e74c3c', '#e9b96e', '#e9b96e', '#52b788', '#40916c'];
    const widths = ['0%', '20%', '40%', '60%', '80%', '100%'];
    return { score, color: colors[score], width: widths[score] };
  }

  // ── Login ──────────────────────────────────────────────────────
  async function handleLogin(e) {
    e.preventDefault();
    clearFormErrors('login', ['email', 'password']);

    const email    = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    // Basic validation
    if (!email) { setFieldError('login-email', 'El correo es obligatorio.'); return; }
    if (!password) { setFieldError('login-password', 'La contraseña es obligatoria.'); return; }

    setLoading('login-submit', true, 'Ingresar');

    try {
      const data = await API.auth.login({ email, password });
      setSession(data.token, data.user);
      closeModal();
      updateNavUI();
      Toast.show(`¡Bienvenido de vuelta, ${data.user.username}! 🦕`, 'success');
      window.App?.refreshCurrentView();
    } catch (err) {
      if (err.data?.code === 'EMAIL_NOT_VERIFIED') {
        setFormError('login', err.data.error);
        // Add resend link
        const errEl = document.getElementById('login-error');
        if (errEl) {
          const resend = document.createElement('button');
          resend.className = 'link-btn';
          resend.style.marginTop = '6px';
          resend.style.display = 'block';
          resend.textContent = 'Reenviar correo de verificación';
          resend.onclick = async () => {
            await API.auth.resendVerification(email);
            Toast.show('Correo de verificación reenviado.', 'info');
          };
          errEl.appendChild(resend);
        }
      } else {
        setFormError('login', err.message);
      }
    } finally {
      setLoading('login-submit', false, 'Ingresar');
    }
  }

  // ── Register ───────────────────────────────────────────────────
  async function handleRegister(e) {
    e.preventDefault();
    clearFormErrors('reg', ['username', 'email', 'password']);

    const username = document.getElementById('reg-username').value.trim();
    const email    = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;

    // Validate
    let valid = true;
    if (!username) { setFieldError('reg-username', 'El usuario es obligatorio.'); valid = false; }
    else if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
      setFieldError('reg-username', 'Solo letras, números y guiones bajos (3-30 caracteres).'); valid = false;
    }
    if (!email || !/\S+@\S+\.\S+/.test(email)) { setFieldError('reg-email', 'Correo inválido.'); valid = false; }
    if (!password || password.length < 8) { setFieldError('reg-password', 'Mínimo 8 caracteres.'); valid = false; }
    else if (!/[A-Z]/.test(password)) { setFieldError('reg-password', 'Debe incluir al menos una mayúscula.'); valid = false; }
    else if (!/[0-9]/.test(password)) { setFieldError('reg-password', 'Debe incluir al menos un número.'); valid = false; }

    if (!valid) return;

    setLoading('register-submit', true, 'Crear Cuenta');

    try {
      await API.auth.register({ username, email, password });
      closeModal();
      Toast.show('¡Cuenta creada! Revisa tu correo para verificarla. 📧', 'success', 6000);
      document.getElementById('register-form').reset();
    } catch (err) {
      setFormError('register', err.message);
    } finally {
      setLoading('register-submit', false, 'Crear Cuenta');
    }
  }

  // ── Init ───────────────────────────────────────────────────────
  function init() {
    updateNavUI();

    // Modal triggers
    document.querySelectorAll('[data-modal]').forEach(el => {
      el.addEventListener('click', () => openModal(el.dataset.modal));
    });

    // Modal switch
    document.querySelectorAll('[data-modal-switch]').forEach(el => {
      el.addEventListener('click', () => openModal(el.dataset.modalSwitch));
    });

    // Close modal
    document.getElementById('modal-overlay').addEventListener('click', (e) => {
      if (e.target.id === 'modal-overlay') closeModal();
    });
    document.querySelectorAll('.modal-close').forEach(btn => {
      btn.addEventListener('click', () => {
        closeModal();
        // If verify success was shown, open login
        if (activeModal === 'verify-success') openModal('login');
      });
    });

    // ESC to close
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && activeModal) closeModal();
    });

    // Forms
    document.getElementById('login-form')?.addEventListener('submit', handleLogin);
    document.getElementById('register-form')?.addEventListener('submit', handleRegister);

    // Logout
    document.getElementById('logout-btn')?.addEventListener('click', () => {
      clearSession();
      updateNavUI();
      Toast.show('Sesión cerrada. ¡Hasta luego!', 'info');
      window.App?.navigate('home');
    });

    // Password toggle
    document.querySelectorAll('.toggle-password').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = btn.previousElementSibling;
        input.type = input.type === 'password' ? 'text' : 'password';
        btn.textContent = input.type === 'password' ? '👁' : '🙈';
      });
    });

    // Password strength meter
    document.getElementById('reg-password')?.addEventListener('input', (e) => {
      const container = document.getElementById('password-strength');
      if (!container) return;
      const { score, color, width } = checkPasswordStrength(e.target.value);
      container.innerHTML = `<div class="strength-bar" style="width:${width};background:${color}"></div>`;
    });

    // Forgot password
    document.getElementById('forgot-password-btn')?.addEventListener('click', async () => {
      const email = document.getElementById('login-email').value.trim();
      if (!email) {
        setFieldError('login-email', 'Ingresa tu correo primero.');
        return;
      }
      try {
        await API.auth.forgotPassword(email);
        Toast.show('Si el correo existe, recibirás instrucciones para restablecer tu contraseña.', 'info', 5000);
      } catch (e) {
        Toast.show('Error enviando el correo.', 'error');
      }
    });

    // Check URL params for email verification result
    const params = new URLSearchParams(location.search);
    const verified = params.get('verified');
    const reset = params.get('reset');

    if (verified) {
      history.replaceState({}, '', location.pathname);
      if (verified === 'success') {
        openModal('verify-success');
      } else {
        const msgEl = document.getElementById('verify-invalid-msg');
        if (msgEl) {
          msgEl.textContent = verified === 'expired'
            ? 'El enlace de verificación ha expirado. Solicita uno nuevo.'
            : verified === 'already'
              ? 'Tu cuenta ya estaba verificada.'
              : 'El enlace de verificación es inválido.';
        }
        openModal('verify-invalid');
      }
    }

    if (reset) {
      history.replaceState({}, '', location.pathname);
      // Could open a reset modal here
      Toast.show('Función de reseteo: ingresa el token en la API.', 'info');
    }
  }

  return { init, openModal, closeModal, isLoggedIn, getToken, getUser, updateNavUI, clearSession };
})();

/* ════════════════════════════════════════════════════════════════
   Toast Notifications
   ════════════════════════════════════════════════════════════════ */
const Toast = (() => {
  function show(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toast-container');
    const icons = { success: '✅', error: '❌', info: 'ℹ️' };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${message}</span>`;

    container.appendChild(toast);
    requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add('show')));

    setTimeout(() => {
      toast.classList.remove('show');
      toast.addEventListener('transitionend', () => toast.remove(), { once: true });
    }, duration);
  }
  return { show };
})();

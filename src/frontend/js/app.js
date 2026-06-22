/* ════════════════════════════════════════════════════════════════
   DinosWiki — Main App
   ════════════════════════════════════════════════════════════════ */
'use strict';

const App = (() => {
  // ── State ──────────────────────────────────────────────────────
  let allDinos = [];
  let currentView = 'home';
  let searchDebounceTimer = null;
  let activeFilters = { diet: '', search: '', sort: 'name', order: 'asc' };

  // ── Diet emoji mapper ─────────────────────────────────────────
  const dietLabel = { carnivore: 'Carnívoro', herbivore: 'Herbívoro', omnivore: 'Omnívoro' };
  const dietEmoji = { carnivore: '🥩', herbivore: '🌿', omnivore: '🍄' };

  // Deterministic emoji per dino based on diet
  const dinoEmojis = {
    carnivore: ['🦖', '🦖', '🦖'],
    herbivore: ['🦕', '🦕', '🦕'],
    omnivore:  ['🦴', '🦴', '🦴']
  };

  function getDinoEmoji(dino) {
    const map = {
      'Tyrannosaurus Rex': '🦖',
      'Velociraptor': '🦅',
      'Spinosaurus': '🐉',
      'Allosaurus': '🦖',
      'Pterodactylus': '🦅',
      'Brachiosaurus': '🦕',
      'Diplodocus': '🦕',
      'Stegosaurus': '🛡️',
      'Triceratops': '🦏',
      'Ankylosaurus': '🛡️',
      'Parasaurolophus': '🎺',
      'Pachycephalosaurus': '⛑️'
    };
    return map[dino.name] || (dino.diet === 'carnivore' ? '🦖' : '🦕');
  }

  // ── Navigation ─────────────────────────────────────────────────
  function navigate(view, data = null) {
    // Guard history view
    if (view === 'history' && !Auth.isLoggedIn()) {
      Auth.openModal('login');
      Toast.show('Inicia sesión para ver tu historial.', 'info');
      return;
    }

    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));

    const viewEl = document.getElementById(`view-${view}`);
    if (viewEl) viewEl.classList.add('active');

    const navLink = document.querySelector(`[data-nav="${view}"]`);
    if (navLink) navLink.classList.add('active');

    currentView = view;
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Update URL hash
    location.hash = view === 'home' ? '' : `#${view}`;

    // Load view content
    if (view === 'catalog') loadCatalog();
    if (view === 'history') loadHistory();
    if (view === 'detail' && data) loadDinoDetail(data);
  }

  function refreshCurrentView() {
    if (currentView === 'catalog') loadCatalog();
    if (currentView === 'history') loadHistory();
  }

  // ── Home View ──────────────────────────────────────────────────
  async function loadFeatured() {
    try {
      const data = await API.dinosaurs.list({ sort: 'name', order: 'asc' });
      allDinos = data.dinosaurs;

      // Update stat
      const statEl = document.getElementById('stat-total');
      if (statEl) statEl.textContent = data.total;

      // Show 3 featured cards
      const featured = data.dinosaurs.filter(d => d.diet === 'carnivore').slice(0, 3);
      const grid = document.getElementById('featured-grid');
      if (grid) {
        grid.innerHTML = featured.map(d => renderDinoCard(d)).join('');
        grid.querySelectorAll('.dino-card').forEach((card, i) => {
          card.addEventListener('click', () => navigate('detail', featured[i].id));
        });
      }
    } catch (err) {
      console.error('Error loading featured:', err);
    }
  }

  // ── Catalog View ───────────────────────────────────────────────
  async function loadCatalog() {
    const grid = document.getElementById('catalog-grid');
    if (!grid) return;

    grid.innerHTML = '<div class="dino-skeleton"></div>'.repeat(6);

    try {
      const [sortField, sortOrder] = activeFilters.sort.includes('-')
        ? activeFilters.sort.split('-')
        : [activeFilters.sort, activeFilters.order];

      const data = await API.dinosaurs.list({
        search: activeFilters.search,
        diet: activeFilters.diet,
        sort: sortField,
        order: sortOrder
      });

      allDinos = data.dinosaurs;
      renderCatalogGrid(data.dinosaurs);
    } catch (err) {
      grid.innerHTML = '<p style="color:var(--text-secondary);padding:40px;text-align:center;">Error cargando dinosaurios.</p>';
    }
  }

  function renderCatalogGrid(dinos) {
    const grid = document.getElementById('catalog-grid');
    const empty = document.getElementById('empty-state');
    const countEl = document.getElementById('results-count');

    if (!grid) return;

    if (dinos.length === 0) {
      grid.innerHTML = '';
      empty?.classList.remove('hidden');
      if (countEl) countEl.textContent = '';
      return;
    }

    empty?.classList.add('hidden');
    if (countEl) countEl.textContent = `${dinos.length} ${dinos.length === 1 ? 'dinosaurio' : 'dinosaurios'} encontrados`;

    grid.innerHTML = dinos.map(d => renderDinoCard(d)).join('');
    grid.querySelectorAll('.dino-card').forEach((card, i) => {
      card.addEventListener('click', () => navigate('detail', dinos[i].id));
    });
  }

  function renderDinoCard(dino) {
    const emoji = getDinoEmoji(dino);
    const descShort = dino.description.length > 100 ? dino.description.slice(0, 100) + '...' : dino.description;
    return `
    <article class="dino-card" tabindex="0" role="button" aria-label="Ver detalles de ${dino.name}">
      <div class="dino-card-img">
        <span>${emoji}</span>
        <span class="dino-diet-badge diet-${dino.diet}">${dietEmoji[dino.diet]} ${dietLabel[dino.diet]}</span>
      </div>
      <div class="dino-card-body">
        <h3 class="dino-card-name">${dino.name}</h3>
        <p class="dino-card-sci">${dino.scientific_name}</p>
        <p class="dino-card-period">📅 ${dino.period}</p>
        <p class="dino-card-desc">${descShort}</p>
        <div class="dino-card-stats">
          ${dino.length_m ? `<span class="dino-stat">📏 <strong>${dino.length_m}m</strong></span>` : ''}
          ${dino.weight_kg ? `<span class="dino-stat">⚖️ <strong>${(dino.weight_kg/1000).toFixed(1)}t</strong></span>` : ''}
          ${dino.region ? `<span class="dino-stat">🗺 <strong>${dino.region.split(',')[0]}</strong></span>` : ''}
        </div>
      </div>
    </article>`;
  }

  // ── Detail View ────────────────────────────────────────────────
  async function loadDinoDetail(id) {
    const container = document.getElementById('dino-detail');
    if (!container) return;

    container.innerHTML = `<div style="padding:60px;text-align:center;color:var(--text-secondary)">
      <div style="font-size:40px">⌛</div><p>Cargando...</p>
    </div>`;

    try {
      const token = Auth.getToken();
      const data = await API.dinosaurs.get(id, token);
      const dino = data.dinosaur;
      const emoji = getDinoEmoji(dino);

      container.innerHTML = `
      <div class="detail-hero">
        <div class="detail-img">
          <span style="font-size:100px">${emoji}</span>
        </div>
        <div class="detail-info">
          <span class="detail-badge diet-${dino.diet} dino-diet-badge" style="position:static">
            ${dietEmoji[dino.diet]} ${dietLabel[dino.diet]}
          </span>
          <h1 class="detail-name">${dino.name}</h1>
          <p class="detail-sci">${dino.scientific_name}</p>
          <p class="detail-period">📅 ${dino.period}</p>
          ${dino.region ? `<p class="detail-region">🗺 <span>${dino.region}</span></p>` : ''}
          <p class="detail-desc">${dino.description}</p>
          <div class="detail-stats-grid">
            ${dino.length_m ? `
            <div class="detail-stat-card">
              <span class="detail-stat-value">${dino.length_m}m</span>
              <span class="detail-stat-label">📏 LONGITUD</span>
            </div>` : ''}
            ${dino.weight_kg ? `
            <div class="detail-stat-card">
              <span class="detail-stat-value">${dino.weight_kg >= 1000 ? (dino.weight_kg/1000).toFixed(1) + 't' : dino.weight_kg + 'kg'}</span>
              <span class="detail-stat-label">⚖️ PESO</span>
            </div>` : ''}
            <div class="detail-stat-card">
              <span class="detail-stat-value" style="font-size:16px">${dino.period.split('(')[0].trim()}</span>
              <span class="detail-stat-label">🕰 PERÍODO</span>
            </div>
          </div>
        </div>
      </div>

      ${dino.fun_fact ? `
      <div class="fun-fact-card">
        <h3>💡 DATO CURIOSO</h3>
        <p>${dino.fun_fact}</p>
      </div>` : ''}

      <div style="text-align:center;margin-top:32px;">
        <button class="btn btn-primary" onclick="App.navigate('catalog')">
          ← Ver más dinosaurios
        </button>
      </div>`;

      // Log to history if logged in
      if (Auth.isLoggedIn()) {
        // Already logged by GET /api/dinosaurs/:id with token
      }
    } catch (err) {
      container.innerHTML = `<div style="padding:40px;text-align:center;color:var(--text-secondary)">
        <p>Error cargando el dinosaurio.</p>
        <button class="btn btn-outline" onclick="App.navigate('catalog')">Volver</button>
      </div>`;
    }
  }

  // ── History View ───────────────────────────────────────────────
  async function loadHistory() {
    const list = document.getElementById('history-list');
    const statsEl = document.getElementById('history-stats');
    const actionsEl = document.getElementById('history-actions');
    const emptyEl = document.getElementById('history-empty');

    if (!list) return;

    if (!Auth.isLoggedIn()) {
      Auth.openModal('login');
      return;
    }

    list.innerHTML = `<div style="padding:40px;text-align:center;color:var(--text-secondary)">⌛ Cargando historial...</div>`;

    try {
      const token = Auth.getToken();
      const [histData, statsData] = await Promise.all([
        API.history.list(token, { limit: 100 }),
        API.history.stats(token)
      ]);

      // Stats
      if (statsEl) {
        statsEl.innerHTML = `
        <div class="history-stat-card">
          <span class="history-stat-num">${statsData.totalViews}</span>
          <span class="history-stat-label">VISITAS TOTALES</span>
        </div>
        <div class="history-stat-card">
          <span class="history-stat-num">${statsData.uniqueDinos}</span>
          <span class="history-stat-label">ESPECIES ÚNICAS</span>
        </div>
        ${statsData.topDino ? `
        <div class="history-stat-card">
          <span class="history-stat-num" style="font-size:16px">${statsData.topDino.name}</span>
          <span class="history-stat-label">FAVORITO (${statsData.topDino.views}x)</span>
        </div>` : ''}`;
      }

      // History list
      if (histData.history.length === 0) {
        list.innerHTML = '';
        emptyEl?.classList.remove('hidden');
        if (actionsEl) actionsEl.style.display = 'none';
        return;
      }

      emptyEl?.classList.add('hidden');
      if (actionsEl) actionsEl.style.display = 'flex';

      list.innerHTML = histData.history.map(item => {
        const emoji = getDinoEmoji(item);
        const date = new Date(item.viewed_at * 1000);
        const timeStr = formatRelativeTime(date);
        return `
        <div class="history-item" data-id="${item.id}" data-dino="${item.dinosaur_id}" tabindex="0">
          <div class="history-item-icon">${emoji}</div>
          <div>
            <div class="history-item-name">${item.name}</div>
            <div class="history-item-sci">${item.scientific_name}</div>
          </div>
          <span class="history-item-time">🕐 ${timeStr}</span>
          <button class="history-item-delete" title="Eliminar" data-history-id="${item.id}" onclick="App.deleteHistoryItem(event, ${item.id})">
            🗑
          </button>
        </div>`;
      }).join('');

      list.querySelectorAll('.history-item').forEach(item => {
        item.addEventListener('click', (e) => {
          if (e.target.classList.contains('history-item-delete')) return;
          navigate('detail', parseInt(item.dataset.dino));
        });
      });

    } catch (err) {
      list.innerHTML = '<p style="padding:20px;color:var(--text-secondary)">Error cargando el historial.</p>';
    }
  }

  async function deleteHistoryItem(e, historyId) {
    e.stopPropagation();
    const token = Auth.getToken();
    try {
      await API.history.remove(token, historyId);
      Toast.show('Registro eliminado.', 'info');
      loadHistory();
    } catch (err) {
      Toast.show('Error eliminando el registro.', 'error');
    }
  }

  async function clearHistory() {
    if (!confirm('¿Estás seguro de que quieres eliminar todo tu historial?')) return;
    const token = Auth.getToken();
    try {
      await API.history.clear(token);
      Toast.show('Historial eliminado.', 'success');
      loadHistory();
    } catch (err) {
      Toast.show('Error limpiando el historial.', 'error');
    }
  }

  // ── Helpers ────────────────────────────────────────────────────
  function formatRelativeTime(date) {
    const now = Date.now();
    const diff = now - date.getTime();
    const mins = Math.floor(diff / 60000);
    const hrs  = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (mins < 1) return 'Ahora mismo';
    if (mins < 60) return `Hace ${mins} min`;
    if (hrs < 24) return `Hace ${hrs}h`;
    if (days < 7) return `Hace ${days} días`;
    return date.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
  }

  // ── Filters ────────────────────────────────────────────────────
  function initFilters() {
    // Search
    document.getElementById('search-input')?.addEventListener('input', (e) => {
      const val = e.target.value;
      document.getElementById('search-clear')?.classList.toggle('hidden', !val);
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(() => {
        activeFilters.search = val;
        loadCatalog();
      }, 350);
    });

    document.getElementById('search-clear')?.addEventListener('click', () => {
      const input = document.getElementById('search-input');
      if (input) { input.value = ''; input.focus(); }
      document.getElementById('search-clear')?.classList.add('hidden');
      activeFilters.search = '';
      loadCatalog();
    });

    // Diet chips
    document.querySelectorAll('.chip[data-diet]').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.chip[data-diet]').forEach(c => c.classList.remove('chip-active'));
        chip.classList.add('chip-active');
        activeFilters.diet = chip.dataset.diet;
        loadCatalog();
      });
    });

    // Sort
    document.getElementById('sort-select')?.addEventListener('change', (e) => {
      activeFilters.sort = e.target.value;
      loadCatalog();
    });

    // Clear filters btn
    document.getElementById('clear-filters-btn')?.addEventListener('click', () => {
      activeFilters = { diet: '', search: '', sort: 'name', order: 'asc' };
      const searchInput = document.getElementById('search-input');
      if (searchInput) searchInput.value = '';
      document.getElementById('search-clear')?.classList.add('hidden');
      document.querySelectorAll('.chip[data-diet]').forEach(c => c.classList.remove('chip-active'));
      document.querySelector('.chip[data-diet=""]')?.classList.add('chip-active');
      const sortSelect = document.getElementById('sort-select');
      if (sortSelect) sortSelect.value = 'name-asc';
      loadCatalog();
    });
  }

  // ── Navbar scroll effect ───────────────────────────────────────
  function initNavbar() {
    const navbar = document.getElementById('navbar');
    window.addEventListener('scroll', () => {
      navbar?.classList.toggle('scrolled', window.scrollY > 10);
    }, { passive: true });

    // Mobile hamburger
    document.getElementById('hamburger')?.addEventListener('click', () => {
      document.getElementById('nav-links')?.classList.toggle('mobile-open');
    });

    // Nav links
    document.querySelectorAll('[data-nav]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        navigate(el.dataset.nav);
        document.getElementById('nav-links')?.classList.remove('mobile-open');
      });
    });
  }

  // ── History actions ────────────────────────────────────────────
  function initHistoryActions() {
    document.getElementById('clear-history-btn')?.addEventListener('click', clearHistory);
  }

  // ── Timeline filters ───────────────────────────────────────────
  function initTimeline() {
    document.querySelectorAll('.timeline-item').forEach(item => {
      item.addEventListener('click', () => {
        const period = item.dataset.period;
        navigate('catalog');
        setTimeout(() => {
          activeFilters.search = period;
          const input = document.getElementById('search-input');
          if (input) {
            input.value = period;
            document.getElementById('search-clear')?.classList.remove('hidden');
          }
          loadCatalog();
        }, 100);
      });
    });
  }

  // ── PWA ───────────────────────────────────────────────────────
  function initPWA() {
    let deferredPrompt = null;

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      const prompt = document.getElementById('install-prompt');
      if (prompt) {
        prompt.classList.remove('hidden');
        document.getElementById('install-accept')?.addEventListener('click', async () => {
          prompt.classList.add('hidden');
          deferredPrompt.prompt();
          const { outcome } = await deferredPrompt.userChoice;
          if (outcome === 'accepted') Toast.show('¡DinosWiki instalada! 🦕', 'success');
          deferredPrompt = null;
        });
        document.getElementById('install-dismiss')?.addEventListener('click', () => {
          prompt.classList.add('hidden');
        });
      }
    });

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
          .then(() => console.log('[SW] Service Worker registrado'))
          .catch(e => console.warn('[SW] Error:', e));
      });
    }
  }

  // ── Route from hash ───────────────────────────────────────────
  function routeFromHash() {
    const hash = location.hash.replace('#', '');
    const views = ['home', 'catalog', 'history'];
    if (views.includes(hash)) navigate(hash);
    else navigate('home');
  }

  // ── Init ───────────────────────────────────────────────────────
  async function init() {
    initNavbar();
    initFilters();
    initHistoryActions();
    initTimeline();
    initPWA();
    Auth.init();

    // Load featured dinos for home
    loadFeatured();

    // Route
    routeFromHash();
    window.addEventListener('hashchange', routeFromHash);

    // Hide loader
    setTimeout(() => {
      document.getElementById('page-loader')?.classList.add('fade-out');
    }, 1000);
  }

  // Public API
  return { init, navigate, refreshCurrentView, deleteHistoryItem, clearHistory };
})();

// ── Bootstrap ──────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', App.init);
window.App = App;

/**
 * AI Student Performance Predictor
 * script.js — shared utility functions
 */

/* ── Navbar scroll effect ────────────────────────────────── */
(function () {
  const navbar = document.querySelector('.navbar');
  if (!navbar) return;
  const onScroll = () => navbar.classList.toggle('scrolled', window.scrollY > 20);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();

/* ── Hamburger / Mobile Nav ──────────────────────────────── */
(function () {
  const hamburger = document.querySelector('.hamburger');
  const mobileNav = document.querySelector('.mobile-nav');
  if (!hamburger || !mobileNav) return;
  hamburger.addEventListener('click', () => {
    hamburger.classList.toggle('open');
    mobileNav.classList.toggle('open');
    document.body.style.overflow = mobileNav.classList.contains('open') ? 'hidden' : '';
  });
  // close when link clicked
  mobileNav.querySelectorAll('a, .mobile-nav-link').forEach(el => {
    el.addEventListener('click', () => {
      hamburger.classList.remove('open');
      mobileNav.classList.remove('open');
      document.body.style.overflow = '';
    });
  });
})();

/* ── Smooth Scroll ───────────────────────────────────────── */
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const target = document.querySelector(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

/* ── Intersection Observer — animate on scroll ───────────── */
(function () {
  if (!('IntersectionObserver' in window)) return;
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        en.target.style.animationPlayState = 'running';
        obs.unobserve(en.target);
      }
    });
  }, { threshold: 0.15 });

  document.querySelectorAll('.animate-fadeup').forEach(el => {
    el.style.animationPlayState = 'paused';
    obs.observe(el);
  });
})();

/* ── Counter Animation ───────────────────────────────────── */
function animateCounter(el) {
  const target = parseInt(el.dataset.target || el.textContent.replace(/\D/g, ''), 10);
  const suffix = el.dataset.suffix || '';
  const duration = 2000;
  const start = performance.now();
  const update = (ts) => {
    const elapsed = ts - start;
    const progress = Math.min(elapsed / duration, 1);
    const ease = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.floor(ease * target).toLocaleString() + suffix;
    if (progress < 1) requestAnimationFrame(update);
  };
  requestAnimationFrame(update);
}

(function () {
  const counters = document.querySelectorAll('.sc-num[data-target]');
  if (!counters.length) return;
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (en.isIntersecting) { animateCounter(en.target); obs.unobserve(en.target); }
    });
  }, { threshold: 0.5 });
  counters.forEach(c => obs.observe(c));
})();

/* ── Toast Notifications ────────────────────────────────── */
function showToast(message, type = 'info', duration = 4000) {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || icons.info}</span>
    <span class="toast-msg">${message}</span>
    <button class="toast-close" onclick="this.parentElement.remove()">✕</button>`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), duration);
}

/* ── Auth Form Validation ───────────────────────────────── */
function validateForm(formId) {
  const form = document.getElementById(formId);
  if (!form) return false;
  let valid = true;

  form.querySelectorAll('input[required], select[required]').forEach(input => {
    const errEl = input.closest('.form-group')?.querySelector('.form-error');
    if (!input.value.trim()) {
      input.classList.add('error');
      if (errEl) { errEl.textContent = 'This field is required.'; errEl.classList.add('show'); }
      valid = false;
    } else if (input.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value)) {
      input.classList.add('error');
      if (errEl) { errEl.textContent = 'Enter a valid email address.'; errEl.classList.add('show'); }
      valid = false;
    } else {
      input.classList.remove('error');
      if (errEl) errEl.classList.remove('show');
    }
  });

  // Password match
  const pw1 = form.querySelector('input[name="password"]');
  const pw2 = form.querySelector('input[name="confirm_password"]');
  if (pw1 && pw2 && pw1.value !== pw2.value) {
    pw2.classList.add('error');
    const errEl = pw2.closest('.form-group')?.querySelector('.form-error');
    if (errEl) { errEl.textContent = 'Passwords do not match.'; errEl.classList.add('show'); }
    valid = false;
  }

  return valid;
}

/* ── Password Toggle ─────────────────────────────────────── */
document.querySelectorAll('.input-toggle[data-for]').forEach(btn => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.for);
    if (!input) return;
    const isText = input.type === 'text';
    input.type = isText ? 'password' : 'text';
    btn.textContent = isText ? '👁' : '🙈';
  });
});

/* ── Mobile Sidebar (dashboards) ──────────────────── */
(function () {
  function initSidebar() {
    const toggleBtn = document.querySelector('.mobile-sidebar-btn');
    const sidebar   = document.getElementById('sidebar');
    const overlay   = document.getElementById('sidebarOverlay');
    if (!sidebar) return;

    function openSidebar() {
      sidebar.classList.add('open');
      overlay && overlay.classList.add('show');
      document.body.style.overflow = 'hidden';
    }
    function closeSidebar() {
      sidebar.classList.remove('open');
      overlay && overlay.classList.remove('show');
      document.body.style.overflow = '';
    }

    // Hamburger button click / tap
    if (toggleBtn) {
      toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        sidebar.classList.contains('open') ? closeSidebar() : openSidebar();
      });
    }

    // Click / tap on the overlay closes the sidebar
    if (overlay) {
      overlay.addEventListener('click', closeSidebar);
    }

    // Close sidebar when a nav item is tapped on small screens
    sidebar.querySelectorAll('.sidebar-item').forEach(item => {
      item.addEventListener('click', () => {
        if (window.innerWidth <= 1024) closeSidebar();
      });
    });
  }

  // Run immediately if DOM is already ready, otherwise wait
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSidebar);
  } else {
    initSidebar();
  }
})();

/* ── Active nav link highlight ──────────────────────────── */
(function () {
  const currentPage = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-link, .mobile-nav-link').forEach(link => {
    if (link.getAttribute('href') === currentPage) link.classList.add('active');
  });
})();
/* ── Profile Dropdown Toggle ──────────────────────────────── */
(function () {
  document.addEventListener('click', e => {
    // 1. Is there a click on the avatar toggle?
    const avatarBtn = e.target.closest('.profile-menu-container .session-avatar-el');
    if (avatarBtn) {
      const container = avatarBtn.closest('.profile-menu-container');
      const dropdown = container.querySelector('.profile-dropdown');
      
      // Close other dropdowns if any (though usually only one exists)
      document.querySelectorAll('.profile-dropdown.show').forEach(d => {
        if (d !== dropdown) d.classList.remove('show');
      });
      
      if (dropdown) dropdown.classList.toggle('show');
      return;
    }

    // 2. Click outside? Close open dropdowns.
    if (!e.target.closest('.profile-dropdown')) {
      document.querySelectorAll('.profile-dropdown.show').forEach(d => d.classList.remove('show'));
    }
  });
})();

/* ── Theme Toggle Logic (Light/Dark Mode) ────────────────── */
(function initTheme() {
  const savedTheme = localStorage.getItem('theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  
  // Update all toggle button icons after DOM is ready
  function updateThemeButtons(theme) {
    const icon = theme === 'dark' ? '☀️' : '🌙';
    document.querySelectorAll('#themeToggleBtn, .theme-toggle-btn').forEach(btn => {
      btn.textContent = icon;
      btn.title = theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    updateThemeButtons(savedTheme);
    updateChartDefaults(savedTheme);
  });
})();

window.toggleTheme = function() {
  const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
  const newTheme = currentTheme === 'light' ? 'dark' : 'light';
  
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('theme', newTheme);
  
  const icon = newTheme === 'dark' ? '☀️' : '🌙';
  document.querySelectorAll('#themeToggleBtn, .theme-toggle-btn').forEach(btn => {
    btn.textContent = icon;
    btn.title = newTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
  });
  
  updateChartDefaults(newTheme);
  window.dispatchEvent(new CustomEvent('themeChanged', { detail: newTheme }));
};

function updateChartDefaults(theme) {
  if (typeof Chart === 'undefined') return;
  const isDark = theme === 'dark';
  const textColor  = isDark ? '#8b949e' : '#64748b';
  const gridColor  = isDark ? '#30363d' : '#e2e8f0';
  
  Chart.defaults.color = textColor;
  Chart.defaults.scale.grid.color = gridColor;
  Chart.defaults.plugins.legend.labels.color = textColor;
}

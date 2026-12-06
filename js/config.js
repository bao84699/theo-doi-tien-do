/**
 * Cấu hình ứng dụng Nhóm 5 — Không lưu Passcode thật trong mã nguồn Frontend.
 * Khi đã triển khai Code.gs, dán URL Web App vào APPS_SCRIPT_URL bên dưới
 * hoặc cấu hình trực tiếp trên giao diện (nút "Cấu hình Backend").
 */
window.AppConfig = (function () {
  var DEFAULT_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxdeXRWVfrP_nu0stCJeuHBxve0_dWAAfBTlx-bUkf_pIuiU42xu-E6Rax5Sw6vJ8b1/exec';
  var STORAGE_API_KEY = 'nhom5_apps_script_url';
  var SESSION_KEY = 'nhom5_session';

  var WEEKS = [];
  for (var i = 1; i <= 12; i++) {
    WEEKS.push('Tuần ' + i);
  }

  var DEFAULT_MENTEES = [
    { hoTen: 'Lê Việt Hoàng',        vaiTro: 'Nhóm trưởng' },
    { hoTen: 'Nguyễn Chí Thanh',     vaiTro: 'Thành viên' },
    { hoTen: 'Bùi Đăng Khôi',        vaiTro: 'Thành viên' },
    { hoTen: 'Trương Trọng Hoàng Tú', vaiTro: 'Thành viên' }
  ];

  // Đọc URL từ ?api= hoặc ?sheet= nếu được chia sẻ qua link
  function readUrlFromQuery() {
    try {
      var params = new URLSearchParams(window.location.search);
      var fromParam = params.get('api') || params.get('sheet');
      if (fromParam && /^https:\/\/script\.google\.com\/macros\/s\//.test(fromParam.trim())) {
        localStorage.setItem(STORAGE_API_KEY, fromParam.trim());
        if (window.history && window.history.replaceState) {
          params.delete('api');
          params.delete('sheet');
          var cleanUrl = window.location.pathname + (params.toString() ? '?' + params.toString() : '');
          window.history.replaceState({}, document.title, cleanUrl);
        }
        return fromParam.trim();
      }
    } catch (e) {}
    return '';
  }

  function getApiUrl() {
    var q = readUrlFromQuery();
    if (q) return q;
    try {
      var saved = localStorage.getItem(STORAGE_API_KEY);
      if (saved && saved.trim()) return saved.trim();
    } catch (e) {}
    return DEFAULT_APPS_SCRIPT_URL.trim();
  }

  function setApiUrl(url) {
    var clean = String(url || '').trim();
    try {
      if (clean) {
        localStorage.setItem(STORAGE_API_KEY, clean);
      } else {
        localStorage.removeItem(STORAGE_API_KEY);
      }
    } catch (e) {}
    return clean;
  }

  function isLiveMode() {
    return Boolean(getApiUrl());
  }

  function getInitials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'N5';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeHref(url) {
    var s = String(url || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    return 'https://' + s;
  }

  return {
    SESSION_KEY: SESSION_KEY,
    WEEKS: WEEKS,
    DEFAULT_MENTEES: DEFAULT_MENTEES,
    getApiUrl: getApiUrl,
    setApiUrl: setApiUrl,
    isLiveMode: isLiveMode,
    getInitials: getInitials,
    escapeHtml: escapeHtml,
    safeHref: safeHref
  };
})();

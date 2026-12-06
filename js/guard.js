/**
 * Lớp chặn DevTools phía trình duyệt (chỉ ngăn người dùng phổ thông, KHÔNG thay thế bảo mật server).
 * Passcode luôn được kiểm tra ở Google Apps Script.
 */
(function () {
  'use strict';

  function isEditable(el) {
    return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
  }

  // 1. Chặn phím tắt mở DevTools / xem nguồn / lưu trang
  document.addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase();
    var ctrl = e.ctrlKey || e.metaKey;
    var block =
      e.key === 'F12' ||
      (ctrl && e.shiftKey && (k === 'i' || k === 'j' || k === 'c' || k === 'k')) ||
      (e.metaKey && e.altKey && (k === 'i' || k === 'j' || k === 'c' || k === 'u')) ||
      (ctrl && (k === 'u' || k === 's'));
    if (block) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
  }, true);

  // 2. Chặn chuột phải (vẫn cho phép trong ô nhập liệu)
  document.addEventListener('contextmenu', function (e) {
    if (!isEditable(e.target)) e.preventDefault();
  }, true);

  // 3. Chặn kéo ảnh
  document.addEventListener('dragstart', function (e) {
    if (e.target && e.target.tagName === 'IMG') e.preventDefault();
  }, true);

  // 4. Phát hiện DevTools đang mở -> che nội dung
  var overlay = null;
  function showOverlay() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0D234B;color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;font-family:system-ui,sans-serif;font-size:18px;line-height:1.6';
    overlay.innerHTML = '<div><div style="font-size:42px;margin-bottom:10px">🔒</div><strong>Vui lòng đóng công cụ dành cho nhà phát triển (DevTools)</strong><br>để tiếp tục sử dụng trang.</div>';
    document.body.appendChild(overlay);
  }
  function hideOverlay() {
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null;
  }

  function sizeCheck() {
    var wDiff = window.outerWidth - window.innerWidth;
    var hDiff = window.outerHeight - window.innerHeight;
    return wDiff > 160 || hDiff > 200;
  }

  function debuggerCheck() {
    var t0 = performance.now();
    // eslint-disable-next-line no-debugger
    debugger;
    return performance.now() - t0 > 100;
  }

  function tick() {
    if (sizeCheck() || debuggerCheck()) showOverlay();
    else hideOverlay();
  }
  setInterval(tick, 1000);
  window.addEventListener('resize', tick);

  // 5. Tắt console.* để hạn chế dò log
  ['log', 'info', 'warn', 'debug', 'table', 'dir', 'trace'].forEach(function (m) {
    try { console[m] = function () {}; } catch (e) {}
  });
})();

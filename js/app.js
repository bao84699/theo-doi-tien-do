/**
 * Điều phối chính của ứng dụng Nhóm 5 (Routing theo vai trò, Dock navigation, Modals & Toast).
 */
window.AppMain = (function () {
  var activeSession = null;

  function showToast(msg, type) {
    var stack = document.getElementById('toastStack');
    if (!stack) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3600);
  }

  function updateConnectionIndicators() {
    var live = window.AppConfig.isLiveMode();
    var authDot = document.getElementById('authConnDot');
    var authLabel = document.getElementById('authConnLabel');
    var wsDot = document.getElementById('wsConnDot');
    var wsText = document.getElementById('wsConnText');

    if (authDot) authDot.classList.toggle('live', live);
    if (wsDot) wsDot.classList.toggle('live', live);
    if (authLabel) authLabel.textContent = live ? 'Đã kết nối Google Sheet' : 'Chưa kết nối';
    if (wsText) wsText.textContent = live ? 'Sheet Live' : 'Chưa kết nối';
  }

  var NAV_LABELS = { secMentorOverview: 'Tổng quan', secMentorReview: 'Chấm điểm', secMentorCharts: 'Biểu đồ', secMentorSynthesis: 'Xuất báo cáo' };

  function addNavLabels(dock) {
    dock.querySelectorAll('.dock-btn').forEach(function (b) {
      if (b.querySelector('.dock-label')) return;
      var t = NAV_LABELS[b.getAttribute('data-dock-target')] || 'Nhật ký của tôi';
      var s = document.createElement('span');
      s.className = 'dock-label';
      s.textContent = t;
      b.appendChild(s);
    });
  }

  function buildDockNav(isMentor, alertCount) {
    var dock = document.getElementById('dockNav');
    if (!dock) return;

    if (!isMentor) {
      dock.innerHTML =
        '<button type="button" class="dock-btn active" title="Nhật ký tuần của tôi">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>' +
        '</button>';
      addNavLabels(dock);
      return;
    }

    var badge = alertCount > 0 ? '<span class="dock-badge">' + alertCount + '</span>' : '';
    dock.innerHTML =
      '<button type="button" class="dock-btn active" data-dock-target="secMentorOverview" title="Tổng quan & Thành viên">' +
        badge +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>' +
      '</button>' +
      '<button type="button" class="dock-btn" data-dock-target="secMentorReview" title="Xem chi tiết & Chấm điểm">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>' +
      '</button>' +
      '<button type="button" class="dock-btn" data-dock-target="secMentorCharts" title="Biểu đồ thống kê">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>' +
      '</button>' +
      '<button type="button" class="dock-btn" data-dock-target="secMentorSynthesis" title="Tổng hợp & Xuất .docx">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M12 18v-6"/><path d="M9 15l3 3 3-3"/></svg>' +
      '</button>';

    addNavLabels(dock);
    dock.querySelectorAll('[data-dock-target]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        dock.querySelectorAll('.dock-btn').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        window.MentorView.scrollToSection(btn.getAttribute('data-dock-target'));
      });
    });
  }

  function enterWorkspace(session, authResponse) {
    activeSession = session;
    var viewAuth = document.getElementById('viewAuth');
    var viewWs = document.getElementById('viewWorkspace');
    var menteeEl = document.getElementById('menteeContainer');
    var mentorEl = document.getElementById('mentorContainer');
    var headerExport = document.getElementById('btnHeaderExport');

    if (viewAuth) viewAuth.hidden = true;
    if (viewWs) viewWs.hidden = false;

    var isMentor = session.vaiTro === 'Mentor';
    document.getElementById('wsGreetingTitle').textContent = 'Xin chào, ' + session.hoTen;
    document.getElementById('wsGreetingSub').textContent = isMentor
      ? 'Dashboard Giám sát Tiến độ, Chấm điểm & Xuất Báo cáo — Nhóm 5'
      : 'Trang Viết Nhật ký Dự án Tuần (' + session.vaiTro + ') — Nhóm 5';
    document.getElementById('userAvatar').textContent = window.AppConfig.getInitials(session.hoTen);
    document.getElementById('userChipName').textContent = session.hoTen;
    document.getElementById('userChipRole').textContent = session.vaiTro;

    if (headerExport) headerExport.hidden = !isMentor;
    buildDockNav(isMentor, 0);

    if (isMentor) {
      menteeEl.hidden = true;
      mentorEl.hidden = false;
      window.MentorView.mount(session, showToast, function (alertCount) {
        buildDockNav(true, alertCount);
      });
    } else {
      mentorEl.hidden = true;
      menteeEl.hidden = false;
      window.MenteeView.mount(session, authResponse, showToast);
    }
  }

  function showAuthScreen() {
    activeSession = null;
    document.getElementById('viewWorkspace').hidden = true;
    document.getElementById('viewAuth').hidden = false;
    window.AppAuth.refreshDemoPanel();
  }

  function bindGlobalModals() {
    var modalSettings = document.getElementById('modalSettings');
    var inpUrl = document.getElementById('inputApiUrl');
    var testRes = document.getElementById('connTestResult');

    function openSettings() {
      inpUrl.value = window.AppConfig.getApiUrl();
      testRes.hidden = true;
      modalSettings.hidden = false;
    }

    function closeSettings() {
      modalSettings.hidden = true;
    }

    var btnAuthSettings = document.getElementById('btnOpenSettingsAuth');
    if (btnAuthSettings) btnAuthSettings.addEventListener('click', openSettings);
    document.getElementById('btnDockSettings').addEventListener('click', openSettings);
    document.getElementById('btnConnBadge').addEventListener('click', openSettings);
    document.getElementById('btnCloseSettings').addEventListener('click', closeSettings);

    document.getElementById('btnTestConn').addEventListener('click', async function () {
      testRes.hidden = false;
      testRes.className = 'conn-test-result';
      testRes.textContent = 'Đang kiểm tra kết nối đến Google Apps Script...';
      try {
        var res = await window.AppApi.pingUrl(inpUrl.value);
        testRes.className = 'conn-test-result ok';
        testRes.textContent = 'Kết nối thành công! Sheet: "' + (res.spreadsheet || 'Nhom 5') + '" · ' + (res.time || '');
      } catch (err) {
        testRes.className = 'conn-test-result err';
        testRes.textContent = err.message || 'Kết nối thất bại.';
      }
    });

    document.getElementById('btnSaveApiUrl').addEventListener('click', function () {
      var val = inpUrl.value.trim();
      window.AppConfig.setApiUrl(val);
      updateConnectionIndicators();
      window.AppAuth.logout();
      closeSettings();
      showToast(val ? 'Đã lưu URL Google Apps Script. Vui lòng đăng nhập lại bằng Passcode.' : 'Đã xóa URL kết nối.', 'success');
    });

    // Reminder Modal
    var modalRem = document.getElementById('modalReminder');
    document.getElementById('btnCloseReminder').addEventListener('click', function () { modalRem.hidden = true; });
    document.getElementById('btnCloseReminder2').addEventListener('click', function () { modalRem.hidden = true; });
    document.getElementById('btnCopyReminderConfirm').addEventListener('click', function () {
      var ta = document.getElementById('reminderTextarea');
      if (!ta) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(function () {
          showToast('Đã copy tin nhắn nhắc nộp vào clipboard!', 'success');
          modalRem.hidden = true;
        }).catch(function () {
          ta.select();
          document.execCommand('copy');
          showToast('Đã copy tin nhắn nhắc nộp!', 'success');
          modalRem.hidden = true;
        });
      } else {
        ta.select();
        document.execCommand('copy');
        showToast('Đã copy tin nhắn nhắc nộp!', 'success');
        modalRem.hidden = true;
      }
    });

    // Topbar refresh, export, logout
    document.getElementById('btnRefreshData').addEventListener('click', function () {
      if (!activeSession) return;
      if (activeSession.vaiTro === 'Mentor') window.MentorView.refresh();
      else window.MenteeView.refresh();
    });

    document.getElementById('btnHeaderExport').addEventListener('click', function () {
      window.MentorView.exportDocx();
    });

    document.getElementById('btnLogout').addEventListener('click', function () {
      window.AppAuth.logout();
    });

    document.getElementById('btnLogoutMobile').addEventListener('click', function () {
      window.AppAuth.logout();
    });
  }

  function boot() {
    updateConnectionIndicators();
    bindGlobalModals();

    window.AppAuth.init({
      onAuthenticated: function (session, authResponse) {
        enterWorkspace(session, authResponse);
        showToast('Đăng nhập thành công: ' + session.hoTen, 'success');
      },
      onLoggedOut: function () {
        showAuthScreen();
      }
    });

    // Khôi phục phiên nếu còn trong sessionStorage
    var existing = window.AppAuth.getSession();
    if (existing) {
      var curMode = window.AppConfig.isLiveMode() ? 'live' : 'demo';
      if (existing.mode === curMode) {
        enterWorkspace(existing, null);
      } else {
        window.AppAuth.logout();
      }
    }
  }

  document.addEventListener('DOMContentLoaded', boot);

  return {
    showToast: showToast
  };
})();

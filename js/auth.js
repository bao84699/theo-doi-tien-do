/**
 * Quản lý xác thực Passcode 6 số (6 ô nhập rời rạc, auto-focus, Backspace, Paste)
 * và lưu trữ phiên làm việc trong sessionStorage.
 */
window.AppAuth = (function () {
  var otpInputs = [];
  var onAuthenticatedCb = null;
  var onLoggedOutCb = null;

  function getSession() {
    try {
      var raw = sessionStorage.getItem(window.AppConfig.SESSION_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && parsed.passcode && parsed.hoTen && parsed.vaiTro) {
        return parsed;
      }
    } catch (e) {}
    return null;
  }

  function saveSession(sessionObj) {
    sessionStorage.setItem(window.AppConfig.SESSION_KEY, JSON.stringify(sessionObj));
  }

  function clearSession() {
    sessionStorage.removeItem(window.AppConfig.SESSION_KEY);
  }

  function readOtpValue() {
    return otpInputs.map(function (el) { return el.value.trim(); }).join('');
  }

  function fillOtpDigits(digits) {
    var clean = String(digits || '').replace(/\D/g, '').slice(0, 6);
    otpInputs.forEach(function (inp, i) {
      inp.value = clean[i] || '';
      inp.classList.toggle('filled', Boolean(inp.value));
    });
    var nextIdx = Math.min(clean.length, 5);
    if (otpInputs[nextIdx]) otpInputs[nextIdx].focus();
  }

  function clearOtp() {
    otpInputs.forEach(function (inp) {
      inp.value = '';
      inp.classList.remove('filled');
    });
    hideError();
    if (otpInputs[0]) otpInputs[0].focus();
  }

  function showError(msg) {
    var errEl = document.getElementById('authError');
    var group = document.querySelector('.otp-group');
    if (errEl) {
      errEl.textContent = msg;
      errEl.hidden = false;
    }
    if (group) {
      group.classList.remove('shake');
      void group.offsetWidth;
      group.classList.add('shake');
    }
  }

  function hideError() {
    var errEl = document.getElementById('authError');
    if (errEl) {
      errEl.hidden = true;
      errEl.textContent = '';
    }
  }

  async function submitPasscode(overrideCode) {
    var code = overrideCode || readOtpValue();
    if (!/^\d{6}$/.test(code)) {
      showError('Vui lòng nhập đủ 6 chữ số Passcode.');
      return;
    }

    hideError();
    var btn = document.getElementById('btnVerifyPasscode');
    var label = btn ? btn.querySelector('.btn-label') : null;
    if (btn) btn.disabled = true;
    if (label) label.textContent = 'Đang xác thực...';

    try {
      var res = await window.AppApi.verifyPasscode(code);
      var sessionObj = {
        passcode: code,
        hoTen: res.user.hoTen,
        vaiTro: res.user.vaiTro,
        mode: window.AppConfig.isLiveMode() ? 'live' : 'demo',
        loginAt: new Date().toISOString()
      };
      saveSession(sessionObj);
      clearOtp();
      if (onAuthenticatedCb) {
        onAuthenticatedCb(sessionObj, res);
      }
    } catch (err) {
      showError(err.message || 'Xác thực thất bại.');
    } finally {
      if (btn) btn.disabled = false;
      if (label) label.textContent = 'Xác nhận & Đăng nhập';
    }
  }

  function bindOtpEvents() {
    otpInputs = Array.prototype.slice.call(document.querySelectorAll('.otp-input'));

    otpInputs.forEach(function (input, idx) {
      input.addEventListener('input', function (e) {
        hideError();
        var raw = String(input.value || '').replace(/\D/g, '');
        if (raw.length > 1) {
          // Trường hợp trình duyệt/bộ gõ hoặc mobile autofill chèn nhiều số vào 1 ô
          fillOtpDigits(raw);
          return;
        }
        input.value = raw;
        input.classList.toggle('filled', Boolean(raw));
        if (raw && idx < otpInputs.length - 1) {
          otpInputs[idx + 1].focus();
          otpInputs[idx + 1].select();
        }
      });

      input.addEventListener('keydown', function (e) {
        if (e.key === 'Backspace') {
          if (input.value) {
            input.value = '';
            input.classList.remove('filled');
          } else if (idx > 0) {
            otpInputs[idx - 1].value = '';
            otpInputs[idx - 1].classList.remove('filled');
            otpInputs[idx - 1].focus();
          }
          e.preventDefault();
          return;
        }
        if (e.key === 'ArrowLeft' && idx > 0) {
          otpInputs[idx - 1].focus();
          e.preventDefault();
        } else if (e.key === 'ArrowRight' && idx < otpInputs.length - 1) {
          otpInputs[idx + 1].focus();
          e.preventDefault();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          submitPasscode();
        }
      });

      input.addEventListener('paste', function (e) {
        e.preventDefault();
        var text = (e.clipboardData || window.clipboardData).getData('text');
        var digits = String(text || '').replace(/\D/g, '');
        if (!digits) return;
        // Nếu dán từ ô đầu hoặc dán nguyên 6 số ở bất kỳ ô nào
        if (digits.length >= 6 || idx === 0) {
          fillOtpDigits(digits);
        } else {
          var pos = idx;
          for (var k = 0; k < digits.length && pos < 6; k++, pos++) {
            otpInputs[pos].value = digits[k];
            otpInputs[pos].classList.add('filled');
          }
          otpInputs[Math.min(pos, 5)].focus();
        }
      });

      input.addEventListener('focus', function () {
        input.select();
      });
    });

    var form = document.getElementById('passcodeForm');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        submitPasscode();
      });
    }

    var clearBtn = document.getElementById('btnClearOtp');
    if (clearBtn) {
      clearBtn.addEventListener('click', clearOtp);
    }
  }

  function logout() {
    clearSession();
    clearOtp();
    if (onLoggedOutCb) onLoggedOutCb();
  }

  function init(opts) {
    onAuthenticatedCb = opts.onAuthenticated;
    onLoggedOutCb = opts.onLoggedOut;
    var mascotSlot = document.getElementById('authMascotSlot');
    if (mascotSlot) mascotSlot.innerHTML = window.AppMascots.waveBot();
    var momoSlot = document.getElementById('authMomoSlot');
    if (momoSlot) momoSlot.innerHTML = window.AppMascots.momo();
    bindOtpEvents();
  }

  return {
    init: init,
    getSession: getSession,
    logout: logout,
    refreshDemoPanel: function () {}
  };
})();

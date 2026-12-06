/**
 * Trang Viết & Gửi Nhật ký Tuần (Dành riêng cho 4 Mentee).
 * Đảm bảo riêng tư tuyệt đối: Chỉ đọc/ghi dữ liệu của chính Mentee đã xác thực Passcode.
 */
window.MenteeView = (function () {
  var state = {
    session: null,
    diaries: [],          // Chỉ gồm các tuần đã nộp của chính user này
    currentWeek: 'Tuần 1',
    form: null,
    loading: false,
    saving: false,
    toastFn: null
  };

  function draftStorageKey(passcode, tuan) {
    return String(passcode) + '_' + String(tuan);
  }

  function loadDraft(passcode, tuan) {
    try {
      var raw = localStorage.getItem(draftStorageKey(passcode, tuan));
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function saveDraft(passcode, tuan, formObj) {
    try {
      var payload = Object.assign({}, formObj, { _savedAt: new Date().toLocaleTimeString('vi-VN') });
      localStorage.setItem(draftStorageKey(passcode, tuan), JSON.stringify(payload));
      return payload._savedAt;
    } catch (e) {
      return '';
    }
  }

  function removeDraft(passcode, tuan) {
    try {
      localStorage.removeItem(draftStorageKey(passcode, tuan));
    } catch (e) {}
  }

  function defaultForm(tuan) {
    return {
      tuan: tuan || 'Tuần 1',
      trangThaiTienDo: 'Đúng tiến độ',
      tyLeHoanThanh: 80,
      danhSachDauViec: [
        { ten: '', trangThai: 'Đang làm', link: '' }
      ],
      chiTietCongViec: '',
      khoKhanKyThuat: '',
      vuongMacNoiBo: '',
      mucDoUuTienHoTro: 'Bình thường',
      deXuatHoTro: '',
      mucTieuTuanToi: ''
    };
  }

  function findSubmittedForWeek(tuan) {
    return state.diaries.find(function (d) { return d.Tuan === tuan; }) || null;
  }

  function buildFormForWeek(tuan) {
    var draft = loadDraft(state.session.passcode, tuan);
    var submitted = findSubmittedForWeek(tuan);

    if (draft) {
      return {
        form: {
          tuan: tuan,
          trangThaiTienDo: draft.trangThaiTienDo || 'Đúng tiến độ',
          tyLeHoanThanh: Number(draft.tyLeHoanThanh != null ? draft.tyLeHoanThanh : 80),
          danhSachDauViec: Array.isArray(draft.danhSachDauViec) && draft.danhSachDauViec.length
            ? draft.danhSachDauViec
            : [{ ten: '', trangThai: 'Đang làm', link: '' }],
          chiTietCongViec: draft.chiTietCongViec || '',
          khoKhanKyThuat: draft.khoKhanKyThuat || '',
          vuongMacNoiBo: draft.vuongMacNoiBo || '',
          mucDoUuTienHoTro: draft.mucDoUuTienHoTro || 'Bình thường',
          deXuatHoTro: draft.deXuatHoTro || '',
          mucTieuTuanToi: draft.mucTieuTuanToi || ''
        },
        hasDraft: true,
        draftSavedAt: draft._savedAt || '',
        submitted: submitted
      };
    }

    if (submitted) {
      var tasks = Array.isArray(submitted.DanhSachDauViec) && submitted.DanhSachDauViec.length
        ? submitted.DanhSachDauViec.map(function (t) {
            return { ten: t.ten || '', trangThai: t.trangThai || 'Đang làm', link: t.link || '' };
          })
        : [{ ten: '', trangThai: 'Đang làm', link: '' }];

      return {
        form: {
          tuan: tuan,
          trangThaiTienDo: submitted.TrangThaiTienDo || 'Đúng tiến độ',
          tyLeHoanThanh: Number(submitted.TyLeHoanThanh != null ? submitted.TyLeHoanThanh : 0),
          danhSachDauViec: tasks,
          chiTietCongViec: submitted.ChiTietCongViec || '',
          khoKhanKyThuat: submitted.KhoKhanKyThuat || '',
          vuongMacNoiBo: submitted.VuongMacNoiBo || '',
          mucDoUuTienHoTro: submitted.MucDoUuTienHoTro || 'Bình thường',
          deXuatHoTro: submitted.DeXuatHoTro || '',
          mucTieuTuanToi: submitted.MucTieuTuanToi || ''
        },
        hasDraft: false,
        draftSavedAt: '',
        submitted: submitted
      };
    }

    return {
      form: defaultForm(tuan),
      hasDraft: false,
      draftSavedAt: '',
      submitted: null
    };
  }

  function pickInitialWeek() {
    if (!state.diaries || !state.diaries.length) return 'Tuần 1';
    var submittedSet = {};
    state.diaries.forEach(function (d) { submittedSet[d.Tuan] = true; });
    for (var i = 0; i < window.AppConfig.WEEKS.length; i++) {
      var w = window.AppConfig.WEEKS[i];
      if (!submittedSet[w]) return w;
    }
    return window.AppConfig.WEEKS[window.AppConfig.WEEKS.length - 1];
  }

  function render() {
    var root = document.getElementById('menteeContainer');
    if (!root || !state.session) return;

    var esc = window.AppConfig.escapeHtml;
    var bundle = state.currentBundle || buildFormForWeek(state.currentWeek);
    state.currentBundle = bundle;
    state.form = bundle.form;

    var submitted = bundle.submitted;
    var submittedMap = {};
    state.diaries.forEach(function (d) { submittedMap[d.Tuan] = d; });

    var totalSubmitted = Object.keys(submittedMap).length;
    var completion = Math.max(0, Math.min(100, Number(state.form.tyLeHoanThanh) || 0));

    var weekOptionsHtml = window.AppConfig.WEEKS.map(function (w) {
      var mark = submittedMap[w] ? ' ✓' : '';
      return '<option value="' + esc(w) + '"' + (w === state.currentWeek ? ' selected' : '') + '>' + esc(w + mark) + '</option>';
    }).join('');

    var weekMiniHtml = window.AppConfig.WEEKS.map(function (w, idx) {
      var cls = 'week-mini-pill';
      if (submittedMap[w]) cls += ' submitted';
      if (w === state.currentWeek) cls += ' active';
      return '<button type="button" class="' + cls + '" data-week-pick="' + esc(w) + '">T' + (idx + 1) + '</button>';
    }).join('');

    var progressPills = [
      { label: 'Đúng tiến độ', tone: 'tone-good' },
      { label: 'Hơi chậm',     tone: 'tone-warn' },
      { label: 'Đang bị kẹt',  tone: 'tone-danger' }
    ].map(function (opt) {
      var checked = state.form.trangThaiTienDo === opt.label;
      return (
        '<label class="choice-pill ' + (checked ? 'selected ' + opt.tone : '') + '">' +
          '<input type="radio" name="trangThaiTienDo" value="' + esc(opt.label) + '"' + (checked ? ' checked' : '') + ' />' +
          '<span>' + esc(opt.label) + '</span>' +
        '</label>'
      );
    }).join('');

    var priorityPills = [
      { label: 'Bình thường',            tone: 'tone-good' },
      { label: 'Cần Mentor hỗ trợ gấp', tone: 'tone-danger' }
    ].map(function (opt) {
      var checked = state.form.mucDoUuTienHoTro === opt.label;
      return (
        '<label class="choice-pill ' + (checked ? 'selected ' + opt.tone : '') + '">' +
          '<input type="radio" name="mucDoUuTienHoTro" value="' + esc(opt.label) + '"' + (checked ? ' checked' : '') + ' />' +
          '<span>' + esc(opt.label) + '</span>' +
        '</label>'
      );
    }).join('');

    var taskRowsHtml = state.form.danhSachDauViec.map(function (task, idx) {
      return (
        '<div class="task-row" data-task-idx="' + idx + '">' +
          '<input type="text" class="text-input task-name-inp" placeholder="Tên đầu việc (VD: Hoàn thành API đăng nhập)" value="' + esc(task.ten) + '" />' +
          '<select class="select-input task-status-sel">' +
            '<option value="Hoàn thành"' + (task.trangThai === 'Hoàn thành' ? ' selected' : '') + '>Hoàn thành</option>' +
            '<option value="Đang làm"' + (task.trangThai === 'Đang làm' ? ' selected' : '') + '>Đang làm</option>' +
            '<option value="Trễ"' + (task.trangThai === 'Trễ' ? ' selected' : '') + '>Trễ</option>' +
          '</select>' +
          '<input type="url" class="text-input task-link-inp" placeholder="Link minh chứng (Git, Figma, Docs...)" value="' + esc(task.link) + '" />' +
          '<button type="button" class="btn-icon-danger btn-remove-task" title="Xóa đầu việc" aria-label="Xóa dòng">✕</button>' +
        '</div>'
      );
    }).join('');

    var statusLine = submitted
      ? '<span class="status-badge badge-submitted">Đã nộp lúc ' + esc(submitted.Timestamp) + ' (có thể sửa &amp; gửi đè)</span>'
      : '<span class="status-badge badge-missing">Chưa nộp tuần này</span>';

    var draftBannerHtml = bundle.hasDraft
      ? '<div class="draft-banner">' +
          '<span><strong>Bản nháp cục bộ đang mở</strong>' + (bundle.draftSavedAt ? ' (lưu lúc ' + esc(bundle.draftSavedAt) + ')' : '') + ' · Tự động lưu theo Passcode + ' + esc(state.currentWeek) + '</span>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            (submitted ? '<button type="button" class="pill-btn pill-outline" id="btnRestoreFromSheet">Khôi phục bản đã nộp trên Sheet</button>' : '') +
            '<button type="button" class="pill-btn pill-soft" id="btnDiscardDraft">Xóa nháp</button>' +
          '</div>' +
        '</div>'
      : '';

    root.innerHTML =
      '<div class="mentee-layout">' +
        '<form class="mentee-form-stack" id="menteeDiaryForm" novalidate>' +

          draftBannerHtml +

          // Định danh & Tuần báo cáo
          '<div class="bento-card bento-pastel-lavender">' +
            '<div class="section-header">' +
              '<h2 class="section-title">Thông tin định danh &amp; Tuần báo cáo</h2>' +
              statusLine +
            '</div>' +
            '<div class="identity-strip">' +
              '<div>' +
                '<label class="field-label" for="menteeHoTen">Họ và tên (khóa theo Passcode)</label>' +
                '<input type="text" id="menteeHoTen" class="text-input" value="' + esc(state.session.hoTen) + '" readonly />' +
              '</div>' +
              '<div>' +
                '<label class="field-label" for="menteeVaiTro">Vai trò</label>' +
                '<input type="text" id="menteeVaiTro" class="text-input" value="' + esc(state.session.vaiTro) + '" readonly />' +
              '</div>' +
              '<div>' +
                '<label class="field-label" for="menteeWeekSelect">Tuần báo cáo</label>' +
                '<select id="menteeWeekSelect" class="select-input">' + weekOptionsHtml + '</select>' +
              '</div>' +
            '</div>' +
          '</div>' +

          // Phần 1: Mở đầu
          '<div class="bento-card">' +
            '<div class="section-header">' +
              '<h2 class="section-title"><span class="section-num">1</span>Phần 1 – Mở đầu</h2>' +
            '</div>' +
            '<div style="margin-bottom:16px">' +
              '<label class="field-label">Trạng thái tiến độ chung</label>' +
              '<div class="radio-pills" id="progressRadioGroup">' + progressPills + '</div>' +
            '</div>' +
            '<div>' +
              '<label class="field-label" for="tyLeSlider">Tỷ lệ hoàn thành công việc tuần (%)</label>' +
              '<div class="range-wrap">' +
                '<input type="range" id="tyLeSlider" class="range-slider" min="0" max="100" step="1" value="' + completion + '" />' +
                '<input type="number" id="tyLeNumber" class="text-input range-number" min="0" max="100" value="' + completion + '" />' +
                '<span style="font-weight:800;color:var(--ink-muted)">%</span>' +
              '</div>' +
            '</div>' +
          '</div>' +

          // Phần 2: Thân bài
          '<div class="bento-card">' +
            '<div class="section-header">' +
              '<h2 class="section-title"><span class="section-num">2</span>Phần 2 – Thân bài (Đầu việc, Chi tiết &amp; Khó khăn)</h2>' +
              '<button type="button" class="pill-btn pill-soft" id="btnAddTask">+ Thêm đầu việc</button>' +
            '</div>' +

            '<div style="margin-bottom:16px">' +
              '<label class="field-label">Danh sách đầu việc đã thực hiện trong tuần</label>' +
              '<div class="tasks-list" id="tasksList">' + taskRowsHtml + '</div>' +
              '<div class="field-hint">Mỗi đầu việc gồm Tên, Trạng thái (Hoàn thành / Đang làm / Trễ) và Link minh chứng (Git commit, Figma, Docs...).</div>' +
            '</div>' +

            '<div style="margin-bottom:16px">' +
              '<label class="field-label" for="inpChiTiet">Chi tiết công việc đã triển khai</label>' +
              '<textarea id="inpChiTiet" class="text-area" rows="4" placeholder="Mô tả cụ thể kết quả đã làm được trong tuần...">' + esc(state.form.chiTietCongViec) + '</textarea>' +
            '</div>' +

            '<div class="two-col-fields">' +
              '<div>' +
                '<label class="field-label" for="inpKhoKhanKT">Khó khăn kỹ thuật</label>' +
                '<textarea id="inpKhoKhanKT" class="text-area" rows="3" placeholder="Lỗi code, Git merge conflict, thư viện, môi trường...">' + esc(state.form.khoKhanKyThuat) + '</textarea>' +
              '</div>' +
              '<div>' +
                '<label class="field-label" for="inpVuongMacNB">Vướng mắc nội bộ</label>' +
                '<textarea id="inpVuongMacNB" class="text-area" rows="3" placeholder="Chưa rõ yêu cầu phân công, phối hợp nhóm... (nếu có sẽ tự báo Mentor)">' + esc(state.form.vuongMacNoiBo) + '</textarea>' +
              '</div>' +
            '</div>' +
          '</div>' +

          // Phần 3: Kết bài
          '<div class="bento-card">' +
            '<div class="section-header">' +
              '<h2 class="section-title"><span class="section-num">3</span>Phần 3 – Kết bài (Đề xuất &amp; Mục tiêu tuần tới)</h2>' +
            '</div>' +

            '<div style="margin-bottom:16px">' +
              '<label class="field-label">Mức độ ưu tiên hỗ trợ</label>' +
              '<div class="radio-pills radio-pills-2" id="priorityRadioGroup">' + priorityPills + '</div>' +
            '</div>' +

            '<div style="margin-bottom:16px">' +
              '<label class="field-label" for="inpDeXuat">Đề xuất hỗ trợ từ Mentor / Nhóm trưởng</label>' +
              '<textarea id="inpDeXuat" class="text-area" rows="3" placeholder="Ghi rõ nội dung cần Mentor giải đáp, review code hoặc hỗ trợ điều phối...">' + esc(state.form.deXuatHoTro) + '</textarea>' +
            '</div>' +

            '<div style="margin-bottom:18px">' +
              '<label class="field-label" for="inpMucTieu">Mục tiêu đầu việc tuần tới</label>' +
              '<textarea id="inpMucTieu" class="text-area" rows="3" placeholder="Các đầu việc trọng tâm dự kiến hoàn thành trong tuần tiếp theo...">' + esc(state.form.mucTieuTuanToi) + '</textarea>' +
            '</div>' +

            '<div class="submit-bar">' +
              '<div class="field-hint" id="autoDraftStatus">Tự động lưu nháp cục bộ theo khóa Passcode + ' + esc(state.currentWeek) + '</div>' +
              '<button type="submit" class="btn-primary-dark" id="btnSubmitDiary">' +
                '<span>' + (submitted ? 'Cập nhật nhật ký ' + esc(state.currentWeek) : 'Nộp nhật ký ' + esc(state.currentWeek)) + '</span>' +
                '<span>→</span>' +
              '</button>' +
            '</div>' +
          '</div>' +

        '</form>' +

        // Right Study Craft Mascot & Week Progress Card
        '<aside class="mentee-aside">' +
          '<div class="coach-card">' +
            '<div class="coach-top">' +
              '<span class="eyebrow" style="margin:0">Trợ lý Nhật ký</span>' +
              '<span class="score-ring-pill" id="liveCompletionBadge">' + completion + '% KPI</span>' +
            '</div>' +
            '<div class="coach-mascot-wrap">' + window.AppMascots.laptopBot() + '</div>' +
            '<div style="text-align:center">' +
              '<strong style="display:block;font-size:15px;color:var(--ink-navy)">Tiến độ nộp của bạn</strong>' +
              '<span style="font-size:12.5px;color:var(--ink-muted)">Đã nộp <strong>' + totalSubmitted + '/12</strong> tuần · Riêng tư tuyệt đối</span>' +
            '</div>' +
          '</div>' +
          '<div class="bento-card">' +
            '<div class="section-header" style="margin-bottom:10px">' +
              '<h3 class="section-title" style="font-size:14.5px">Chọn nhanh Tuần (1–12)</h3>' +
            '</div>' +
            '<div class="week-pills-grid">' + weekMiniHtml + '</div>' +
            '<div class="field-hint" style="margin-top:10px">Màu xanh là tuần đã nộp — bấm vào để xem lại hoặc cập nhật nội dung.</div>' +
          '</div>' +
        '</aside>' +
      '</div>';

    bindFormEvents();
  }

  function syncDraftAndStatus() {
    var savedAt = saveDraft(state.session.passcode, state.currentWeek, state.form);
    var statusEl = document.getElementById('autoDraftStatus');
    if (statusEl && savedAt) {
      statusEl.textContent = 'Đã tự động lưu nháp lúc ' + savedAt + ' (' + state.session.passcode.slice(0, 2) + '****_' + state.currentWeek + ')';
    }
    var badge = document.getElementById('liveCompletionBadge');
    if (badge) {
      badge.textContent = (Number(state.form.tyLeHoanThanh) || 0) + '% KPI';
    }
  }

  function readDomIntoForm() {
    var form = state.form;
    var pChecked = document.querySelector('input[name="trangThaiTienDo"]:checked');
    if (pChecked) form.trangThaiTienDo = pChecked.value;

    var prChecked = document.querySelector('input[name="mucDoUuTienHoTro"]:checked');
    if (prChecked) form.mucDoUuTienHoTro = prChecked.value;

    var numEl = document.getElementById('tyLeNumber');
    if (numEl) form.tyLeHoanThanh = Math.max(0, Math.min(100, Number(numEl.value) || 0));

    var taskRows = document.querySelectorAll('#tasksList .task-row');
    form.danhSachDauViec = Array.prototype.map.call(taskRows, function (row) {
      return {
        ten: (row.querySelector('.task-name-inp') || {}).value || '',
        trangThai: (row.querySelector('.task-status-sel') || {}).value || 'Đang làm',
        link: (row.querySelector('.task-link-inp') || {}).value || ''
      };
    });

    form.chiTietCongViec = (document.getElementById('inpChiTiet') || {}).value || '';
    form.khoKhanKyThuat = (document.getElementById('inpKhoKhanKT') || {}).value || '';
    form.vuongMacNoiBo = (document.getElementById('inpVuongMacNB') || {}).value || '';
    form.deXuatHoTro = (document.getElementById('inpDeXuat') || {}).value || '';
    form.mucTieuTuanToi = (document.getElementById('inpMucTieu') || {}).value || '';
  }

  function bindFormEvents() {
    var weekSel = document.getElementById('menteeWeekSelect');
    if (weekSel) {
      weekSel.addEventListener('change', function () {
        switchWeek(weekSel.value);
      });
    }

    document.querySelectorAll('[data-week-pick]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchWeek(btn.getAttribute('data-week-pick'));
      });
    });

    // Radio pill styles & draft save
    document.querySelectorAll('input[name="trangThaiTienDo"]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        readDomIntoForm();
        syncDraftAndStatus();
        updateRadioVisuals('#progressRadioGroup', {
          'Đúng tiến độ': 'tone-good',
          'Hơi chậm': 'tone-warn',
          'Đang bị kẹt': 'tone-danger'
        });
      });
    });

    document.querySelectorAll('input[name="mucDoUuTienHoTro"]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        readDomIntoForm();
        syncDraftAndStatus();
        updateRadioVisuals('#priorityRadioGroup', {
          'Bình thường': 'tone-good',
          'Cần Mentor hỗ trợ gấp': 'tone-danger'
        });
      });
    });

    // Slider <-> Number sync
    var slider = document.getElementById('tyLeSlider');
    var numInp = document.getElementById('tyLeNumber');
    if (slider && numInp) {
      slider.addEventListener('input', function () {
        numInp.value = slider.value;
        readDomIntoForm();
        syncDraftAndStatus();
      });
      numInp.addEventListener('input', function () {
        var v = Math.max(0, Math.min(100, Number(numInp.value) || 0));
        slider.value = v;
        readDomIntoForm();
        syncDraftAndStatus();
      });
    }

    // Add / Remove Task rows
    var addTaskBtn = document.getElementById('btnAddTask');
    if (addTaskBtn) {
      addTaskBtn.addEventListener('click', function () {
        readDomIntoForm();
        state.form.danhSachDauViec.push({ ten: '', trangThai: 'Đang làm', link: '' });
        syncDraftAndStatus();
        state.currentBundle = Object.assign({}, state.currentBundle, { form: state.form, hasDraft: true });
        render();
      });
    }

    document.querySelectorAll('.btn-remove-task').forEach(function (btn) {
      btn.addEventListener('click', function () {
        readDomIntoForm();
        var row = btn.closest('.task-row');
        var idx = Number(row.getAttribute('data-task-idx'));
        if (state.form.danhSachDauViec.length <= 1) {
          state.form.danhSachDauViec = [{ ten: '', trangThai: 'Đang làm', link: '' }];
        } else {
          state.form.danhSachDauViec.splice(idx, 1);
        }
        syncDraftAndStatus();
        state.currentBundle = Object.assign({}, state.currentBundle, { form: state.form, hasDraft: true });
        render();
      });
    });

    // Live auto-draft on all inputs inside tasks & textareas
    var formEl = document.getElementById('menteeDiaryForm');
    if (formEl) {
      formEl.addEventListener('input', function (e) {
        if (e.target && (e.target.matches('.text-input, .text-area, .select-input'))) {
          if (e.target.id === 'menteeWeekSelect') return;
          readDomIntoForm();
          syncDraftAndStatus();
        }
      });

      formEl.addEventListener('submit', function (e) {
        e.preventDefault();
        handleSubmit();
      });
    }

    var discardBtn = document.getElementById('btnDiscardDraft');
    if (discardBtn) {
      discardBtn.addEventListener('click', function () {
        removeDraft(state.session.passcode, state.currentWeek);
        state.currentBundle = buildFormForWeek(state.currentWeek);
        render();
        if (state.toastFn) state.toastFn('Đã xóa bản nháp cục bộ của ' + state.currentWeek, 'info');
      });
    }

    var restoreBtn = document.getElementById('btnRestoreFromSheet');
    if (restoreBtn) {
      restoreBtn.addEventListener('click', function () {
        removeDraft(state.session.passcode, state.currentWeek);
        state.currentBundle = buildFormForWeek(state.currentWeek);
        render();
        if (state.toastFn) state.toastFn('Đã tải lại nội dung đã nộp trên Sheet.', 'info');
      });
    }
  }

  function updateRadioVisuals(groupSel, toneMap) {
    var group = document.querySelector(groupSel);
    if (!group) return;
    group.querySelectorAll('.choice-pill').forEach(function (label) {
      var input = label.querySelector('input');
      label.classList.remove('selected', 'tone-good', 'tone-warn', 'tone-danger');
      if (input && input.checked) {
        label.classList.add('selected', toneMap[input.value] || 'tone-good');
      }
    });
  }

  function switchWeek(newWeek) {
    readDomIntoForm();
    state.currentWeek = newWeek;
    state.currentBundle = buildFormForWeek(newWeek);
    render();
  }

  async function handleSubmit() {
    readDomIntoForm();

    var hasAnyTask = state.form.danhSachDauViec.some(function (t) { return t.ten.trim().length > 0; });
    if (!hasAnyTask && !state.form.chiTietCongViec.trim()) {
      if (state.toastFn) state.toastFn('Vui lòng nhập ít nhất 1 đầu việc hoặc chi tiết công việc trong tuần.', 'error');
      return;
    }

    var btn = document.getElementById('btnSubmitDiary');
    if (btn) btn.disabled = true;

    try {
      var res = await window.AppApi.submitDiary(state.session.passcode, state.form);
      state.diaries = res.diaries || state.diaries;
      removeDraft(state.session.passcode, state.currentWeek);
      state.currentBundle = buildFormForWeek(state.currentWeek);
      render();
      var msg = res.mode === 'updated'
        ? 'Đã cập nhật lại nhật ký ' + state.currentWeek + ' thành công!'
        : 'Đã nộp nhật ký ' + state.currentWeek + ' thành công!';
      if (state.toastFn) state.toastFn(msg, 'success');
    } catch (err) {
      if (state.toastFn) state.toastFn(err.message || 'Gửi nhật ký thất bại.', 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function refreshFromServer() {
    if (!state.session) return;
    try {
      var res = await window.AppApi.getMenteeDiary(state.session.passcode);
      state.diaries = res.diaries || [];
      state.currentBundle = buildFormForWeek(state.currentWeek);
      render();
      if (state.toastFn) state.toastFn('Đã đồng bộ nhật ký cá nhân từ Sheet.', 'success');
    } catch (err) {
      if (state.toastFn) state.toastFn(err.message || 'Không thể tải lại dữ liệu.', 'error');
    }
  }

  function mount(session, initialAuthResponse, toastFn) {
    state.session = session;
    state.toastFn = toastFn;
    state.diaries = (initialAuthResponse && initialAuthResponse.diaries) ? initialAuthResponse.diaries : [];
    state.currentWeek = pickInitialWeek();
    state.currentBundle = buildFormForWeek(state.currentWeek);
    render();

    // Nếu khôi phục phiên từ sessionStorage (chưa có initialAuthResponse), tải từ server
    if (!initialAuthResponse) {
      refreshFromServer();
    }
  }

  return {
    mount: mount,
    refresh: refreshFromServer
  };
})();

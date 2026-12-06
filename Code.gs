/**
 * ============================================================================
 * GOOGLE APPS SCRIPT BACKEND — NHÓM 5: NHẬT KÝ & GIÁM SÁT DỰ ÁN HÀNG TUẦN
 * ============================================================================
 * Triển khai dưới dạng Web App:
 *   - Execute as: Me (Tôi)
 *   - Who has access: Anyone (Bất kỳ ai)
 *
 * Cấu trúc 3 trang tính (tabs) tự động khởi tạo:
 *   1. Users          (Passcode | HoTen | VaiTro | TrangThai)
 *   2. NhatKy_Mentee  (Timestamp | Tuan | HoTen | VaiTro | TrangThaiTienDo |
 *                      TyLeHoanThanh | DanhSachDauViec | ChiTietCongViec |
 *                      KhoKhanKyThuat | VuongMacNoiBo | MucDoUuTienHoTro |
 *                      DeXuatHoTro | MucTieuTuanToi)
 *   3. DanhGia_Mentor (UpdatedAt | Tuan | HoTen | DiemThaiDo | DiemChuDong |
 *                      DiemKPI | TongDiem | DiemManh | CanCaiThien |
 *                      NhanXetChungNhom | DinhHuongTuanToi)
 * ============================================================================
 */

var TAB_USERS = 'Users';
var TAB_DIARY = 'NhatKy_Mentee';
var TAB_EVAL  = 'DanhGia_Mentor';

var HEAD_USERS = ['Passcode', 'HoTen', 'VaiTro', 'TrangThai'];

var HEAD_DIARY = [
  'Timestamp',
  'Tuan',
  'HoTen',
  'VaiTro',
  'TrangThaiTienDo',
  'TyLeHoanThanh',
  'DanhSachDauViec',
  'ChiTietCongViec',
  'KhoKhanKyThuat',
  'VuongMacNoiBo',
  'MucDoUuTienHoTro',
  'DeXuatHoTro',
  'MucTieuTuanToi'
];

var HEAD_EVAL = [
  'UpdatedAt',
  'Tuan',
  'HoTen',
  'DiemThaiDo',
  'DiemChuDong',
  'DiemKPI',
  'TongDiem',
  'DiemManh',
  'CanCaiThien',
  'NhanXetChungNhom',
  'DinhHuongTuanToi'
];

var DEFAULT_TEAM = [
  { hoTen: 'Nguyễn Văn Bảo',       vaiTro: 'Mentor',       trangThai: 'Active' },
  { hoTen: 'Lê Việt Hoàng',        vaiTro: 'Nhóm trưởng',  trangThai: 'Active' },
  { hoTen: 'Nguyễn Chí Thanh',     vaiTro: 'Thành viên',   trangThai: 'Active' },
  { hoTen: 'Bùi Đăng Khôi',        vaiTro: 'Thành viên',   trangThai: 'Active' },
  { hoTen: 'Trương Trọng Hoàng Tú', vaiTro: 'Thành viên',  trangThai: 'Active' }
];

var GROUP_SUMMARY_MARKER = 'Nhóm 5 (Tổng hợp)';

/**
 * Chạy hàm này 1 lần trong Apps Script (hoặc mở URL Web App trên trình duyệt)
 * để tạo đủ 3 sheet và sinh ngẫu nhiên 5 Passcode 6 chữ số ban đầu.
 */
function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ensureSheets_(ss);
  return {
    ok: true,
    spreadsheetName: ss.getName(),
    tabs: [sheets.users.getName(), sheets.diary.getName(), sheets.eval.getName()]
  };
}

/**
 * Endpoint GET: Kiểm tra kết nối Web App & đảm bảo 3 tab đã tồn tại.
 */
function doGet(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheets_(ss);
  return jsonOut_({
    ok: true,
    service: 'Nhom5-Mentor-Journal-API',
    spreadsheet: ss.getName(),
    time: nowString_()
  });
}

/**
 * Endpoint POST: Tiếp nhận toàn bộ action JSON (Content-Type: text/plain;charset=utf-8 để tránh CORS preflight).
 * Actions hỗ trợ:
 *   - verify_passcode
 *   - get_mentee_diary
 *   - submit_diary
 *   - get_mentor_dashboard
 *   - save_mentor_evaluation
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);

  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);
    var action = String(payload.action || '').trim();

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheets = ensureSheets_(ss);

    if (action === 'verify_passcode') {
      return jsonOut_(handleVerifyPasscode_(sheets, payload));
    }
    if (action === 'get_mentee_diary') {
      return jsonOut_(handleGetMenteeDiary_(sheets, payload));
    }
    if (action === 'submit_diary') {
      return jsonOut_(handleSubmitDiary_(sheets, payload));
    }
    if (action === 'get_mentor_dashboard') {
      return jsonOut_(handleGetMentorDashboard_(sheets, payload));
    }
    if (action === 'save_mentor_evaluation') {
      return jsonOut_(handleSaveMentorEvaluation_(sheets, payload));
    }

    return jsonOut_({
      ok: false,
      error: 'Action không được hỗ trợ: ' + action
    });
  } catch (err) {
    return jsonOut_({
      ok: false,
      error: 'Lỗi xử lý máy chủ: ' + (err && err.message ? err.message : String(err))
    });
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * HANDLERS
 * ========================================================================== */

function handleVerifyPasscode_(sheets, payload) {
  var auth = authenticateUser_(sheets.users, payload.passcode);
  if (!auth.ok) return auth;

  var result = {
    ok: true,
    user: auth.user
  };

  // Trả kèm nhật ký của chính Mentee đó (tuyệt đối không trả của thành viên khác)
  if (auth.user.vaiTro !== 'Mentor') {
    result.diaries = readMenteeDiaries_(sheets.diary, auth.user.hoTen);
  }

  return result;
}

function handleGetMenteeDiary_(sheets, payload) {
  var auth = authenticateUser_(sheets.users, payload.passcode);
  if (!auth.ok) return auth;

  if (auth.user.vaiTro === 'Mentor') {
    return { ok: false, error: 'Tài khoản Mentor vui lòng sử dụng Dashboard Giám sát.' };
  }

  return {
    ok: true,
    user: auth.user,
    diaries: readMenteeDiaries_(sheets.diary, auth.user.hoTen)
  };
}

function handleSubmitDiary_(sheets, payload) {
  var auth = authenticateUser_(sheets.users, payload.passcode);
  if (!auth.ok) return auth;

  if (auth.user.vaiTro === 'Mentor') {
    return { ok: false, error: 'Tài khoản Mentor không sử dụng biểu mẫu nộp nhật ký Mentee.' };
  }

  var d = payload.diary || {};
  var tuan = normalizeWeek_(d.tuan);
  if (!tuan) {
    return { ok: false, error: 'Tuần báo cáo không hợp lệ (chọn từ Tuần 1 đến Tuần 12).' };
  }

  var trangThaiTienDo = String(d.trangThaiTienDo || '').trim();
  if (!trangThaiTienDo) {
    return { ok: false, error: 'Vui lòng chọn Trạng thái tiến độ chung.' };
  }

  var tyLe = Number(d.tyLeHoanThanh);
  if (isNaN(tyLe) || tyLe < 0) tyLe = 0;
  if (tyLe > 100) tyLe = 100;
  tyLe = Math.round(tyLe);

  var tasks = Array.isArray(d.danhSachDauViec) ? d.danhSachDauViec : [];
  var cleanedTasks = [];
  for (var i = 0; i < tasks.length; i++) {
    var item = tasks[i] || {};
    var ten = String(item.ten || '').trim();
    var st  = String(item.trangThai || 'Đang làm').trim();
    var lnk = String(item.link || '').trim();
    if (ten || lnk) {
      cleanedTasks.push({
        ten: ten || 'Đầu việc #' + (i + 1),
        trangThai: st || 'Đang làm',
        link: lnk
      });
    }
  }

  var now = nowString_();
  var rowValues = [
    now,
    tuan,
    auth.user.hoTen,
    auth.user.vaiTro,
    trangThaiTienDo,
    tyLe,
    JSON.stringify(cleanedTasks),
    String(d.chiTietCongViec || '').trim(),
    String(d.khoKhanKyThuat || '').trim(),
    String(d.vuongMacNoiBo || '').trim(),
    String(d.mucDoUuTienHoTro || 'Bình thường').trim(),
    String(d.deXuatHoTro || '').trim(),
    String(d.mucTieuTuanToi || '').trim()
  ];

  var existingRow = findRowByWeekAndName_(sheets.diary, tuan, auth.user.hoTen, 2, 3);
  var mode = 'created';
  if (existingRow > 0) {
    sheets.diary.getRange(existingRow, 1, 1, HEAD_DIARY.length).setValues([rowValues]);
    mode = 'updated';
  } else {
    sheets.diary.appendRow(rowValues);
  }

  return {
    ok: true,
    mode: mode,
    diary: rowToDiaryObj_(rowValues),
    diaries: readMenteeDiaries_(sheets.diary, auth.user.hoTen)
  };
}

function handleGetMentorDashboard_(sheets, payload) {
  var auth = authenticateUser_(sheets.users, payload.passcode);
  if (!auth.ok) return auth;

  if (auth.user.vaiTro !== 'Mentor') {
    return {
      ok: false,
      error: 'Truy cập bị từ chối: Chỉ Mentor mới được xem Dashboard giám sát.'
    };
  }

  // Đọc Users (ẩn Passcode khi trả về trình duyệt để đảm bảo an toàn)
  var usersRows = readSheetObjects_(sheets.users, HEAD_USERS);
  var safeUsers = [];
  for (var i = 0; i < usersRows.length; i++) {
    safeUsers.push({
      HoTen: String(usersRows[i].HoTen || '').trim(),
      VaiTro: String(usersRows[i].VaiTro || '').trim(),
      TrangThai: String(usersRows[i].TrangThai || '').trim()
    });
  }

  var diaryRows = readSheetObjects_(sheets.diary, HEAD_DIARY);
  var normalizedDiaries = [];
  for (var j = 0; j < diaryRows.length; j++) {
    var dr = diaryRows[j];
    normalizedDiaries.push({
      Timestamp: formatDateCell_(dr.Timestamp),
      Tuan: normalizeWeek_(dr.Tuan) || String(dr.Tuan || ''),
      HoTen: String(dr.HoTen || '').trim(),
      VaiTro: String(dr.VaiTro || '').trim(),
      TrangThaiTienDo: String(dr.TrangThaiTienDo || '').trim(),
      TyLeHoanThanh: parsePercent_(dr.TyLeHoanThanh),
      DanhSachDauViec: safeJsonParse_(dr.DanhSachDauViec, []),
      ChiTietCongViec: String(dr.ChiTietCongViec || ''),
      KhoKhanKyThuat: String(dr.KhoKhanKyThuat || ''),
      VuongMacNoiBo: String(dr.VuongMacNoiBo || ''),
      MucDoUuTienHoTro: String(dr.MucDoUuTienHoTro || 'Bình thường'),
      DeXuatHoTro: String(dr.DeXuatHoTro || ''),
      MucTieuTuanToi: String(dr.MucTieuTuanToi || '')
    });
  }

  var evalRows = readSheetObjects_(sheets.eval, HEAD_EVAL);
  var normalizedEvals = [];
  for (var k = 0; k < evalRows.length; k++) {
    var er = evalRows[k];
    var d1 = parseScoreOrBlank_(er.DiemThaiDo);
    var d2 = parseScoreOrBlank_(er.DiemChuDong);
    var d3 = parseScoreOrBlank_(er.DiemKPI);
    var sum = (d1 !== '' && d2 !== '' && d3 !== '') ? (d1 + d2 + d3) : parseScoreOrBlank_(er.TongDiem);
    normalizedEvals.push({
      UpdatedAt: formatDateCell_(er.UpdatedAt),
      Tuan: normalizeWeek_(er.Tuan) || String(er.Tuan || ''),
      HoTen: String(er.HoTen || '').trim(),
      DiemThaiDo: d1,
      DiemChuDong: d2,
      DiemKPI: d3,
      TongDiem: sum,
      DiemManh: String(er.DiemManh || ''),
      CanCaiThien: String(er.CanCaiThien || ''),
      NhanXetChungNhom: String(er.NhanXetChungNhom || ''),
      DinhHuongTuanToi: String(er.DinhHuongTuanToi || '')
    });
  }

  return {
    ok: true,
    user: auth.user,
    users: safeUsers,
    diaries: normalizedDiaries,
    evaluations: normalizedEvals,
    serverTime: nowString_()
  };
}

function handleSaveMentorEvaluation_(sheets, payload) {
  var auth = authenticateUser_(sheets.users, payload.passcode);
  if (!auth.ok) return auth;

  if (auth.user.vaiTro !== 'Mentor') {
    return {
      ok: false,
      error: 'Truy cập bị từ chối: Chỉ Mentor mới được phép chấm điểm & lưu đánh giá.'
    };
  }

  var ev = payload.evaluation || {};
  var tuan = normalizeWeek_(ev.tuan);
  if (!tuan) {
    return { ok: false, error: 'Tuần đánh giá không hợp lệ.' };
  }

  var now = nowString_();
  var nhanXetChung = String(ev.nhanXetChungNhom || '').trim();
  var dinhHuong    = String(ev.dinhHuongTuanToi || '').trim();
  var mode         = String(ev.mode || 'member').trim();

  if (mode === 'group_summary') {
    // Cập nhật nhận xét chung & định hướng trên toàn bộ dòng của tuần đó (nếu đã có)
    var updatedCount = syncGroupSummaryInWeek_(sheets.eval, tuan, nhanXetChung, dinhHuong, now);
    if (updatedCount === 0) {
      // Nếu tuần này chưa có dòng nào của thành viên, tạo 1 dòng tổng hợp riêng để không mất dữ liệu
      var summaryRow = [
        now, tuan, GROUP_SUMMARY_MARKER,
        '', '', '', '', '', '',
        nhanXetChung, dinhHuong
      ];
      sheets.eval.appendRow(summaryRow);
    }
    return {
      ok: true,
      mode: 'group_summary',
      tuan: tuan,
      updatedAt: now
    };
  }

  var hoTen = String(ev.hoTen || '').trim();
  if (!hoTen) {
    return { ok: false, error: 'Thiếu họ tên Mentee cần đánh giá.' };
  }

  var d1 = clampScore_(ev.diemThaiDo);
  var d2 = clampScore_(ev.diemChuDong);
  var d3 = clampScore_(ev.diemKPI);
  var tong = d1 + d2 + d3;

  var rowValues = [
    now,
    tuan,
    hoTen,
    d1,
    d2,
    d3,
    tong,
    String(ev.diemManh || '').trim(),
    String(ev.canCaiThien || '').trim(),
    nhanXetChung,
    dinhHuong
  ];

  var existingRow = findRowByWeekAndName_(sheets.eval, tuan, hoTen, 2, 3);
  var op = 'created';
  if (existingRow > 0) {
    sheets.eval.getRange(existingRow, 1, 1, HEAD_EVAL.length).setValues([rowValues]);
    op = 'updated';
  } else {
    sheets.eval.appendRow(rowValues);
  }

  // Nếu Mentor có gửi kèm nhận xét chung / định hướng, đồng bộ sang các dòng khác cùng tuần
  if (nhanXetChung || dinhHuong) {
    syncGroupSummaryInWeek_(sheets.eval, tuan, nhanXetChung, dinhHuong, now);
  }

  return {
    ok: true,
    mode: op,
    evaluation: {
      UpdatedAt: now,
      Tuan: tuan,
      HoTen: hoTen,
      DiemThaiDo: d1,
      DiemChuDong: d2,
      DiemKPI: d3,
      TongDiem: tong,
      DiemManh: rowValues[7],
      CanCaiThien: rowValues[8],
      NhanXetChungNhom: nhanXetChung,
      DinhHuongTuanToi: dinhHuong
    }
  };
}

/* ============================================================================
 * AUTH & SHEET HELPERS
 * ========================================================================== */

function authenticateUser_(usersSheet, rawPasscode) {
  var code = normalizePasscode_(rawPasscode);
  if (!/^\d{6}$/.test(code)) {
    return { ok: false, error: 'Mã Passcode phải gồm đúng 6 chữ số.' };
  }

  var lastRow = usersSheet.getLastRow();
  if (lastRow < 2) {
    return { ok: false, error: 'Danh sách tài khoản trên sheet Users đang trống.' };
  }

  var values = usersSheet.getRange(2, 1, lastRow - 1, HEAD_USERS.length).getValues();
  for (var i = 0; i < values.length; i++) {
    var rowCode = normalizePasscode_(values[i][0]);
    if (rowCode === code) {
      var hoTen     = String(values[i][1] || '').trim();
      var vaiTro    = String(values[i][2] || '').trim();
      var trangThai = String(values[i][3] || '').trim();

      if (trangThai.toLowerCase() !== 'active') {
        return {
          ok: false,
          error: 'Tài khoản "' + hoTen + '" hiện đang ở trạng thái ' + (trangThai || 'Inactive') + '.'
        };
      }

      return {
        ok: true,
        user: {
          hoTen: hoTen,
          vaiTro: vaiTro,
          trangThai: trangThai
        }
      };
    }
  }

  return { ok: false, error: 'Mã Passcode không hợp lệ. Vui lòng kiểm tra lại.' };
}

function ensureSheets_(ss) {
  var users = getOrCreateSheet_(ss, TAB_USERS, HEAD_USERS, '#1E293B');
  // Đảm bảo cột Passcode luôn định dạng Text (@) để giữ số 0 ở đầu
  users.getRange('A:A').setNumberFormat('@');

  // Khởi tạo sẵn 5 tài khoản Nhóm 5 nếu sheet Users chỉ mới có tiêu đề
  if (users.getLastRow() < 2) {
    var usedCodes = {};
    var seedRows = [];
    for (var i = 0; i < DEFAULT_TEAM.length; i++) {
      var code;
      do {
        code = String(Math.floor(100000 + Math.random() * 900000));
      } while (usedCodes[code]);
      usedCodes[code] = true;
      seedRows.push([
        code,
        DEFAULT_TEAM[i].hoTen,
        DEFAULT_TEAM[i].vaiTro,
        DEFAULT_TEAM[i].trangThai
      ]);
    }
    var range = users.getRange(2, 1, seedRows.length, HEAD_USERS.length);
    users.getRange(2, 1, seedRows.length, 1).setNumberFormat('@');
    range.setValues(seedRows);
  }

  var diary = getOrCreateSheet_(ss, TAB_DIARY, HEAD_DIARY, '#0F294A');
  diary.getRange('F:F').setNumberFormat('0');

  var evalSheet = getOrCreateSheet_(ss, TAB_EVAL, HEAD_EVAL, '#3730A3');

  return {
    users: users,
    diary: diary,
    eval: evalSheet
  };
}

function getOrCreateSheet_(ss, name, headers, headerBg) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setValues([headers])
      .setFontWeight('bold')
      .setBackground(headerBg)
      .setFontColor('#FFFFFF')
      .setVerticalAlignment('middle');
    sheet.setFrozenRows(1);
    sheet.setRowHeight(1, 32);
  } else if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function readMenteeDiaries_(diarySheet, hoTen) {
  var rows = readSheetObjects_(diarySheet, HEAD_DIARY);
  var target = String(hoTen || '').trim();
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (String(r.HoTen || '').trim() === target) {
      out.push({
        Timestamp: formatDateCell_(r.Timestamp),
        Tuan: normalizeWeek_(r.Tuan) || String(r.Tuan || ''),
        HoTen: target,
        VaiTro: String(r.VaiTro || '').trim(),
        TrangThaiTienDo: String(r.TrangThaiTienDo || '').trim(),
        TyLeHoanThanh: parsePercent_(r.TyLeHoanThanh),
        DanhSachDauViec: safeJsonParse_(r.DanhSachDauViec, []),
        ChiTietCongViec: String(r.ChiTietCongViec || ''),
        KhoKhanKyThuat: String(r.KhoKhanKyThuat || ''),
        VuongMacNoiBo: String(r.VuongMacNoiBo || ''),
        MucDoUuTienHoTro: String(r.MucDoUuTienHoTro || 'Bình thường'),
        DeXuatHoTro: String(r.DeXuatHoTro || ''),
        MucTieuTuanToi: String(r.MucTieuTuanToi || '')
      });
    }
  }
  return out;
}

function readSheetObjects_(sheet, headers) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var lastCol = Math.max(sheet.getLastColumn(), headers.length);
  var rawHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var data = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();

  var out = [];
  for (var r = 0; r < data.length; r++) {
    var obj = {};
    var hasAny = false;
    for (var c = 0; c < headers.length; c++) {
      var key = headers[c];
      var colIdx = rawHeaders.indexOf(key);
      if (colIdx < 0) colIdx = c;
      var val = data[r][colIdx];
      if (val !== '' && val !== null && val !== undefined) hasAny = true;
      obj[key] = val;
    }
    if (hasAny) out.push(obj);
  }
  return out;
}

function findRowByWeekAndName_(sheet, tuan, hoTen, weekCol, nameCol) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return -1;
  var maxCol = Math.max(weekCol, nameCol);
  var values = sheet.getRange(2, 1, lastRow - 1, maxCol).getValues();
  var targetWeek = normalizeWeek_(tuan);
  var targetName = String(hoTen || '').trim();

  for (var i = 0; i < values.length; i++) {
    var rowWeek = normalizeWeek_(values[i][weekCol - 1]);
    var rowName = String(values[i][nameCol - 1] || '').trim();
    if (rowWeek === targetWeek && rowName === targetName) {
      return i + 2;
    }
  }
  return -1;
}

function syncGroupSummaryInWeek_(evalSheet, tuan, nhanXetChung, dinhHuong, now) {
  var lastRow = evalSheet.getLastRow();
  if (lastRow < 2) return 0;
  var values = evalSheet.getRange(2, 1, lastRow - 1, HEAD_EVAL.length).getValues();
  var targetWeek = normalizeWeek_(tuan);
  var count = 0;

  for (var i = 0; i < values.length; i++) {
    if (normalizeWeek_(values[i][1]) === targetWeek) {
      var rowNum = i + 2;
      if (nhanXetChung !== undefined) evalSheet.getRange(rowNum, 10).setValue(nhanXetChung);
      if (dinhHuong !== undefined)    evalSheet.getRange(rowNum, 11).setValue(dinhHuong);
      if (String(values[i][2] || '').trim() === GROUP_SUMMARY_MARKER) {
        evalSheet.getRange(rowNum, 1).setValue(now);
      }
      count++;
    }
  }
  return count;
}

function rowToDiaryObj_(row) {
  return {
    Timestamp: row[0],
    Tuan: row[1],
    HoTen: row[2],
    VaiTro: row[3],
    TrangThaiTienDo: row[4],
    TyLeHoanThanh: row[5],
    DanhSachDauViec: safeJsonParse_(row[6], []),
    ChiTietCongViec: row[7],
    KhoKhanKyThuat: row[8],
    VuongMacNoiBo: row[9],
    MucDoUuTienHoTro: row[10],
    DeXuatHoTro: row[11],
    MucTieuTuanToi: row[12]
  };
}

function normalizePasscode_(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') {
    var numStr = String(Math.trunc(val));
    while (numStr.length < 6) numStr = '0' + numStr;
    return numStr;
  }
  return String(val).replace(/\s+/g, '').trim();
}

function normalizeWeek_(val) {
  var s = String(val || '').trim();
  if (!s) return '';
  var m = s.match(/(\d{1,2})/);
  if (!m) return '';
  var n = parseInt(m[1], 10);
  if (isNaN(n) || n < 1 || n > 12) return '';
  return 'Tuần ' + n;
}

function clampScore_(val) {
  var n = Number(val);
  if (isNaN(n) || n < 1) return 1;
  if (n > 5) return 5;
  return Math.round(n);
}

function parseScoreOrBlank_(val) {
  if (val === '' || val === null || val === undefined) return '';
  var n = Number(val);
  return isNaN(n) ? '' : n;
}

function parsePercent_(val) {
  if (val === '' || val === null || val === undefined) return 0;
  var n = Number(String(val).replace('%', '').trim());
  if (isNaN(n)) return 0;
  if (n > 0 && n <= 1 && String(val).indexOf('%') >= 0) {
    n = n * 100;
  }
  return Math.max(0, Math.min(100, Math.round(n)));
}

function safeJsonParse_(val, fallback) {
  if (Array.isArray(val)) return val;
  var s = String(val || '').trim();
  if (!s) return fallback;
  try {
    var parsed = JSON.parse(s);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch (err) {
    return fallback;
  }
}

function formatDateCell_(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss');
  }
  return String(val);
}

function nowString_() {
  return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss');
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Trang Dashboard Giám sát & Thống kê (Dành riêng cho Mentor Nguyễn Văn Bảo).
 */
window.MentorView = (function () {
  var state = {
    session: null,
    users: [],
    diaries: [],
    evaluations: [],
    selectedWeek: 'Tuần 1',
    selectedMember: '',
    chartType: 'line', // 'line' | 'bar'
    trendChart: null,
    tasksChart: null,
    toastFn: null,
    onBadgeCountChange: null
  };

  function getMenteesList() {
    var fromSheet = (state.users || []).filter(function (u) {
      return u.VaiTro !== 'Mentor' && (!u.TrangThai || u.TrangThai.toLowerCase() === 'active');
    }).map(function (u) {
      return { hoTen: u.HoTen, vaiTro: u.VaiTro };
    });
    return fromSheet.length ? fromSheet : window.AppConfig.DEFAULT_MENTEES;
  }

  function findDiary(tuan, hoTen) {
    return state.diaries.find(function (d) {
      return d.Tuan === tuan && d.HoTen === hoTen;
    }) || null;
  }

  function findEvaluation(tuan, hoTen) {
    return state.evaluations.find(function (e) {
      return e.Tuan === tuan && e.HoTen === hoTen;
    }) || null;
  }

  function getGroupSummaryForWeek(tuan) {
    var rows = state.evaluations.filter(function (e) { return e.Tuan === tuan; });
    var comment = '';
    var plan = '';
    for (var i = rows.length - 1; i >= 0; i--) {
      if (!comment && rows[i].NhanXetChungNhom) comment = rows[i].NhanXetChungNhom;
      if (!plan && rows[i].DinhHuongTuanToi) plan = rows[i].DinhHuongTuanToi;
    }
    return { nhanXetChungNhom: comment, dinhHuongTuanToi: plan };
  }

  function isBottleneck(diary) {
    if (!diary) return false;
    return diary.MucDoUuTienHoTro === 'Cần Mentor hỗ trợ gấp' ||
      String(diary.VuongMacNoiBo || '').trim().length > 0 ||
      diary.TrangThaiTienDo === 'Đang bị kẹt';
  }

  function pickLatestActiveWeek() {
    var maxIdx = 0;
    state.diaries.forEach(function (d) {
      var idx = window.AppConfig.WEEKS.indexOf(d.Tuan);
      if (idx > maxIdx) maxIdx = idx;
    });
    return window.AppConfig.WEEKS[maxIdx] || 'Tuần 1';
  }

  function buildSuggestedNextWeekPlan(tuan) {
    var mentees = getMenteesList();
    var lines = [];
    mentees.forEach(function (m) {
      var d = findDiary(tuan, m.hoTen);
      if (d && String(d.MucTieuTuanToi || '').trim()) {
        lines.push('• ' + m.hoTen + ' (' + m.vaiTro + '): ' + d.MucTieuTuanToi.trim());
      }
    });
    if (!lines.length) {
      return 'Chưa có mục tiêu tuần tới từ các Mentee trong ' + tuan + '.';
    }
    return lines.join('\n');
  }

  function computeWeekStats(tuan) {
    var mentees = getMenteesList();
    var submittedCount = 0;
    var scoreSum = 0;
    var scoreCount = 0;
    var doneTasks = 0;
    var activeOrLateTasks = 0;
    var lateTasks = 0;
    var bottlenecks = [];
    var missing = [];

    mentees.forEach(function (m) {
      var d = findDiary(tuan, m.hoTen);
      if (d) {
        submittedCount++;
        var tasks = Array.isArray(d.DanhSachDauViec) ? d.DanhSachDauViec : [];
        tasks.forEach(function (t) {
          if (t.trangThai === 'Hoàn thành') doneTasks++;
          else if (t.trangThai === 'Trễ') {
            lateTasks++;
            activeOrLateTasks++;
          } else {
            activeOrLateTasks++;
          }
        });
        if (isBottleneck(d)) bottlenecks.push({ member: m, diary: d });
      } else {
        missing.push(m);
      }

      var ev = findEvaluation(tuan, m.hoTen);
      if (ev && ev.TongDiem !== '' && ev.TongDiem != null) {
        scoreSum += Number(ev.TongDiem);
        scoreCount++;
      }
    });

    return {
      totalMentees: mentees.length,
      submittedCount: submittedCount,
      avgScore: scoreCount > 0 ? (scoreSum / scoreCount).toFixed(1) : '—',
      scoreCount: scoreCount,
      doneTasks: doneTasks,
      activeOrLateTasks: activeOrLateTasks,
      lateTasks: lateTasks,
      bottlenecks: bottlenecks,
      missing: missing
    };
  }

  function render() {
    var root = document.getElementById('mentorContainer');
    if (!root || !state.session) return;

    var esc = window.AppConfig.escapeHtml;
    var mentees = getMenteesList();
    if (!state.selectedMember || !mentees.some(function (m) { return m.hoTen === state.selectedMember; })) {
      state.selectedMember = mentees[0] ? mentees[0].hoTen : '';
    }

    var stats = computeWeekStats(state.selectedWeek);
    if (state.onBadgeCountChange) {
      state.onBadgeCountChange(stats.bottlenecks.length);
    }

    // Week selector chips
    var weekChipsHtml = window.AppConfig.WEEKS.map(function (w, idx) {
      var wStats = computeWeekStats(w);
      var cls = 'week-chip';
      if (w === state.selectedWeek) cls += ' active';
      if (wStats.bottlenecks.length > 0) cls += ' has-alert';
      return '<button type="button" class="' + cls + '" data-mentor-week="' + esc(w) + '">Tuần ' + (idx + 1) + '</button>';
    }).join('');

    // Bottleneck alert banner
    var bottleneckHtml = '';
    if (stats.bottlenecks.length > 0) {
      var tags = stats.bottlenecks.map(function (b) {
        var reason = b.diary.MucDoUuTienHoTro === 'Cần Mentor hỗ trợ gấp'
          ? 'Hỗ trợ gấp'
          : (b.diary.VuongMacNoiBo ? 'Vướng mắc nội bộ' : 'Đang bị kẹt');
        return '<button type="button" class="bottleneck-tag" data-select-member="' + esc(b.member.hoTen) + '">' +
          esc(b.member.hoTen) + ' · ' + esc(reason) + '</button>';
      }).join('');
      bottleneckHtml =
        '<div class="bottleneck-banner">' +
          '<div><strong>Cảnh báo điểm nghẽn (' + stats.bottlenecks.length + ' thành viên):</strong> Cần Mentor kiểm tra và hỗ trợ kịp thời trong ' + esc(state.selectedWeek) + '.</div>' +
          '<div class="bottleneck-list">' + tags + '</div>' +
        '</div>';
    }

    // 4 Mentee Folder Cards (Floe UI)
    var memberCardsHtml = mentees.map(function (m, idx) {
      var d = findDiary(state.selectedWeek, m.hoTen);
      var ev = findEvaluation(state.selectedWeek, m.hoTen);
      var alertFlag = isBottleneck(d);
      var selected = m.hoTen === state.selectedMember;
      var cls = 'member-folder-card tint-' + (idx % 4);
      if (selected) cls += ' selected';
      if (alertFlag) cls += ' is-bottleneck';

      var badgeHtml = d
        ? '<span class="status-badge badge-submitted">Đã nộp</span>'
        : '<span class="status-badge badge-missing">Chưa nộp</span>';

      var urgentPill = '';
      if (d && d.MucDoUuTienHoTro === 'Cần Mentor hỗ trợ gấp') {
        urgentPill = '<span class="status-badge badge-urgent">Hỗ trợ gấp</span>';
      } else if (d && String(d.VuongMacNoiBo || '').trim()) {
        urgentPill = '<span class="status-badge badge-warn">Có vướng mắc nội bộ</span>';
      } else if (d && d.TrangThaiTienDo === 'Đang bị kẹt') {
        urgentPill = '<span class="status-badge badge-urgent">Đang bị kẹt</span>';
      }

      var scoreStr = (ev && ev.TongDiem !== '' && ev.TongDiem != null) ? (ev.TongDiem + '/15 đ') : 'Chưa chấm';
      var timeStr = d ? d.Timestamp : 'Chưa có bài nộp';

      return (
        '<button type="button" class="' + cls + '" data-select-member="' + esc(m.hoTen) + '">' +
          '<div class="member-head">' +
            '<div class="member-avatar-pill">' +
              '<div class="avatar-circle">' + esc(window.AppConfig.getInitials(m.hoTen)) + '</div>' +
              '<div>' +
                '<div class="member-name">' + esc(m.hoTen) + '</div>' +
                '<div class="member-role">' + esc(m.vaiTro) + '</div>' +
              '</div>' +
            '</div>' +
            badgeHtml +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-height:24px">' +
            (d ? '<span class="status-badge badge-info">KPI ' + esc(d.TyLeHoanThanh) + '%</span>' : '') +
            urgentPill +
          '</div>' +
          '<div class="member-meta-row">' +
            '<span>' + esc(timeStr) + '</span>' +
            '<strong>' + esc(scoreStr) + '</strong>' +
          '</div>' +
        '</button>'
      );
    }).join('');

    // Selected member detail + grading
    var selMemberObj = mentees.find(function (m) { return m.hoTen === state.selectedMember; }) || mentees[0];
    var selDiary = findDiary(state.selectedWeek, selMemberObj.hoTen);
    var selEval = findEvaluation(state.selectedWeek, selMemberObj.hoTen);

    var detailHtml = renderMemberDetailHtml(selMemberObj, selDiary);
    var gradingHtml = renderGradingFormHtml(selMemberObj, selEval);

    var groupSum = getGroupSummaryForWeek(state.selectedWeek);
    var groupCommentVal = groupSum.nhanXetChungNhom;
    var groupPlanVal = groupSum.dinhHuongTuanToi;

    root.innerHTML =
      // Section: Overview & Week Filter
      '<div id="secMentorOverview" class="mentor-filter-bar">' +
        '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
          '<span style="font-weight:800;font-size:13.5px;color:var(--ink-navy)">Lọc theo tuần:</span>' +
          '<div class="week-filter-scroll">' + weekChipsHtml + '</div>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
          '<button type="button" class="pill-btn pill-outline" id="btnCopyReminder">' +
            '<span>Copy tin nhắn nhắc nộp (' + stats.missing.length + ')</span>' +
          '</button>' +
        '</div>' +
      '</div>' +

      // KPI Bento Row
      '<div class="kpi-bento-grid">' +
        '<div class="kpi-card bento-pastel-lavender">' +
          '<div class="kpi-top"><span>Tỷ lệ nộp nhật ký</span><span>' + esc(state.selectedWeek) + '</span></div>' +
          '<div class="kpi-val">' + stats.submittedCount + '/' + stats.totalMentees + '</div>' +
          '<div class="kpi-sub">' + Math.round((stats.submittedCount / Math.max(1, stats.totalMentees)) * 100) + '% thành viên đã báo cáo</div>' +
        '</div>' +
        '<div class="kpi-card bento-pastel-sky">' +
          '<div class="kpi-top"><span>Điểm trung bình nhóm</span><span>/15 điểm</span></div>' +
          '<div class="kpi-val">' + esc(stats.avgScore) + '</div>' +
          '<div class="kpi-sub">Đã chấm ' + stats.scoreCount + '/' + stats.totalMentees + ' thành viên</div>' +
        '</div>' +
        '<div class="kpi-card bento-pastel-mint">' +
          '<div class="kpi-top"><span>Tổng hợp đầu việc</span><span>Tuần này</span></div>' +
          '<div class="kpi-val">' + stats.doneTasks + ' <span style="font-size:16px;font-weight:700;color:var(--ink-muted)">xong</span></div>' +
          '<div class="kpi-sub">' + stats.activeOrLateTasks + ' đầu việc đang làm / trễ (' + stats.lateTasks + ' trễ)</div>' +
        '</div>' +
        '<div class="kpi-card ' + (stats.bottlenecks.length ? 'bento-pastel-rose' : 'bento-pastel-butter') + '">' +
          '<div class="kpi-top"><span>Điểm nghẽn cần chú ý</span><span>Tự động</span></div>' +
          '<div class="kpi-val">' + stats.bottlenecks.length + '</div>' +
          '<div class="kpi-sub">' + (stats.bottlenecks.length ? 'Có thành viên cần hỗ trợ gấp / kẹt' : 'Chưa phát hiện điểm nghẽn') + '</div>' +
        '</div>' +
      '</div>' +

      bottleneckHtml +

      // 4 Mentee Cards
      '<div class="members-grid">' + memberCardsHtml + '</div>' +

      // Split View: Member Detail & Grading
      '<div class="mentor-split-grid" id="secMentorReview">' +
        detailHtml +
        gradingHtml +
      '</div>' +

      // Charts Row
      '<div class="charts-grid" id="secMentorCharts">' +
        '<div class="bento-card">' +
          '<div class="section-header">' +
            '<div>' +
              '<h3 class="section-title">Biến động điểm đánh giá (/15) qua các tuần</h3>' +
              '<span class="field-hint">So sánh 4 thành viên Nhóm 5 từ Tuần 1 đến Tuần 12</span>' +
            '</div>' +
            '<div style="display:flex;gap:6px">' +
              '<button type="button" class="week-chip ' + (state.chartType === 'line' ? 'active' : '') + '" data-chart-type="line">Biểu đồ đường</button>' +
              '<button type="button" class="week-chip ' + (state.chartType === 'bar' ? 'active' : '') + '" data-chart-type="bar">Biểu đồ cột</button>' +
            '</div>' +
          '</div>' +
          '<div class="chart-canvas-wrap"><canvas id="mentorTrendCanvas"></canvas></div>' +
        '</div>' +

        '<div class="bento-card">' +
          '<div class="section-header">' +
            '<div>' +
              '<h3 class="section-title">Trạng thái đầu việc (' + esc(state.selectedWeek) + ')</h3>' +
              '<span class="field-hint">Hoàn thành vs Đang làm vs Trễ</span>' +
            '</div>' +
          '</div>' +
          '<div class="chart-canvas-wrap"><canvas id="mentorTasksCanvas"></canvas></div>' +
        '</div>' +
      '</div>' +

      // Group Synthesis & Export Word
      '<div class="bento-card" id="secMentorSynthesis">' +
        '<div class="section-header">' +
          '<h3 class="section-title">Tổng hợp cấp nhóm &amp; Xuất Nhật ký Giám sát (.docx)</h3>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button type="button" class="pill-btn pill-soft" id="btnAutoSuggestPlan">Gợi ý tự động từ mục tiêu Mentee</button>' +
            '<button type="button" class="pill-btn pill-outline" id="btnSaveGroupSummary">Lưu nhận xét chung tuần</button>' +
          '</div>' +
        '</div>' +

        '<div class="synthesis-grid" style="margin-bottom:18px">' +
          '<div>' +
            '<label class="field-label" for="inpGroupComment">Đánh giá tiến độ chung của cả nhóm (' + esc(state.selectedWeek) + ')</label>' +
            '<textarea id="inpGroupComment" class="text-area" rows="4" placeholder="Nhận xét tổng quan nhịp độ, tinh thần phối hợp và các điểm cần lưu ý của Nhóm 5...">' + esc(groupCommentVal) + '</textarea>' +
          '</div>' +
          '<div>' +
            '<label class="field-label" for="inpGroupPlan">Định hướng đầu việc tuần tiếp theo</label>' +
            '<textarea id="inpGroupPlan" class="text-area" rows="4" placeholder="Bấm \"Gợi ý tự động từ mục tiêu Mentee\" hoặc nhập trực tiếp định hướng chốt cho tuần tới...">' + esc(groupPlanVal) + '</textarea>' +
          '</div>' +
        '</div>' +

        '<div class="export-spotlight">' +
          '<div class="export-mascot">' + window.AppMascots.chatBot() + '</div>' +
          '<div style="flex:1;min-width:220px">' +
            '<strong style="display:block;font-size:15.5px;color:var(--ink-navy)">Xuất file Word Nhật ký Giám sát (.docx)</strong>' +
            '<span style="font-size:13px;color:var(--ink-muted)">Tự động đổ dữ liệu từ NhatKy_Mentee &amp; DanhGia_Mentor của ' + esc(state.selectedWeek) + ' thành báo cáo 3 phần hoàn chỉnh.</span>' +
          '</div>' +
          '<button type="button" class="btn-primary-dark" id="btnExportDocx">' +
            '<span>Xuất file Word (.docx)</span>' +
            '<span>↓</span>' +
          '</button>' +
        '</div>' +
      '</div>';

    bindMentorEvents();
    renderCharts();
  }

  function renderMemberDetailHtml(member, diary) {
    var esc = window.AppConfig.escapeHtml;
    if (!diary) {
      return (
        '<div class="bento-card">' +
          '<div class="section-header">' +
            '<h3 class="section-title">Chi tiết Nhật ký · ' + esc(member.hoTen) + '</h3>' +
            '<span class="status-badge badge-missing">Chưa nộp ' + esc(state.selectedWeek) + '</span>' +
          '</div>' +
          '<div style="padding:20px 16px;text-align:center;color:var(--ink-muted)">' +
            '<div class="empty-momo">' + window.AppMascots.momo() + '</div>' +
            '<p style="margin:0 0 12px;font-size:14.5px">Thành viên <strong>' + esc(member.hoTen) + '</strong> chưa nộp nhật ký cho <strong>' + esc(state.selectedWeek) + '</strong>.</p>' +
            '<span class="field-hint">Bạn vẫn có thể dùng nút "Copy tin nhắn nhắc nộp" ở trên hoặc chấm điểm trực tiếp ở khung bên cạnh.</span>' +
          '</div>' +
        '</div>'
      );
    }

    var tasks = Array.isArray(diary.DanhSachDauViec) ? diary.DanhSachDauViec : [];
    var tasksHtml = tasks.length
      ? tasks.map(function (t) {
          var badgeCls = t.trangThai === 'Hoàn thành' ? 'badge-submitted' : (t.trangThai === 'Trễ' ? 'badge-urgent' : 'badge-warn');
          var linkHtml = t.link
            ? '<a class="detail-task-link" href="' + esc(window.AppConfig.safeHref(t.link)) + '" target="_blank" rel="noopener noreferrer">Mở minh chứng ↗</a>'
            : '<span style="font-size:12px;color:var(--ink-soft)">Không có link</span>';
          return (
            '<div class="detail-task-item">' +
              '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
                '<span class="status-badge ' + badgeCls + '">' + esc(t.trangThai || 'Đang làm') + '</span>' +
                '<strong style="color:var(--ink-navy)">' + esc(t.ten) + '</strong>' +
              '</div>' +
              linkHtml +
            '</div>'
          );
        }).join('')
      : '<p style="color:var(--ink-soft)">Chưa liệt kê đầu việc.</p>';

    var hasInternalBlocker = String(diary.VuongMacNoiBo || '').trim().length > 0;
    var isUrgent = diary.MucDoUuTienHoTro === 'Cần Mentor hỗ trợ gấp';

    return (
      '<div class="bento-card">' +
        '<div class="section-header">' +
          '<div>' +
            '<h3 class="section-title">Chi tiết Nhật ký · ' + esc(member.hoTen) + '</h3>' +
            '<span class="field-hint">' + esc(member.vaiTro) + ' · Nộp lúc ' + esc(diary.Timestamp) + '</span>' +
          '</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
            '<span class="status-badge badge-info">' + esc(diary.TrangThaiTienDo) + ' (' + esc(diary.TyLeHoanThanh) + '%)</span>' +
            (isUrgent ? '<span class="status-badge badge-urgent">Cần hỗ trợ gấp</span>' : '') +
          '</div>' +
        '</div>' +

        '<div class="diary-detail-block">' +
          '<h4>Phần 2 · Danh sách đầu việc (' + tasks.length + ')</h4>' +
          tasksHtml +
        '</div>' +

        '<div class="diary-detail-block">' +
          '<h4>Chi tiết công việc triển khai</h4>' +
          '<p>' + esc(diary.ChiTietCongViec || '—') + '</p>' +
        '</div>' +

        '<div class="two-col-fields" style="margin-bottom:12px">' +
          '<div class="diary-detail-block" style="margin-bottom:0">' +
            '<h4>Khó khăn kỹ thuật</h4>' +
            '<p>' + esc(diary.KhoKhanKyThuat || 'Không có') + '</p>' +
          '</div>' +
          '<div class="diary-detail-block ' + (hasInternalBlocker ? 'alert-block' : '') + '" style="margin-bottom:0">' +
            '<h4>Vướng mắc nội bộ</h4>' +
            '<p>' + esc(diary.VuongMacNoiBo || 'Không có') + '</p>' +
          '</div>' +
        '</div>' +

        '<div class="two-col-fields">' +
          '<div class="diary-detail-block ' + (isUrgent ? 'alert-block' : '') + '" style="margin-bottom:0">' +
            '<h4>Đề xuất hỗ trợ (' + esc(diary.MucDoUuTienHoTro) + ')</h4>' +
            '<p>' + esc(diary.DeXuatHoTro || 'Không có') + '</p>' +
          '</div>' +
          '<div class="diary-detail-block" style="margin-bottom:0">' +
            '<h4>Mục tiêu tuần tới</h4>' +
            '<p>' + esc(diary.MucTieuTuanToi || '—') + '</p>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderGradingFormHtml(member, evaluation) {
    var esc = window.AppConfig.escapeHtml;
    var d1 = (evaluation && evaluation.DiemThaiDo !== '' && evaluation.DiemThaiDo != null) ? Number(evaluation.DiemThaiDo) : 4;
    var d2 = (evaluation && evaluation.DiemChuDong !== '' && evaluation.DiemChuDong != null) ? Number(evaluation.DiemChuDong) : 4;
    var d3 = (evaluation && evaluation.DiemKPI !== '' && evaluation.DiemKPI != null) ? Number(evaluation.DiemKPI) : 4;
    var total = d1 + d2 + d3;

    function scoreRow(key, label, currentVal) {
      var btns = [1, 2, 3, 4, 5].map(function (n) {
        return '<button type="button" class="score-btn ' + (n === currentVal ? 'active' : '') + '" data-score-key="' + key + '" data-score-val="' + n + '">' + n + '</button>';
      }).join('');
      return (
        '<div class="rubric-row">' +
          '<span class="rubric-label">' + esc(label) + '</span>' +
          '<div class="score-pills">' + btns + '</div>' +
        '</div>'
      );
    }

    return (
      '<form class="bento-card" id="mentorGradingForm">' +
        '<div class="section-header">' +
          '<div>' +
            '<h3 class="section-title">Chấm điểm Mentor · ' + esc(member.hoTen) + '</h3>' +
            '<span class="field-hint">' + (evaluation && evaluation.UpdatedAt ? 'Cập nhật lần cuối: ' + esc(evaluation.UpdatedAt) : 'Chưa lưu đánh giá tuần này') + '</span>' +
          '</div>' +
        '</div>' +

        '<input type="hidden" id="gradeThaiDo" value="' + d1 + '" />' +
        '<input type="hidden" id="gradeChuDong" value="' + d2 + '" />' +
        '<input type="hidden" id="gradeKPI" value="' + d3 + '" />' +

        scoreRow('gradeThaiDo',  'Thái độ hợp tác (1–5)', d1) +
        scoreRow('gradeChuDong', 'Mức độ chủ động (1–5)', d2) +
        scoreRow('gradeKPI',     'Tinh thần & Tiến độ KPI (1–5)', d3) +

        '<div class="total-score-box">' +
          '<span style="font-weight:800;color:var(--ink-navy)">Tổng điểm đánh giá (' + esc(state.selectedWeek) + ')</span>' +
          '<span class="total-score-num" id="gradeTotalDisplay">' + total + ' / 15</span>' +
        '</div>' +

        '<div style="margin-bottom:12px">' +
          '<label class="field-label" for="inpDiemManh">Điểm mạnh</label>' +
          '<textarea id="inpDiemManh" class="text-area" rows="2" placeholder="Ghi nhận điểm làm tốt trong tuần...">' + esc(evaluation ? evaluation.DiemManh : '') + '</textarea>' +
        '</div>' +

        '<div style="margin-bottom:16px">' +
          '<label class="field-label" for="inpCanCaiThien">Điểm cần cải thiện</label>' +
          '<textarea id="inpCanCaiThien" class="text-area" rows="2" placeholder="Góp ý điều cần khắc phục ở tuần tới...">' + esc(evaluation ? evaluation.CanCaiThien : '') + '</textarea>' +
        '</div>' +

        '<button type="submit" class="btn-primary-dark btn-full" id="btnSaveEvaluation">' +
          '<span>Lưu đánh giá cho ' + esc(member.hoTen) + '</span>' +
          '<span>✓</span>' +
        '</button>' +
      '</form>'
    );
  }

  function renderCharts() {
    if (typeof window.Chart === 'undefined') return;

    if (state.trendChart) {
      state.trendChart.destroy();
      state.trendChart = null;
    }
    if (state.tasksChart) {
      state.tasksChart.destroy();
      state.tasksChart = null;
    }

    var mentees = getMenteesList();
    var palette = ['#2563EB', '#8B5CF6', '#109464', '#EA580C'];

    // Determine visible week range (at least up to latest week with data or Tuần 4)
    var maxWeekIdx = 3;
    state.diaries.concat(state.evaluations).forEach(function (item) {
      var idx = window.AppConfig.WEEKS.indexOf(item.Tuan);
      if (idx > maxWeekIdx) maxWeekIdx = idx;
    });
    var selIdx = window.AppConfig.WEEKS.indexOf(state.selectedWeek);
    if (selIdx > maxWeekIdx) maxWeekIdx = selIdx;
    var labels = window.AppConfig.WEEKS.slice(0, maxWeekIdx + 1);

    var datasets = mentees.map(function (m, i) {
      var data = labels.map(function (w) {
        var ev = findEvaluation(w, m.hoTen);
        return (ev && ev.TongDiem !== '' && ev.TongDiem != null) ? Number(ev.TongDiem) : null;
      });
      return {
        label: m.hoTen,
        data: data,
        borderColor: palette[i % palette.length],
        backgroundColor: state.chartType === 'bar' ? palette[i % palette.length] + 'CC' : palette[i % palette.length] + '22',
        borderWidth: 2.5,
        tension: 0.32,
        spanGaps: true,
        borderRadius: 6,
        pointRadius: 4.5,
        pointHoverRadius: 6
      };
    });

    var trendCanvas = document.getElementById('mentorTrendCanvas');
    if (trendCanvas) {
      state.trendChart = new window.Chart(trendCanvas.getContext('2d'), {
        type: state.chartType,
        data: { labels: labels, datasets: datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { boxWidth: 12, usePointStyle: true, font: { family: 'Be Vietnam Pro', size: 12 } } }
          },
          scales: {
            y: { min: 0, max: 15, ticks: { stepSize: 3 } }
          }
        }
      });
    }

    var stats = computeWeekStats(state.selectedWeek);
    var inProgress = Math.max(0, stats.activeOrLateTasks - stats.lateTasks);
    var tasksCanvas = document.getElementById('mentorTasksCanvas');
    if (tasksCanvas) {
      state.tasksChart = new window.Chart(tasksCanvas.getContext('2d'), {
        type: 'doughnut',
        data: {
          labels: ['Hoàn thành', 'Đang làm', 'Trễ'],
          datasets: [{
            data: [stats.doneTasks, inProgress, stats.lateTasks],
            backgroundColor: ['#109464', '#3B82F6', '#DC2646'],
            borderWidth: 0,
            hoverOffset: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '64%',
          plugins: {
            legend: { position: 'bottom', labels: { usePointStyle: true, font: { family: 'Be Vietnam Pro', size: 12 } } }
          }
        }
      });
    }
  }

  function bindMentorEvents() {
    document.querySelectorAll('[data-mentor-week]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.selectedWeek = btn.getAttribute('data-mentor-week');
        render();
      });
    });

    document.querySelectorAll('[data-select-member]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.selectedMember = btn.getAttribute('data-select-member');
        render();
      });
    });

    document.querySelectorAll('[data-chart-type]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.chartType = btn.getAttribute('data-chart-type');
        render();
      });
    });

    // Interactive 1-5 score pill buttons
    document.querySelectorAll('.score-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-score-key');
        var val = btn.getAttribute('data-score-val');
        var hiddenInp = document.getElementById(key);
        if (hiddenInp) hiddenInp.value = val;

        var row = btn.closest('.rubric-row');
        if (row) {
          row.querySelectorAll('.score-btn').forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
        }
        var d1 = Number((document.getElementById('gradeThaiDo') || {}).value || 0);
        var d2 = Number((document.getElementById('gradeChuDong') || {}).value || 0);
        var d3 = Number((document.getElementById('gradeKPI') || {}).value || 0);
        var totalEl = document.getElementById('gradeTotalDisplay');
        if (totalEl) totalEl.textContent = (d1 + d2 + d3) + ' / 15';
      });
    });

    var gradingForm = document.getElementById('mentorGradingForm');
    if (gradingForm) {
      gradingForm.addEventListener('submit', function (e) {
        e.preventDefault();
        handleSaveMemberEvaluation();
      });
    }

    var btnSuggest = document.getElementById('btnAutoSuggestPlan');
    if (btnSuggest) {
      btnSuggest.addEventListener('click', function () {
        var planEl = document.getElementById('inpGroupPlan');
        if (planEl) {
          planEl.value = buildSuggestedNextWeekPlan(state.selectedWeek);
          if (state.toastFn) state.toastFn('Đã tổng hợp mục tiêu từ nhật ký của các Mentee.', 'info');
        }
      });
    }

    var btnSaveGroup = document.getElementById('btnSaveGroupSummary');
    if (btnSaveGroup) {
      btnSaveGroup.addEventListener('click', handleSaveGroupSummary);
    }

    var btnExport = document.getElementById('btnExportDocx');
    if (btnExport) {
      btnExport.addEventListener('click', handleExportDocx);
    }

    var btnCopyRem = document.getElementById('btnCopyReminder');
    if (btnCopyRem) {
      btnCopyRem.addEventListener('click', openReminderModal);
    }
  }

  async function handleSaveMemberEvaluation() {
    var btn = document.getElementById('btnSaveEvaluation');
    if (btn) btn.disabled = true;

    var payload = {
      mode: 'member',
      tuan: state.selectedWeek,
      hoTen: state.selectedMember,
      diemThaiDo: Number((document.getElementById('gradeThaiDo') || {}).value || 4),
      diemChuDong: Number((document.getElementById('gradeChuDong') || {}).value || 4),
      diemKPI: Number((document.getElementById('gradeKPI') || {}).value || 4),
      diemManh: (document.getElementById('inpDiemManh') || {}).value || '',
      canCaiThien: (document.getElementById('inpCanCaiThien') || {}).value || '',
      nhanXetChungNhom: (document.getElementById('inpGroupComment') || {}).value || '',
      dinhHuongTuanToi: (document.getElementById('inpGroupPlan') || {}).value || ''
    };

    try {
      await window.AppApi.saveMentorEvaluation(state.session.passcode, payload);
      await reloadDashboardData(true);
      if (state.toastFn) state.toastFn('Đã lưu điểm & nhận xét cho ' + state.selectedMember + '!', 'success');
    } catch (err) {
      if (state.toastFn) state.toastFn(err.message || 'Lưu đánh giá thất bại.', 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function handleSaveGroupSummary() {
    var btn = document.getElementById('btnSaveGroupSummary');
    if (btn) btn.disabled = true;

    var payload = {
      mode: 'group_summary',
      tuan: state.selectedWeek,
      nhanXetChungNhom: (document.getElementById('inpGroupComment') || {}).value || '',
      dinhHuongTuanToi: (document.getElementById('inpGroupPlan') || {}).value || ''
    };

    try {
      await window.AppApi.saveMentorEvaluation(state.session.passcode, payload);
      await reloadDashboardData(true);
      if (state.toastFn) state.toastFn('Đã lưu nhận xét chung & định hướng ' + state.selectedWeek + '.', 'success');
    } catch (err) {
      if (state.toastFn) state.toastFn(err.message || 'Không thể lưu nhận xét chung.', 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function handleExportDocx() {
    var mentees = getMenteesList();
    var memberRows = mentees.map(function (m) {
      return {
        hoTen: m.hoTen,
        vaiTro: m.vaiTro,
        diary: findDiary(state.selectedWeek, m.hoTen),
        evaluation: findEvaluation(state.selectedWeek, m.hoTen)
      };
    });

    var groupComment = (document.getElementById('inpGroupComment') || {}).value || '';
    var groupPlan = (document.getElementById('inpGroupPlan') || {}).value || '';

    try {
      var fileName = await window.ExportDocx.exportWeeklyReport({
        week: state.selectedWeek,
        mentorName: state.session.hoTen,
        members: memberRows,
        nhanXetChungNhom: groupComment,
        dinhHuongTuanToi: groupPlan
      });
      if (state.toastFn) state.toastFn('Đã xuất thành công ' + fileName, 'success');
    } catch (err) {
      if (state.toastFn) state.toastFn(err.message || 'Xuất file Word thất bại.', 'error');
    }
  }

  function openReminderModal() {
    var stats = computeWeekStats(state.selectedWeek);
    var modal = document.getElementById('modalReminder');
    var meta = document.getElementById('reminderMeta');
    var textarea = document.getElementById('reminderTextarea');
    if (!modal || !textarea) return;

    if (stats.missing.length === 0) {
      meta.textContent = 'Tuyệt vời! Cả 4 thành viên đã nộp đầy đủ nhật ký ' + state.selectedWeek + '.';
      textarea.value = 'Chào Nhóm 5, Mentor đã ghi nhận cả 4/4 bạn đã hoàn thành nộp nhật ký ' + state.selectedWeek + '. Cảm ơn cả nhóm!';
    } else {
      var listStr = stats.missing.map(function (m) { return '- ' + m.hoTen + ' (' + m.vaiTro + ')'; }).join('\n');
      meta.textContent = 'Có ' + stats.missing.length + ' thành viên chưa nộp nhật ký ' + state.selectedWeek + ':';
      textarea.value =
        'Chào các bạn Nhóm 5,\n' +
        'Hiện tại Mentor kiểm tra thấy các bạn sau chưa nộp Nhật ký dự án ' + state.selectedWeek + ':\n' +
        listStr + '\n\n' +
        'Các bạn vui lòng truy cập web và hoàn thành nhật ký sớm để Mentor tổng hợp tiến độ và hỗ trợ kịp thời nhé!';
    }
    modal.hidden = false;
  }

  async function reloadDashboardData(silent) {
    if (!state.session) return;
    try {
      var res = await window.AppApi.getMentorDashboard(state.session.passcode);
      state.users = res.users || [];
      state.diaries = res.diaries || [];
      state.evaluations = res.evaluations || [];
      if (!state.selectedWeekInitialized) {
        state.selectedWeek = pickLatestActiveWeek();
        state.selectedWeekInitialized = true;
      }
      render();
      if (!silent && state.toastFn) state.toastFn('Đã tải dữ liệu Dashboard mới nhất.', 'success');
    } catch (err) {
      if (state.toastFn) state.toastFn(err.message || 'Không thể tải Dashboard Mentor.', 'error');
    }
  }

  function mount(session, toastFn, onBadgeCountChange) {
    state.session = session;
    state.toastFn = toastFn;
    state.onBadgeCountChange = onBadgeCountChange;
    state.selectedWeekInitialized = false;
    reloadDashboardData(true);
  }

  function scrollToSection(sectionId) {
    var el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return {
    mount: mount,
    refresh: function () { return reloadDashboardData(false); },
    exportDocx: handleExportDocx,
    scrollToSection: scrollToSection
  };
})();

/**
 * Xuất file Word (.docx) Báo cáo Nhật ký Giám sát Tuần cho Nhóm 5
 * Sử dụng thư viện docx.js (window.docx v8.5.0) chạy trực tiếp trên trình duyệt.
 */
window.ExportDocx = (function () {
  function splitLinesParagraphs(text, opts) {
    var d = window.docx;
    var lines = String(text || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lines.length) {
      return [
        new d.Paragraph({
          spacing: { after: 60 },
          children: [new d.TextRun({ text: '—', color: '64748B', size: 20, font: 'Calibri' })]
        })
      ];
    }
    return lines.map(function (line) {
      return new d.Paragraph({
        spacing: { after: 60 },
        children: [
          new d.TextRun(Object.assign({
            text: line,
            size: 20,
            font: 'Calibri',
            color: '1E293B'
          }, opts || {}))
        ]
      });
    });
  }

  function headerCell(text, widthPct) {
    var d = window.docx;
    return new d.TableCell({
      width: { size: widthPct, type: d.WidthType.PERCENTAGE },
      shading: { fill: '0D234B', type: d.ShadingType.CLEAR, color: 'auto' },
      verticalAlign: d.VerticalAlign.CENTER,
      margins: { top: 110, bottom: 110, left: 120, right: 120 },
      children: [
        new d.Paragraph({
          alignment: d.AlignmentType.LEFT,
          children: [
            new d.TextRun({
              text: text,
              bold: true,
              color: 'FFFFFF',
              size: 20,
              font: 'Calibri'
            })
          ]
        })
      ]
    });
  }

  function bodyCell(childrenParagraphs, widthPct, bgHex) {
    var d = window.docx;
    return new d.TableCell({
      width: { size: widthPct, type: d.WidthType.PERCENTAGE },
      shading: bgHex ? { fill: bgHex, type: d.ShadingType.CLEAR, color: 'auto' } : undefined,
      verticalAlign: d.VerticalAlign.TOP,
      margins: { top: 100, bottom: 100, left: 110, right: 110 },
      children: childrenParagraphs
    });
  }

  function sectionHeading(title) {
    var d = window.docx;
    return new d.Paragraph({
      spacing: { before: 260, after: 120 },
      border: {
        bottom: { color: 'CBD5E1', space: 4, style: d.BorderStyle.SINGLE, size: 6 }
      },
      children: [
        new d.TextRun({
          text: title,
          bold: true,
          size: 25,
          color: '0D234B',
          font: 'Calibri'
        })
      ]
    });
  }

  function calloutBox(label, contentText, fillHex) {
    var d = window.docx;
    var paragraphs = [
      new d.Paragraph({
        spacing: { after: 60 },
        children: [
          new d.TextRun({
            text: label,
            bold: true,
            size: 21,
            color: '0D234B',
            font: 'Calibri'
          })
        ]
      })
    ].concat(splitLinesParagraphs(contentText || 'Chưa có ghi chú.'));

    return new d.Table({
      width: { size: 100, type: d.WidthType.PERCENTAGE },
      borders: {
        top:    { style: d.BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
        bottom: { style: d.BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
        left:   { style: d.BorderStyle.SINGLE, size: 18, color: '2563EB' },
        right:  { style: d.BorderStyle.SINGLE, size: 4, color: 'CBD5E1' }
      },
      rows: [
        new d.TableRow({
          children: [
            new d.TableCell({
              width: { size: 100, type: d.WidthType.PERCENTAGE },
              shading: { fill: fillHex || 'F8FAFC', type: d.ShadingType.CLEAR, color: 'auto' },
              margins: { top: 120, bottom: 120, left: 160, right: 140 },
              children: paragraphs
            })
          ]
        })
      ]
    });
  }

  async function exportWeeklyReport(data) {
    var d = window.docx;
    if (!d || !d.Document || !d.Packer) {
      throw new Error('Thư viện docx.js chưa tải xong. Vui lòng kiểm tra kết nối mạng và thử lại.');
    }

    var week = data.week || 'Tuần 1';
    var mentorName = data.mentorName || 'Nguyễn Văn Bảo';
    var members = data.members || []; // [{ hoTen, vaiTro, diary, evaluation }]
    var groupComment = data.nhanXetChungNhom || '';
    var groupPlan = data.dinhHuongTuanToi || '';

    var tableBorders = {
      top:        { style: d.BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      bottom:     { style: d.BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      left:       { style: d.BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      right:      { style: d.BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      insideHorizontal: { style: d.BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
      insideVertical:   { style: d.BorderStyle.SINGLE, size: 4, color: 'E2E8F0' }
    };

    // PHẦN I: Bảng tổng hợp đầu việc, người phụ trách, trạng thái, KPI & vướng mắc
    var part1Rows = [
      new d.TableRow({
        tableHeader: true,
        children: [
          headerCell('Thành viên / Vai trò', 18),
          headerCell('Tiến độ & KPI', 16),
          headerCell('Danh sách đầu việc & Minh chứng', 32),
          headerCell('Khó khăn & Vướng mắc', 20),
          headerCell('Đề xuất hỗ trợ', 14)
        ]
      })
    ];

    members.forEach(function (m, idx) {
      var bg = idx % 2 === 1 ? 'F8FAFC' : undefined;
      var diary = m.diary;

      var nameParas = [
        new d.Paragraph({
          spacing: { after: 40 },
          children: [new d.TextRun({ text: m.hoTen, bold: true, size: 20, font: 'Calibri', color: '0D234B' })]
        }),
        new d.Paragraph({
          children: [new d.TextRun({ text: m.vaiTro, size: 18, font: 'Calibri', color: '64748B' })]
        })
      ];

      if (!diary) {
        part1Rows.push(new d.TableRow({
          children: [
            bodyCell(nameParas, 18, bg),
            bodyCell(splitLinesParagraphs('Chưa nộp nhật ký', { color: 'DC2646', bold: true }), 16, bg),
            bodyCell(splitLinesParagraphs('—'), 32, bg),
            bodyCell(splitLinesParagraphs('—'), 20, bg),
            bodyCell(splitLinesParagraphs('—'), 14, bg)
          ]
        }));
        return;
      }

      var kpiParas = [
        new d.Paragraph({
          spacing: { after: 40 },
          children: [new d.TextRun({ text: diary.TrangThaiTienDo || '—', bold: true, size: 20, font: 'Calibri', color: '0D234B' })]
        }),
        new d.Paragraph({
          spacing: { after: 40 },
          children: [new d.TextRun({ text: 'Hoàn thành: ' + (diary.TyLeHoanThanh || 0) + '%', size: 19, font: 'Calibri' })]
        }),
        new d.Paragraph({
          children: [new d.TextRun({ text: 'Nộp: ' + (diary.Timestamp || '—'), size: 17, font: 'Calibri', color: '64748B' })]
        })
      ];

      var tasks = Array.isArray(diary.DanhSachDauViec) ? diary.DanhSachDauViec : [];
      var taskParas = [];
      if (tasks.length) {
        tasks.forEach(function (t) {
          var line = '• [' + (t.trangThai || 'Đang làm') + '] ' + (t.ten || 'Đầu việc');
          if (t.link) line += ' (' + t.link + ')';
          taskParas.push(new d.Paragraph({
            spacing: { after: 50 },
            children: [new d.TextRun({ text: line, size: 19, font: 'Calibri' })]
          }));
        });
      }
      if (diary.ChiTietCongViec) {
        taskParas.push(new d.Paragraph({
          spacing: { before: 40 },
          children: [
            new d.TextRun({ text: 'Chi tiết: ', bold: true, size: 18, font: 'Calibri', color: '475569' }),
            new d.TextRun({ text: diary.ChiTietCongViec, size: 18, font: 'Calibri', color: '334155' })
          ]
        }));
      }
      if (!taskParas.length) taskParas = splitLinesParagraphs('—');

      var blockerParas = [];
      if (diary.KhoKhanKyThuat) {
        blockerParas.push(new d.Paragraph({
          spacing: { after: 50 },
          children: [
            new d.TextRun({ text: 'Kỹ thuật: ', bold: true, size: 18, font: 'Calibri' }),
            new d.TextRun({ text: diary.KhoKhanKyThuat, size: 19, font: 'Calibri' })
          ]
        }));
      }
      if (diary.VuongMacNoiBo) {
        blockerParas.push(new d.Paragraph({
          spacing: { after: 50 },
          children: [
            new d.TextRun({ text: 'Nội bộ: ', bold: true, size: 18, font: 'Calibri', color: 'B91C1C' }),
            new d.TextRun({ text: diary.VuongMacNoiBo, size: 19, font: 'Calibri', color: '991B1B' })
          ]
        }));
      }
      if (!blockerParas.length) blockerParas = splitLinesParagraphs('Không có');

      var supportText = (diary.MucDoUuTienHoTro === 'Cần Mentor hỗ trợ gấp' ? '[KHẨN CẤP] ' : '') +
        (diary.DeXuatHoTro || 'Bình thường');

      part1Rows.push(new d.TableRow({
        children: [
          bodyCell(nameParas, 18, bg),
          bodyCell(kpiParas, 16, bg),
          bodyCell(taskParas, 32, bg),
          bodyCell(blockerParas, 20, bg),
          bodyCell(splitLinesParagraphs(supportText), 14, bg)
        ]
      }));
    });

    // PHẦN II: Bảng điểm 3 tiêu chí, tổng điểm /15, điểm mạnh & cần cải thiện
    var part2Rows = [
      new d.TableRow({
        tableHeader: true,
        children: [
          headerCell('Họ và tên', 18),
          headerCell('Vai trò', 12),
          headerCell('Thái độ (/5)', 9),
          headerCell('Chủ động (/5)', 10),
          headerCell('KPI (/5)', 8),
          headerCell('Tổng (/15)', 9),
          headerCell('Điểm mạnh', 17),
          headerCell('Cần cải thiện', 17)
        ]
      })
    ];

    var scoreSum = 0;
    var scoreCount = 0;
    members.forEach(function (m, idx) {
      var bg = idx % 2 === 1 ? 'F8FAFC' : undefined;
      var ev = m.evaluation;
      var hasScore = ev && ev.TongDiem !== '' && ev.TongDiem !== null && ev.TongDiem !== undefined;
      if (hasScore) {
        scoreSum += Number(ev.TongDiem);
        scoreCount++;
      }

      part2Rows.push(new d.TableRow({
        children: [
          bodyCell(splitLinesParagraphs(m.hoTen, { bold: true, color: '0D234B' }), 18, bg),
          bodyCell(splitLinesParagraphs(m.vaiTro), 12, bg),
          bodyCell(splitLinesParagraphs(hasScore ? String(ev.DiemThaiDo) : '—'), 9, bg),
          bodyCell(splitLinesParagraphs(hasScore ? String(ev.DiemChuDong) : '—'), 10, bg),
          bodyCell(splitLinesParagraphs(hasScore ? String(ev.DiemKPI) : '—'), 8, bg),
          bodyCell(splitLinesParagraphs(hasScore ? (ev.TongDiem + '/15') : '—', { bold: true, color: '0D234B' }), 9, bg),
          bodyCell(splitLinesParagraphs(ev ? ev.DiemManh : ''), 17, bg),
          bodyCell(splitLinesParagraphs(ev ? ev.CanCaiThien : ''), 17, bg)
        ]
      }));
    });

    var avgText = scoreCount > 0 ? (scoreSum / scoreCount).toFixed(2) + ' / 15' : 'Chưa chấm điểm';

    // PHẦN III: Bảng định hướng đầu việc ưu tiên tuần tiếp theo
    var part3Rows = [
      new d.TableRow({
        tableHeader: true,
        children: [
          headerCell('Thành viên', 22),
          headerCell('Mục tiêu tuần tới (Mentee đề xuất)', 53),
          headerCell('Mức độ ưu tiên hỗ trợ', 25)
        ]
      })
    ];

    members.forEach(function (m, idx) {
      var bg = idx % 2 === 1 ? 'F8FAFC' : undefined;
      var diary = m.diary;
      part3Rows.push(new d.TableRow({
        children: [
          bodyCell(splitLinesParagraphs(m.hoTen + ' (' + m.vaiTro + ')', { bold: true }), 22, bg),
          bodyCell(splitLinesParagraphs(diary ? diary.MucTieuTuanToi : 'Chưa nộp nhật ký'), 53, bg),
          bodyCell(splitLinesParagraphs(diary ? diary.MucDoUuTienHoTro : '—'), 25, bg)
        ]
      }));
    });

    var exportDateStr = new Date().toLocaleString('vi-VN');
    var doc = new d.Document({
      creator: mentorName,
      title: 'Nhật ký Giám sát Dự án Nhóm 5 - ' + week,
      sections: [
        {
          properties: {
            page: {
              margin: { top: 900, right: 900, bottom: 900, left: 900 }
            }
          },
          children: [
            new d.Paragraph({
              alignment: d.AlignmentType.CENTER,
              spacing: { after: 60 },
              children: [
                new d.TextRun({
                  text: 'BÁO CÁO NHẬT KÝ GIÁM SÁT DỰ ÁN TUẦN — NHÓM 5',
                  bold: true,
                  size: 32,
                  color: '0D234B',
                  font: 'Calibri'
                })
              ]
            }),
            new d.Paragraph({
              alignment: d.AlignmentType.CENTER,
              spacing: { after: 220 },
              children: [
                new d.TextRun({
                  text: 'Kỳ báo cáo: ' + week + '  |  Mentor giám sát: ' + mentorName + '  |  Xuất lúc: ' + exportDateStr,
                  size: 20,
                  color: '475569',
                  font: 'Calibri'
                })
              ]
            }),

            sectionHeading('PHẦN I. TỔNG HỢP ĐẦU VIỆC, KẾT QUẢ KPI VÀ VƯỚNG MẮC CẢ NHÓM'),
            new d.Table({
              width: { size: 100, type: d.WidthType.PERCENTAGE },
              borders: tableBorders,
              rows: part1Rows
            }),
            new d.Paragraph({ spacing: { before: 140, after: 40 }, children: [] }),
            calloutBox('Nhận xét tiến độ chung của cả nhóm (Mentor):', groupComment, 'F1F5F9'),

            sectionHeading('PHẦN II. BẢNG ĐIỂM ĐÁNH GIÁ & NHẬN XÉT CHI TIẾT THÀNH VIÊN'),
            new d.Table({
              width: { size: 100, type: d.WidthType.PERCENTAGE },
              borders: tableBorders,
              rows: part2Rows
            }),
            new d.Paragraph({
              spacing: { before: 120, after: 80 },
              children: [
                new d.TextRun({ text: 'Điểm trung bình cả nhóm (' + week + '): ', bold: true, size: 21, font: 'Calibri', color: '0D234B' }),
                new d.TextRun({ text: avgText, bold: true, size: 21, font: 'Calibri', color: '2563EB' })
              ]
            }),

            sectionHeading('PHẦN III. ĐỊNH HƯỚNG ĐẦU VIỆC ƯU TIÊN CHO TUẦN TIẾP THEO'),
            new d.Table({
              width: { size: 100, type: d.WidthType.PERCENTAGE },
              borders: tableBorders,
              rows: part3Rows
            }),
            new d.Paragraph({ spacing: { before: 140, after: 40 }, children: [] }),
            calloutBox('Định hướng đầu việc ưu tiên tuần tiếp theo (Mentor chốt):', groupPlan, 'FEF9C3')
          ]
        }
      ]
    });

    var blob = await d.Packer.toBlob(doc);
    var safeWeek = week.replace(/\s+/g, '_').replace(/[^\w\-]/g, '') || 'Tuan';
    var fileName = 'NhatKy_GiamSat_Nhom5_' + safeWeek + '.docx';

    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);

    return fileName;
  }

  return {
    exportWeeklyReport: exportWeeklyReport
  };
})();

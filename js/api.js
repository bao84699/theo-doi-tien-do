/**
 * Tầng giao tiếp API với Google Apps Script Web App.
 * Dùng Content-Type: text/plain;charset=utf-8 để tránh CORS preflight khi gọi script.google.com.
 */
window.AppApi = (function () {
  async function postAction(action, bodyPayload) {
    var apiUrl = window.AppConfig.getApiUrl();
    var payload = Object.assign({ action: action }, bodyPayload || {});

    if (!apiUrl) {
      throw new Error('Chưa cấu hình URL Google Apps Script. Hãy bấm nút kết nối để dán URL Web App.');
    }

    var resp;
    try {
      resp = await fetch(apiUrl, {
        method: 'POST',
        mode: 'cors',
        redirect: 'follow',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify(payload)
      });
    } catch (networkErr) {
      throw new Error('Không thể kết nối đến Google Apps Script. Vui lòng kiểm tra lại URL Web App hoặc mạng.');
    }

    var text = await resp.text();
    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (parseErr) {
      throw new Error('Phản hồi từ Google Apps Script không phải JSON hợp lệ (hãy kiểm tra quyền triển khai "Anyone").');
    }

    if (!parsed || parsed.ok === false) {
      throw new Error((parsed && parsed.error) || 'Yêu cầu thất bại.');
    }
    return parsed;
  }

  async function pingUrl(url) {
    var target = String(url || '').trim();
    if (!target) {
      throw new Error('Vui lòng nhập URL Web App.');
    }
    var resp = await fetch(target, { method: 'GET', mode: 'cors', redirect: 'follow' });
    var text = await resp.text();
    var data = JSON.parse(text);
    if (!data || !data.ok) {
      throw new Error((data && data.error) || 'Web App không phản hồi hợp lệ.');
    }
    return data;
  }

  return {
    verifyPasscode: function (passcode) {
      return postAction('verify_passcode', { passcode: passcode });
    },
    getMenteeDiary: function (passcode) {
      return postAction('get_mentee_diary', { passcode: passcode });
    },
    submitDiary: function (passcode, diary) {
      return postAction('submit_diary', { passcode: passcode, diary: diary });
    },
    getMentorDashboard: function (passcode) {
      return postAction('get_mentor_dashboard', { passcode: passcode });
    },
    saveMentorEvaluation: function (passcode, evaluation) {
      return postAction('save_mentor_evaluation', { passcode: passcode, evaluation: evaluation });
    },
    pingUrl: pingUrl
  };
})();

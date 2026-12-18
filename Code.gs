/** 인수분해 대결 응답 수합 — 학생이 [공격!]을 누를 때마다 이 시트의 '응답' 탭에 한 줄씩 쌓인다. */
const SHEET_NAME = '응답';
// HEADERS[0]은 제출 시각, 그 뒤는 FIELDS와 한 칸씩 짝. FIELDS = 보내는 쪽(script.js)이 쓰는 이름
const HEADERS = ['제출 시각', '반', '번호', '대결 종류', '문제 번호', '유형', '문제', '학생 답', '결과'];
const FIELDS  = ['class', 'number', 'mode', 'pno', 'type', 'eq', 'answer', 'result'];
const NUMBER_FIELDS = ['class', 'number', 'pno'];   // 시트에서 숫자로 정렬되게

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);   // 여러 학생이 동시에 제출해도 줄이 섞이지 않게
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    const p = (e && e.parameter) || {};
    if (FIELDS.every(function (k) { return !p[k]; })) return ContentService.createTextOutput('empty');   // 빈 제출은 적지 않는다
    sheet.appendRow([new Date()].concat(FIELDS.map(function (k) {
      const v = clean(p[k]);
      return NUMBER_FIELDS.indexOf(k) >= 0 && /^\d{1,3}$/.test(v) ? Number(v) : v;
    })));
    ensureSummary(ss);
    return ContentService.createTextOutput('ok');
  } finally {
    lock.releaseLock();
  }
}

// 웹 앱 주소를 브라우저로 열었을 때 보이는 확인 문구
function doGet() {
  return ContentService.createTextOutput('응답 수합 서버가 작동 중입니다.');
}

// =, +, -, @ 로 시작하는 입력이 수식으로 실행되지 않게 앞에 ' 를 붙인다
function clean(v) {
  const s = String(v == null ? '' : v).slice(0, 5000);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

// '학생별' · '문제별' 탭 — 처음 제출 때 한 번 만들고, 이후엔 수식이 알아서 다시 계산한다
// 응답 탭: A 제출 시각, B 반, C 번호, D 대결 종류, E 문제 번호, F 유형, G 문제, H 학생 답, I 결과
function ensureSummary(ss) {
  const R = "'" + SHEET_NAME + "'!";
  if (!ss.getSheetByName('학생별')) {
    const s = ss.insertSheet('학생별');
    s.getRange('A1:E1').setValues([['반', '번호', '제출 수', '오답 수', '정답률']]);
    s.getRange('A2').setFormula('=IFERROR(SORT(UNIQUE(FILTER({' + R + 'B2:B,' + R + 'C2:C},' + R + 'B2:B<>"")),1,TRUE,2,TRUE),"")');
    s.getRange('C2').setFormula('=ARRAYFORMULA(IF(A2:A="","",COUNTIFS(' + R + 'B2:B,A2:A,' + R + 'C2:C,B2:B)))');
    s.getRange('D2').setFormula('=ARRAYFORMULA(IF(A2:A="","",C2:C-COUNTIFS(' + R + 'B2:B,A2:A,' + R + 'C2:C,B2:B,' + R + 'I2:I,"O")))');
    s.getRange('E2').setFormula('=ARRAYFORMULA(IF(A2:A="","",(C2:C-D2:D)/C2:C))');
    s.getRange('E2:E').setNumberFormat('0%');
    s.setFrozenRows(1);
  }
  if (!ss.getSheetByName('문제별')) {
    const s = ss.insertSheet('문제별');
    s.getRange('A1:F1').setValues([['문제 번호', '유형', '문제', '제출 수', '오답 수', '정답률']]);
    s.getRange('A2').setFormula('=IFERROR(SORT(UNIQUE(FILTER({' + R + 'E2:E,' + R + 'F2:F,' + R + 'G2:G},' + R + 'E2:E<>"")),1,TRUE),"")');
    s.getRange('D2').setFormula('=ARRAYFORMULA(IF(A2:A="","",COUNTIFS(' + R + 'E2:E,A2:A)))');
    s.getRange('E2').setFormula('=ARRAYFORMULA(IF(A2:A="","",D2:D-COUNTIFS(' + R + 'E2:E,A2:A,' + R + 'I2:I,"O")))');
    s.getRange('F2').setFormula('=ARRAYFORMULA(IF(A2:A="","",(D2:D-E2:E)/D2:D))');
    s.getRange('F2:F').setNumberFormat('0%');
    s.setFrozenRows(1);
  }
}

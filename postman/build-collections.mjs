// Generates the SIMS Postman collections from one source so the shared auth scripts stay identical.
// Run: node postman/build-collections.mjs   (writes postman/collections/*.json)
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------- shared scripts

// Spring Security (SecurityConfig): SIMS_SESSION is an HttpOnly session cookie the Postman cookie jar keeps;
// XSRF-TOKEN is a readable cookie that every POST/PUT/DELETE must echo in X-XSRF-TOKEN.
const collectionPrerequest = [
  "const method = pm.request.method.toUpperCase();",
  "if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {",
  "  const token = pm.collectionVariables.get('xsrfToken');",
  "  if (token) pm.request.headers.upsert({ key: 'X-XSRF-TOKEN', value: token });",
  "}",
];

const collectionTest = [
  "// Keep the latest XSRF-TOKEN the server wrote (login and logout rotate it).",
  "pm.response.headers.all()",
  "  .filter(h => h.key.toLowerCase() === 'set-cookie')",
  "  .forEach(h => {",
  "    const m = /^XSRF-TOKEN=([^;]*)/.exec(h.value);",
  "    if (m) pm.collectionVariables.set('xsrfToken', decodeURIComponent(m[1]));",
  "  });",
];

// ---------------------------------------------------------------- helpers

const script = (type, lines) => ({ listen: type, script: { type: 'text/javascript', exec: lines } });

function url(path, query = []) {
  const [p] = path.split('?');
  return {
    raw: '{{baseUrl}}' + p + (query.length ? '?' + query.map(q => `${q.key}=${q.value}`).join('&') : ''),
    host: ['{{baseUrl}}'],
    path: p.replace(/^\//, '').split('/'),
    ...(query.length ? { query } : {}),
  };
}

/**
 * One request. opts: body (object or raw string), form (multipart fields), query, tests (lines),
 * pre (lines), desc (markdown).
 */
function req(name, method, path, opts = {}) {
  const request = { method, header: [], url: url(path, opts.query || []) };
  if (opts.desc) request.description = opts.desc;
  if (opts.body !== undefined) {
    request.header.push({ key: 'Content-Type', value: 'application/json' });
    request.body = {
      mode: 'raw',
      raw: typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body, null, 2),
      options: { raw: { language: 'json' } },
    };
  }
  if (opts.form) request.body = { mode: 'formdata', formdata: opts.form };
  const event = [];
  if (opts.pre) event.push(script('prerequest', opts.pre));
  if (opts.tests) event.push(script('test', opts.tests));
  return { name, ...(event.length ? { event } : {}), request };
}

const folder = (name, description, item, extra = {}) => ({ name, description, item, ...extra });
const q = (key, value, description) => ({ key, value, ...(description ? { description } : {}) });
const text = (key, value, description) => ({ key, value, type: 'text', ...(description ? { description } : {}) });
const file = (key, description) => ({ key, type: 'file', src: [], description });

// Test snippets
const status = (code) => `pm.test('HTTP ${code}', () => pm.response.to.have.status(${code}));`;
const problem = (code, http) => [
  status(http),
  `pm.test('Mã lỗi ${code}', () => pm.expect(pm.response.json().code).to.eql('${code}'));`,
];
const skipUnless = (variable, why) => [
  `if (!pm.collectionVariables.get('${variable}')) {`,
  `  console.log('Bỏ qua: ${why}');`,
  '  pm.execution.skipRequest();',
  '}',
];
const save = (variable, expr) =>
  `{ const v = (() => { try { return ${expr}; } catch (e) { return undefined; } })(); ` +
  `pm.collectionVariables.set('${variable}', v === undefined || v === null ? '' : String(v)); }`;

function login(roleLabel, emailVar, role) {
  return req(`Đăng nhập ${roleLabel}`, 'POST', '/auth/login', {
    body: '{\n  "email": "{{' + emailVar + '}}",\n  "password": "{{seedPassword}}"\n}',
    pre: [
      "if (!pm.variables.get('seedPassword')) {",
      "  throw new Error('Chưa đặt biến seedPassword (giá trị SIMS_SEED_PASSWORD) trong environment.');",
      '}',
    ],
    tests: [
      status(200),
      `pm.test('Vai trò ${role}', () => pm.expect(pm.response.json().role).to.eql('${role}'));`,
    ],
  });
}

const logout = req('Đăng xuất', 'POST', '/auth/logout', { tests: [status(204)] });
const csrf = req('Lấy CSRF token', 'GET', '/auth/csrf', {
  tests: [status(204), "pm.test('Đã có XSRF-TOKEN', () => pm.expect(pm.collectionVariables.get('xsrfToken')).to.not.be.empty);"],
});

function forbidden(name, method, path, opts = {}) {
  return req(`[403] ${name}`, method, path, { ...opts, tests: problem('FORBIDDEN', 403) });
}

const isoDays = [
  "const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };",
];

const postingBody = (title) => ({
  termId: '{{openTermId}}',
  title,
  description: 'Tham gia phát triển và kiểm thử API cho hệ thống nội bộ.',
  requirements: 'Sinh viên năm 3 trở lên, biết Java hoặc JavaScript.',
  slots: 2,
  location: 'TP. Hồ Chí Minh',
  workMode: 'HYBRID',
  applicationDeadline: '{{deadline}}',
  startDate: '{{startDate}}',
  endDate: '{{endDate}}',
});
const postingRaw = (title, extra = {}) => JSON.stringify({ ...postingBody(title), ...extra }, null, 2)
  .replace('"{{openTermId}}"', '{{openTermId}}').replace('"{{postingAVersion}}"', '{{postingAVersion}}');

// ---------------------------------------------------------------- scenario collection

const scenario = [
  folder('00 · Khởi tạo và xác thực (X-01)', 'Lấy CSRF token, kiểm tra đăng nhập sai và truy cập khi chưa đăng nhập (FR-01, FR-02, NFR-09).', [
    csrf,
    req('[401] /auth/me khi chưa đăng nhập', 'GET', '/auth/me', { tests: problem('UNAUTHENTICATED', 401) }),
    req('[401] Danh sách thực tập khi chưa đăng nhập', 'GET', '/placements', { tests: problem('UNAUTHENTICATED', 401) }),
    req('[403] Đăng nhập thiếu header CSRF', 'POST', '/auth/login', {
      body: '{\n  "email": "{{studentEmail}}",\n  "password": "{{seedPassword}}"\n}',
      pre: ["pm.request.headers.remove('X-XSRF-TOKEN');"],
      tests: problem('CSRF', 403),
    }),
    req('[401] Sai mật khẩu', 'POST', '/auth/login', {
      body: '{\n  "email": "{{studentEmail}}",\n  "password": "sai-mat-khau-123"\n}',
      tests: problem('INVALID_CREDENTIALS', 401),
    }),
    req('[422] Email sai định dạng', 'POST', '/auth/login', {
      body: { email: 'khong-phai-email', password: 'x' },
      tests: [...problem('VALIDATION', 422), "pm.test('Lỗi ở trường email', () => pm.expect(pm.response.json().fieldErrors.map(f => f.field)).to.include('email'));"],
    }),
  ]),

  folder('01 · Sinh viên', 'Đăng nhập `{{studentEmail}}`: hồ sơ (S-02), tin tuyển dụng, đơn, kỳ thực tập của tôi, mốc, báo cáo, tài liệu, kết quả. Cuối cùng kiểm tra các API sinh viên không được gọi.', [
    login('Sinh viên', 'studentEmail', 'STUDENT'),
    req('Phiên hiện tại', 'GET', '/auth/me', { tests: [status(200), "pm.test('Có email', () => pm.expect(pm.response.json().email).to.eql(pm.variables.get('studentEmail')));"] }),
    req('Hồ sơ của tôi (S-02)', 'GET', '/me/student-profile', {
      tests: [status(200), "pm.collectionVariables.set('profileBody', JSON.stringify(pm.response.json()));"],
    }),
    req('Lưu hồ sơ (giữ nguyên giá trị)', 'PUT', '/me/student-profile', {
      desc: 'Gửi lại đúng giá trị vừa đọc, kèm `version` để kiểm tra khóa lạc quan. Hồ sơ chỉ tăng version.',
      body: '{{profileBody}}',
      tests: [status(200)],
    }),
    req('[422] Lưu hồ sơ thiếu trường bắt buộc', 'PUT', '/me/student-profile', {
      body: { studentCode: '', fullName: '', email: 'sai', className: '', major: '' },
      tests: [...problem('VALIDATION', 422)],
    }),
    req('Danh sách kỳ', 'GET', '/terms', { tests: [status(200)] }),
    req('Tin tuyển dụng đã đăng', 'GET', '/postings', {
      query: [q('page', '0'), q('size', '20')],
      tests: [
        status(200),
        "pm.test('Sinh viên chỉ thấy tin PUBLISHED', () => pm.response.json().items.forEach(p => pm.expect(p.status).to.eql('PUBLISHED')));",
        save('studentPostingId', 'pm.response.json().items[0].id'),
      ],
    }),
    req('Chi tiết tin', 'GET', '/postings/{{studentPostingId}}', {
      pre: skipUnless('studentPostingId', 'không có tin đã đăng'),
      tests: [status(200)],
    }),
    req('[422] Ứng tuyển khi đã có thực tập (BR2)', 'POST', '/postings/{{studentPostingId}}/applications', {
      desc: 'Sinh viên mẫu đã có thực tập trong kỳ nên server từ chối. Mã lỗi cụ thể tùy tình huống (đã ứng tuyển, đã có thực tập, tin hết hạn...).',
      pre: skipUnless('studentPostingId', 'không có tin đã đăng'),
      tests: [status(422), "pm.test('Có mã lỗi', () => pm.expect(pm.response.json().code).to.be.a('string'));"],
    }),
    req('Đơn của tôi', 'GET', '/applications', { tests: [status(200)] }),
    req('Kỳ thực tập của tôi', 'GET', '/placements/mine/results', {
      tests: [status(200), save('studentPlacementId', 'pm.response.json()[0].id')],
    }),
    req('Chi tiết thực tập', 'GET', '/placements/{{studentPlacementId}}', {
      pre: skipUnless('studentPlacementId', 'sinh viên chưa có thực tập'),
      tests: [status(200), "pm.test('Đúng hồ sơ', () => pm.expect(String(pm.response.json().id)).to.eql(pm.collectionVariables.get('studentPlacementId')));"],
    }),
    ...[
      ['Điều kiện hoàn tất', '/completion'],
      ['Mốc công việc', '/milestones'],
      ['Báo cáo tiến độ', '/progress-updates'],
      ['Tuần báo cáo', '/reporting-weeks'],
      ['Tài liệu', '/documents'],
      ['Báo cáo cuối kỳ', '/final-reports'],
      ['Yêu cầu hủy', '/cancellation-requests'],
      ['Lịch sử (trace)', '/trace'],
      ['Các bước (trace/steps)', '/trace/steps'],
    ].map(([n, p]) => req(n, 'GET', '/placements/{{studentPlacementId}}' + p, {
      pre: skipUnless('studentPlacementId', 'sinh viên chưa có thực tập'),
      tests: [status(200)],
    })),
    ...[['Kết quả', '/result'], ['Kết quả đánh giá', '/result/evaluations']].map(([n, p]) =>
      req(`[409] ${n} khi chưa hoàn thành`, 'GET', '/placements/{{studentPlacementId}}' + p, {
        desc: 'Kết quả chỉ có khi thực tập ở trạng thái COMPLETED (FR-62).',
        pre: skipUnless('studentPlacementId', 'sinh viên chưa có thực tập'),
        tests: problem('RESULT_NOT_AVAILABLE', 409),
      })),
    forbidden('Sinh viên đếm đơn', 'GET', '/applications/counts'),
    forbidden('Sinh viên xem giảng viên', 'GET', '/lecturers'),
    forbidden('Sinh viên tạo tin', 'POST', '/postings', { body: {} }),
    forbidden('Sinh viên đổi giảng viên', 'PUT', '/placements/{{studentPlacementId}}/lecturer', { body: { lecturerId: 1, version: 0 } }),
    logout,
    csrf,
  ]),

  folder('02 · Doanh nghiệp', 'Đăng nhập `{{companyEmail}}`: tạo hai tin (một để duyệt, một để từ chối), sửa tin, xem thực tập và phiếu đánh giá của doanh nghiệp.', [
    login('Doanh nghiệp', 'companyEmail', 'COMPANY'),
    req('Kỳ đang mở', 'GET', '/terms', {
      query: [q('status', 'OPEN')],
      tests: [status(200), save('openTermId', 'pm.response.json()[0].id'),
        "pm.test('Có kỳ đang mở', () => pm.expect(pm.collectionVariables.get('openTermId')).to.not.be.empty);"],
    }),
    req('Đếm tin theo trạng thái', 'GET', '/postings/counts', { tests: [status(200)] }),
    req('Tin của doanh nghiệp', 'GET', '/postings', { tests: [status(200)] }),
    req('[422] Tạo tin sai ngày (FR-10)', 'POST', '/postings', {
      pre: [...isoDays, "pm.variables.set('deadline', day(30)); pm.variables.set('startDate', day(20)); pm.variables.set('endDate', day(10));"],
      body: postingRaw('Tin lỗi ngày'),
      tests: [...problem('VALIDATION', 422),
        "pm.test('Báo hạn nộp và ngày kết thúc', () => { const f = pm.response.json().fieldErrors.map(e => e.field); pm.expect(f).to.include('applicationDeadline'); pm.expect(f).to.include('endDate'); });"],
    }),
    req('Tạo tin A (để duyệt)', 'POST', '/postings', {
      pre: [...isoDays, "pm.variables.set('deadline', day(10)); pm.variables.set('startDate', day(20)); pm.variables.set('endDate', day(100));"],
      body: postingRaw('Thực tập sinh Kiểm thử API (Postman)'),
      tests: [status(201), "pm.test('Trạng thái PENDING', () => pm.expect(pm.response.json().status).to.eql('PENDING'));",
        save('postingAId', 'pm.response.json().id'), save('postingAVersion', 'pm.response.json().version')],
    }),
    req('Sửa tin A', 'PUT', '/postings/{{postingAId}}', {
      pre: [...isoDays, "pm.variables.set('deadline', day(12)); pm.variables.set('startDate', day(21)); pm.variables.set('endDate', day(110));"],
      body: postingRaw('Thực tập sinh Kiểm thử API (Postman)', { slots: 3, version: '{{postingAVersion}}' }),
      tests: [status(200), "pm.test('Đã đổi số chỗ', () => pm.expect(pm.response.json().slots).to.eql(3));",
        save('postingAVersion', 'pm.response.json().version')],
    }),
    req('Tạo tin B (để từ chối)', 'POST', '/postings', {
      pre: [...isoDays, "pm.variables.set('deadline', day(10)); pm.variables.set('startDate', day(20)); pm.variables.set('endDate', day(100));"],
      body: postingRaw('Thực tập sinh Hỗ trợ dữ liệu (Postman)'),
      tests: [status(201), save('postingBId', 'pm.response.json().id'), save('postingBVersion', 'pm.response.json().version')],
    }),
    req('Thực tập tại doanh nghiệp', 'GET', '/placements', {
      tests: [status(200), save('companyPlacementId', 'pm.response.json().items[0].id')],
    }),
    req('Phiếu đánh giá của doanh nghiệp', 'GET', '/placements/{{companyPlacementId}}/evaluations/COMPANY', {
      pre: skipUnless('companyPlacementId', 'doanh nghiệp chưa có thực tập'),
      tests: [status(200)],
    }),
    forbidden('Doanh nghiệp tự duyệt tin', 'POST', '/postings/{{postingAId}}/publish', { body: '{\n  "version": {{postingAVersion}}\n}' }),
    forbidden('Doanh nghiệp xem đơn', 'GET', '/applications'),
    forbidden('Doanh nghiệp xem giảng viên', 'GET', '/lecturers'),
    logout,
    csrf,
  ]),

  folder('03 · Điều phối viên', 'Đăng nhập `{{coordinatorEmail}}`: duyệt tin A, từ chối tin B, xem đơn, thực tập, giảng viên, mẫu mốc và yêu cầu hủy.', [
    login('Điều phối viên', 'coordinatorEmail', 'COORDINATOR'),
    req('Đếm tin theo trạng thái', 'GET', '/postings/counts', { tests: [status(200)] }),
    req('Tin chờ duyệt', 'GET', '/postings', { query: [q('status', 'PENDING')], tests: [status(200)] }),
    req('Chi tiết tin A', 'GET', '/postings/{{postingAId}}', {
      pre: skipUnless('postingAId', 'chưa chạy thư mục Doanh nghiệp'),
      tests: [status(200), save('postingAVersion', 'pm.response.json().version')],
    }),
    req('Duyệt đăng tin A', 'POST', '/postings/{{postingAId}}/publish', {
      pre: skipUnless('postingAId', 'chưa chạy thư mục Doanh nghiệp'),
      body: '{\n  "version": {{postingAVersion}}\n}',
      tests: [status(200), "pm.test('Trạng thái PUBLISHED', () => pm.expect(pm.response.json().status).to.eql('PUBLISHED'));"],
    }),
    req('[409] Duyệt lại tin đã đăng', 'POST', '/postings/{{postingAId}}/publish', {
      pre: skipUnless('postingAId', 'chưa chạy thư mục Doanh nghiệp'),
      body: '{\n  "version": {{postingAVersion}}\n}',
      tests: [status(409)],
    }),
    req('[422] Từ chối tin B thiếu lý do', 'POST', '/postings/{{postingBId}}/reject', {
      pre: skipUnless('postingBId', 'chưa chạy thư mục Doanh nghiệp'),
      body: '{\n  "reason": "",\n  "version": {{postingBVersion}}\n}',
      tests: [...problem('VALIDATION', 422)],
    }),
    req('Từ chối tin B', 'POST', '/postings/{{postingBId}}/reject', {
      pre: skipUnless('postingBId', 'chưa chạy thư mục Doanh nghiệp'),
      body: '{\n  "reason": "Mô tả công việc chưa nêu rõ người hướng dẫn.",\n  "version": {{postingBVersion}}\n}',
      tests: [status(200), "pm.test('Trạng thái REJECTED', () => pm.expect(pm.response.json().status).to.eql('REJECTED'));"],
    }),
    req('Đếm đơn theo trạng thái', 'GET', '/applications/counts', { tests: [status(200)] }),
    req('Đơn chờ duyệt', 'GET', '/applications', {
      query: [q('status', 'PENDING')],
      tests: [status(200), save('pendingApplicationId', 'pm.response.json().items[0].id')],
    }),
    req('Chi tiết đơn', 'GET', '/applications/{{pendingApplicationId}}', {
      pre: skipUnless('pendingApplicationId', 'không có đơn chờ duyệt'),
      tests: [status(200), "pm.test('Có thông tin điều kiện', () => pm.expect(pm.response.json().eligibility).to.be.an('object'));"],
    }),
    req('Giảng viên', 'GET', '/lecturers', { tests: [status(200), save('lecturerId', 'pm.response.json()[0].id')] }),
    req('Thực tập (tất cả)', 'GET', '/placements', { query: [q('page', '0'), q('size', '20')], tests: [status(200)] }),
    req('Thực tập cần phân công giảng viên', 'GET', '/placements', {
      query: [q('lecturerNeeded', 'true')],
      tests: [status(200), save('unassignedPlacementId', 'pm.response.json().items[0].id'),
        save('unassignedStudentId', 'pm.response.json().items[0].student.id')],
    }),
    req('Thực tập cần chú ý', 'GET', '/placements', { query: [q('attention', 'true')], tests: [status(200)] }),
    req('Doanh nghiệp có thực tập', 'GET', '/placements/companies', { tests: [status(200)] }),
    req('Lịch sử thay đổi thực tập', 'GET', '/placements/{{unassignedPlacementId}}/audit', {
      pre: skipUnless('unassignedPlacementId', 'không có thực tập chờ phân công'),
      tests: [status(200)],
    }),
    req('[422] Phân công thiếu giảng viên', 'PUT', '/placements/{{unassignedPlacementId}}/lecturer', {
      desc: 'Chỉ kiểm tra validation; không đổi dữ liệu mẫu BR8.',
      pre: skipUnless('unassignedPlacementId', 'không có thực tập chờ phân công'),
      body: {},
      tests: [...problem('VALIDATION', 422)],
    }),
    req('Hồ sơ sinh viên (X-04)', 'GET', '/students/{{unassignedStudentId}}/profile', {
      pre: skipUnless('unassignedStudentId', 'không có thực tập chờ phân công'),
      tests: [status(200)],
    }),
    req('Mẫu mốc công việc', 'GET', '/milestone-template/items', { tests: [status(200)] }),
    req('Số yêu cầu hủy đang mở', 'GET', '/cancellation-requests/open-count', { tests: [status(200)] }),
    forbidden('Điều phối viên tạo tin', 'POST', '/postings', { body: {} }),
    forbidden('Điều phối viên nộp báo cáo tuần', 'POST', '/placements/{{unassignedPlacementId}}/progress-updates', { form: [text('completedWork', 'x')] }),
    logout,
    csrf,
  ]),

  folder('04 · Giảng viên', 'Đăng nhập `{{lecturerEmail}}`: sinh viên hướng dẫn, mốc, báo cáo chờ nhận xét, phiếu đánh giá của giảng viên.', [
    login('Giảng viên', 'lecturerEmail', 'LECTURER'),
    req('Sinh viên hướng dẫn', 'GET', '/placements', {
      tests: [status(200), save('lecturerPlacementId', 'pm.response.json().items[0].id'),
        save('lecturerStudentId', 'pm.response.json().items[0].student.id'),
        "pm.test('Chỉ thực tập do mình hướng dẫn', () => pm.response.json().items.forEach(p => pm.expect(p.lecturer).to.not.be.null));"],
    }),
    req('Lớp có sinh viên', 'GET', '/placements/classes', { tests: [status(200)] }),
    req('Báo cáo chờ nhận xét', 'GET', '/progress-updates/awaiting-comment', { tests: [status(200)] }),
    ...[
      ['Chi tiết thực tập', ''],
      ['Mốc công việc', '/milestones'],
      ['Báo cáo tiến độ', '/progress-updates'],
      ['Tài liệu', '/documents'],
      ['Báo cáo cuối kỳ', '/final-reports'],
      ['Phiếu đánh giá của giảng viên', '/evaluations/LECTURER'],
    ].map(([n, p]) => req(n, 'GET', '/placements/{{lecturerPlacementId}}' + p, {
      pre: skipUnless('lecturerPlacementId', 'giảng viên chưa có sinh viên'),
      tests: [status(200)],
    })),
    req('Hồ sơ sinh viên mình hướng dẫn', 'GET', '/students/{{lecturerStudentId}}/profile', {
      pre: skipUnless('lecturerStudentId', 'giảng viên chưa có sinh viên'),
      tests: [status(200)],
    }),
    req('[403] Hồ sơ sinh viên không hướng dẫn', 'GET', '/students/{{unassignedStudentId}}/profile', {
      desc: 'Sinh viên chưa có giảng viên (lấy ở thư mục Điều phối viên) nên giảng viên này không được xem (FR-08).',
      pre: skipUnless('unassignedStudentId', 'chưa chạy thư mục Điều phối viên'),
      tests: problem('FORBIDDEN', 403),
    }),
    forbidden('Giảng viên xem tin tuyển dụng', 'GET', '/postings'),
    forbidden('Giảng viên xem đơn', 'GET', '/applications'),
    forbidden('Giảng viên mở lại đánh giá', 'POST', '/placements/{{lecturerPlacementId}}/evaluations/LECTURER/reopen', { body: { version: 0, reason: 'x' } }),
    logout,
    csrf,
  ]),

  folder('05 · Sinh viên đã hoàn thành', 'Đăng nhập `{{completedStudentEmail}}` (thực tập COMPLETED trong dữ liệu mẫu I4): xem kết quả và đánh giá đã nộp (FR-62).', [
    login('Sinh viên đã hoàn thành', 'completedStudentEmail', 'STUDENT'),
    req('Kỳ thực tập của tôi', 'GET', '/placements/mine/results', {
      tests: [status(200), save('completedPlacementId', "pm.response.json().find(p => p.status === 'COMPLETED').id"),
        "pm.test('Có thực tập COMPLETED', () => pm.expect(pm.collectionVariables.get('completedPlacementId')).to.not.be.empty);"],
    }),
    req('Kết quả', 'GET', '/placements/{{completedPlacementId}}/result', {
      pre: skipUnless('completedPlacementId', 'không có thực tập COMPLETED'),
      tests: [status(200)],
    }),
    req('Kết quả đánh giá', 'GET', '/placements/{{completedPlacementId}}/result/evaluations', {
      pre: skipUnless('completedPlacementId', 'không có thực tập COMPLETED'),
      tests: [status(200), "pm.test('Có hai phiếu đánh giá', () => pm.expect(pm.response.json().length).to.eql(2));"],
    }),
    req('Điều kiện hoàn tất đủ bốn', 'GET', '/placements/{{completedPlacementId}}/completion', {
      pre: skipUnless('completedPlacementId', 'không có thực tập COMPLETED'),
      tests: [status(200), "pm.test('Đủ bốn điều kiện (FR-60)', () => { const c = pm.response.json(); pm.expect([c.periodEnded, c.finalReport, c.companyEvaluation, c.lecturerEvaluation]).to.eql([true, true, true, true]); });"],
    }),
    logout,
    req('[401] Sau khi đăng xuất', 'GET', '/auth/me', { tests: problem('UNAUTHENTICATED', 401) }),
  ]),
];

// ---------------------------------------------------------------- reference collection (manual use)

const P = '{{placementId}}';
const reference = [
  folder('Xác thực', '', [
    req('CSRF token', 'GET', '/auth/csrf'),
    req('Đăng nhập', 'POST', '/auth/login', { body: '{\n  "email": "{{studentEmail}}",\n  "password": "{{seedPassword}}"\n}' }),
    req('Phiên hiện tại', 'GET', '/auth/me'),
    req('Đăng xuất', 'POST', '/auth/logout'),
  ]),
  folder('Kỳ thực tập (M03)', 'Mọi vai trò đọc; chỉ Điều phối viên ghi.', [
    req('Danh sách kỳ', 'GET', '/terms', { query: [q('status', 'OPEN', 'OPEN | CLOSED, có thể bỏ')] }),
    req('Chi tiết kỳ', 'GET', '/terms/{{termId}}'),
    req('Tạo kỳ', 'POST', '/terms', { body: { name: 'HK2 2026-2027', startDate: '2027-02-01', endDate: '2027-06-30', applicationOpenDate: '2026-12-15', applicationCloseDate: '2027-01-20' } }),
    req('Sửa kỳ', 'PUT', '/terms/{{termId}}', { body: { name: 'HK2 2026-2027', startDate: '2027-02-01', endDate: '2027-06-30', applicationOpenDate: '2026-12-15', applicationCloseDate: '2027-01-20', version: 0 } }),
    req('Mở kỳ', 'POST', '/terms/{{termId}}/open', { body: { version: 0 } }),
    req('Đóng kỳ', 'POST', '/terms/{{termId}}/close', { body: { version: 0 } }),
  ]),
  folder('Hồ sơ sinh viên (M04)', '', [
    req('Hồ sơ của tôi', 'GET', '/me/student-profile'),
    req('Lưu hồ sơ', 'PUT', '/me/student-profile', { body: { studentCode: '2212345', fullName: 'Nguyễn Văn A', email: 'sv.2212345@sims.example.edu', className: 'DHKTPM17A', major: 'Kỹ thuật phần mềm', phone: '0901234567', skills: 'Java, SQL', version: 0 } }),
    req('Hồ sơ sinh viên (Giảng viên/Điều phối viên)', 'GET', '/students/{{studentId}}/profile'),
  ]),
  folder('Tin tuyển dụng (M05)', '', [
    req('Danh sách tin', 'GET', '/postings', { query: [q('status', 'PUBLISHED', 'PENDING | PUBLISHED | REJECTED | CLOSED'), q('q', ''), q('workMode', 'HYBRID', 'ONSITE | REMOTE | HYBRID'), q('page', '0'), q('size', '50')] }),
    req('Đếm theo trạng thái', 'GET', '/postings/counts'),
    req('Chi tiết tin', 'GET', '/postings/{{postingId}}'),
    req('Tạo tin (Doanh nghiệp)', 'POST', '/postings', { body: { ...postingBody('Thực tập sinh Backend'), termId: 1, applicationDeadline: '2026-12-20', startDate: '2027-01-05', endDate: '2027-04-05' } }),
    req('Sửa tin (Doanh nghiệp)', 'PUT', '/postings/{{postingId}}', { body: { ...postingBody('Thực tập sinh Backend'), termId: 1, applicationDeadline: '2026-12-20', startDate: '2027-01-05', endDate: '2027-04-05', version: 0 } }),
    req('Duyệt đăng (Điều phối viên)', 'POST', '/postings/{{postingId}}/publish', { body: { version: 0 } }),
    req('Từ chối (Điều phối viên)', 'POST', '/postings/{{postingId}}/reject', { body: { reason: 'Thiếu thông tin người hướng dẫn.', version: 0 } }),
    req('Đóng tin', 'POST', '/postings/{{postingId}}/close', { body: { version: 0 } }),
  ]),
  folder('Đơn ứng tuyển (M07, M08)', '', [
    req('Ứng tuyển (Sinh viên)', 'POST', '/postings/{{postingId}}/applications'),
    req('Rút đơn (Sinh viên)', 'POST', '/applications/{{applicationId}}/withdraw', { body: { version: 0 } }),
    req('Danh sách đơn', 'GET', '/applications', { query: [q('status', 'PENDING', 'PENDING | APPROVED | REJECTED | WITHDRAWN'), q('termId', ''), q('postingId', ''), q('student', ''), q('page', '0'), q('size', '50')] }),
    req('Đếm đơn', 'GET', '/applications/counts'),
    req('Chi tiết đơn', 'GET', '/applications/{{applicationId}}'),
    req('Duyệt đơn', 'POST', '/applications/{{applicationId}}/approve', { body: { lecturerId: null, note: '', version: 0 } }),
    req('Từ chối đơn', 'POST', '/applications/{{applicationId}}/reject', { body: { note: 'Chưa đáp ứng yêu cầu.', version: 0 } }),
    req('Danh sách giảng viên', 'GET', '/lecturers'),
  ]),
  folder('Thực tập (M09, M14, M18)', '', [
    req('Danh sách thực tập', 'GET', '/placements', { query: [q('termId', ''), q('companyId', ''), q('lecturerId', ''), q('status', '', 'APPROVED | IN_PROGRESS | COMPLETED | CANCELLED'), q('lecturerNeeded', 'false'), q('q', ''), q('className', ''), q('overdue', 'false'), q('openRequest', 'false'), q('attention', 'false'), q('evaluationDue', 'false'), q('sort', ''), q('page', '0'), q('size', '50')] }),
    req('Doanh nghiệp có thực tập', 'GET', '/placements/companies'),
    req('Lớp (Giảng viên)', 'GET', '/placements/classes'),
    req('Chi tiết', 'GET', `/placements/${P}`),
    req('Lịch sử thay đổi', 'GET', `/placements/${P}/audit`),
    req('Phân công giảng viên', 'PUT', `/placements/${P}/lecturer`, { body: { lecturerId: '{{lecturerId}}', version: 0 } }),
    req('Đổi giảng viên', 'PUT', `/placements/${P}/lecturer/change`, { body: { lecturerId: '{{lecturerId}}', version: 0 } }),
    req('Hủy thực tập', 'POST', `/placements/${P}/cancel`, { body: { reason: 'Sinh viên xin thôi thực tập.', version: 0 } }),
    req('Điều kiện hoàn tất', 'GET', `/placements/${P}/completion`),
    req('Đổi ngày kết thúc dự kiến', 'PUT', `/placements/${P}/planned-end-date`, { body: { plannedEndDate: '2027-01-31', reason: 'Doanh nghiệp gia hạn.', version: 0 } }),
    req('Quyết định thời hạn', 'PUT', `/placements/${P}/period-override`, { body: { periodOverride: 'ENDED', reason: 'Kết thúc sớm theo thỏa thuận.', version: 0 } }),
    req('Kỳ thực tập của tôi (Sinh viên)', 'GET', '/placements/mine/results'),
    req('Trace', 'GET', `/placements/${P}/trace`),
    req('Trace steps', 'GET', `/placements/${P}/trace/steps`),
    req('Kết quả', 'GET', `/placements/${P}/result`),
    req('Kết quả đánh giá (Sinh viên)', 'GET', `/placements/${P}/result/evaluations`),
  ]),
  folder('Yêu cầu hủy (M14)', '', [
    req('Danh sách yêu cầu', 'GET', `/placements/${P}/cancellation-requests`),
    req('Gửi yêu cầu (Sinh viên)', 'POST', `/placements/${P}/cancellation-requests`, { body: { reason: 'Lý do sức khỏe.', note: '', version: 0 } }),
    req('Chấp nhận', 'POST', '/cancellation-requests/{{cancellationRequestId}}/accept', { body: { reason: '', note: 'Đồng ý.', version: 0 } }),
    req('Từ chối', 'POST', '/cancellation-requests/{{cancellationRequestId}}/decline', { body: { reason: '', note: 'Chưa đủ căn cứ.', version: 0 } }),
    req('Số yêu cầu đang mở', 'GET', '/cancellation-requests/open-count'),
  ]),
  folder('Tài liệu và tệp (M11, M15)', 'Chọn tệp trong tab Body → form-data. Tối đa 10 MB mỗi tệp (FR-44).', [
    req('Danh sách tài liệu', 'GET', `/placements/${P}/documents`),
    req('Tải lên tài liệu (Sinh viên)', 'POST', `/placements/${P}/documents`, { form: [text('documentTitle', 'Giấy xác nhận thực tập'), file('file', 'Tệp tài liệu')] }),
    req('Xóa tài liệu (Sinh viên)', 'DELETE', '/documents/{{documentId}}'),
    req('Tải xuống tệp', 'GET', '/files/{{fileId}}'),
    req('Báo cáo cuối kỳ', 'GET', `/placements/${P}/final-reports`),
    req('Nộp báo cáo cuối kỳ (Sinh viên)', 'POST', `/placements/${P}/final-reports`, { form: [file('file', 'Tệp báo cáo')] }),
  ]),
  folder('Mốc công việc (M12)', '', [
    req('Mốc của thực tập', 'GET', `/placements/${P}/milestones`),
    req('Hoàn thành mốc (Sinh viên)', 'POST', '/milestones/{{milestoneId}}/complete', { form: [text('version', '0'), text('evidenceText', 'Đã hoàn thành phần đăng nhập.'), file('file', 'Minh chứng, có thể bỏ')] }),
    req('Thêm mốc (Giảng viên)', 'POST', `/placements/${P}/milestones`, { body: { title: 'Thiết kế cơ sở dữ liệu', description: 'Nộp sơ đồ ERD.', dueDate: '2026-12-15' } }),
    req('Sửa mốc (Giảng viên)', 'PUT', '/milestones/{{milestoneId}}', { body: { title: 'Thiết kế cơ sở dữ liệu', description: 'Nộp sơ đồ ERD và từ điển dữ liệu.', dueDate: '2026-12-20', version: 0 } }),
    req('Xóa mốc (Giảng viên)', 'DELETE', '/milestones/{{milestoneId}}', { query: [q('version', '0')] }),
    req('Mẫu mốc', 'GET', '/milestone-template/items'),
    req('Thêm mục mẫu', 'POST', '/milestone-template/items', { body: { title: 'Báo cáo giữa kỳ', description: '', dueOffsetDays: 45 } }),
    req('Sửa mục mẫu', 'PUT', '/milestone-template/items/{{templateItemId}}', { body: { title: 'Báo cáo giữa kỳ', description: 'Nộp qua hệ thống.', dueOffsetDays: 45, version: 0 } }),
    req('Xóa mục mẫu', 'DELETE', '/milestone-template/items/{{templateItemId}}', { query: [q('version', '0')] }),
  ]),
  folder('Báo cáo tiến độ (M13)', '', [
    req('Báo cáo của thực tập', 'GET', `/placements/${P}/progress-updates`),
    req('Tuần báo cáo (Sinh viên)', 'GET', `/placements/${P}/reporting-weeks`),
    req('Chờ nhận xét (Giảng viên)', 'GET', '/progress-updates/awaiting-comment'),
    req('Chi tiết báo cáo', 'GET', '/progress-updates/{{progressUpdateId}}'),
    req('Nộp báo cáo tuần (Sinh viên)', 'POST', `/placements/${P}/progress-updates`, { form: [text('weekStart', '2026-11-23', 'Thứ Hai của tuần'), text('completedWork', 'Hoàn thành API đăng nhập.'), text('blockers', ''), text('nextSteps', 'Viết kiểm thử.'), file('files', 'Đính kèm, có thể bỏ')] }),
    req('Sửa báo cáo tuần (Sinh viên)', 'PUT', '/progress-updates/{{progressUpdateId}}', { form: [text('version', '0'), text('completedWork', 'Hoàn thành API đăng nhập và đăng xuất.'), text('blockers', ''), text('nextSteps', 'Viết kiểm thử.')] }),
    req('Nhận xét (Giảng viên)', 'POST', '/progress-updates/{{progressUpdateId}}/comments', { body: { text: 'Tốt, tiếp tục bổ sung kiểm thử.' } }),
  ]),
  folder('Đánh giá (M16)', '`type` là COMPANY hoặc LECTURER. Điểm 0–10, một chữ số thập phân (PA-05, chờ xác nhận).', [
    req('Xem phiếu', 'GET', `/placements/${P}/evaluations/{{evaluationType}}`),
    req('Lưu nháp', 'PUT', `/placements/${P}/evaluations/{{evaluationType}}`, { body: { id: null, version: null, comments: 'Chủ động, đúng hạn.', scores: [{ criterionId: 1, score: 8.5, comment: '' }] } }),
    req('Nộp phiếu', 'POST', `/placements/${P}/evaluations/{{evaluationType}}/submit`, { body: { id: null, version: null, comments: 'Chủ động, đúng hạn.', scores: [{ criterionId: 1, score: 8.5, comment: '' }] } }),
    req('Mở lại (Điều phối viên)', 'POST', `/placements/${P}/evaluations/{{evaluationType}}/reopen`, { body: { version: 0, reason: 'Nhập nhầm điểm.' } }),
  ]),
];

// ---------------------------------------------------------------- write

const vars = (list) => list.map(([key, value]) => ({ key, value, type: 'string' }));
const sharedEvents = [script('prerequest', collectionPrerequest), script('test', collectionTest)];
const authNote =
  'Xác thực bằng phiên cookie `SIMS_SESSION` (HttpOnly) và CSRF cookie `XSRF-TOKEN`. Script cấp collection tự ' +
  'đọc `XSRF-TOKEN` từ phản hồi và gắn header `X-XSRF-TOKEN` cho POST/PUT/DELETE. Gọi **Lấy CSRF token** trước ' +
  'lần đăng nhập đầu tiên. Mỗi lúc chỉ một vai trò đăng nhập (một cookie jar): đăng xuất rồi đăng nhập vai trò khác.';

function write(fileName, name, description, item, extraVars) {
  const collection = {
    info: {
      name,
      description: `${description}\n\n${authNote}\n\nSinh từ \`postman/build-collections.mjs\`; sửa file đó rồi chạy lại, đừng sửa JSON bằng tay.`,
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    item,
    event: sharedEvents,
    variable: vars([['xsrfToken', ''], ...extraVars]),
  };
  writeFileSync(join(here, 'collections', fileName), JSON.stringify(collection, null, 2) + '\n');
}

write('SIMS-API-scenario.postman_collection.json', 'SIMS API · Kịch bản kiểm thử',
  'Kịch bản chạy tuần tự trên dữ liệu mẫu mới seed (`make seed`): xác thực, bốn vai trò và ma trận phân quyền ' +
  '(401/403 ở server). Thư mục 02 tạo hai tin tuyển dụng; thư mục 03 duyệt một tin và từ chối tin còn lại.',
  scenario,
  ['profileBody', 'openTermId', 'studentPostingId', 'studentPlacementId', 'postingAId', 'postingAVersion', 'postingBId',
    'postingBVersion', 'companyPlacementId', 'pendingApplicationId', 'lecturerId', 'unassignedPlacementId',
    'unassignedStudentId', 'lecturerPlacementId', 'lecturerStudentId', 'completedPlacementId'].map(k => [k, '']));

write('SIMS-API-reference.postman_collection.json', 'SIMS API · Tham chiếu endpoint',
  'Mọi endpoint của backend, nhóm theo module, kèm body mẫu. Dùng để gọi tay; không có kiểm thử tự động. ' +
  'Điền các biến id (placementId, postingId, ...) và `version` hiện tại trước khi gửi request ghi.',
  reference,
  [['termId', ''], ['studentId', ''], ['postingId', ''], ['applicationId', ''], ['lecturerId', ''], ['placementId', ''],
    ['cancellationRequestId', ''], ['documentId', ''], ['fileId', ''], ['milestoneId', ''], ['templateItemId', ''],
    ['progressUpdateId', ''], ['evaluationType', 'COMPANY']]);

console.log('Đã ghi postman/collections/*.json');

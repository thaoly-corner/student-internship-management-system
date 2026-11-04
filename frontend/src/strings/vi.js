// UI string catalogue (NFR-08, COMPONENT-INVENTORY §1). Components use these terms instead of their own wording.
// The server's Vietnamese messages are shown as they arrive; these cover what the client says on its own.

export const vi = {
  product: {
    name: 'SIMS',
    tagline: 'Quản lý thực tập',
    fullName: 'Hệ thống Quản lý Thực tập Sinh viên',
  },
  roles: {
    STUDENT: 'Sinh viên',
    COMPANY: 'Doanh nghiệp',
    LECTURER: 'Giảng viên',
    COORDINATOR: 'Điều phối viên',
  },
  nav: {
    label: 'Điều hướng chính',
    home: 'Trang chủ',
    overview: 'Tổng quan',
    skipToContent: 'Bỏ qua đến nội dung chính',
    logout: 'Đăng xuất',
    loggingOut: 'Đang đăng xuất…',
  },
  common: {
    required: '(bắt buộc)',
    retry: 'Thử lại',
    backHome: 'Về trang chủ',
  },
  login: {
    title: 'Đăng nhập',
    email: 'Email trường',
    password: 'Mật khẩu',
    submit: 'Đăng nhập',
    submitting: 'Đang đăng nhập…',
    emailRequired: 'Vui lòng nhập email.',
    emailFormat: 'Email không đúng định dạng.',
    passwordRequired: 'Vui lòng nhập mật khẩu.',
    summary: (count) => `Chưa đăng nhập được. Vui lòng sửa ${count} lỗi:`,
    loggedOut: 'Bạn đã đăng xuất.',
    expired: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
    accountsNote: 'Tài khoản do nhà trường cấp sẵn. Hệ thống không có chức năng tự đăng ký.',
  },
  errors: {
    network: 'Không kết nối được máy chủ. Vui lòng kiểm tra kết nối và thử lại.',
    logoutFailed: 'Chưa đăng xuất được. Vui lòng thử lại.',
    pages: {
      401: { title: 'Phiên đăng nhập đã hết hạn', body: 'Vui lòng đăng nhập lại để tiếp tục.', action: 'Đăng nhập lại' },
      403: { title: 'Không có quyền truy cập', body: 'Bạn không có quyền xem trang hoặc hồ sơ này.', action: 'Về trang chủ' },
      404: { title: 'Không tìm thấy trang', body: 'Trang bạn tìm không tồn tại hoặc đã được chuyển đi.', action: 'Về trang chủ' },
      500: { title: 'Đã xảy ra lỗi', body: 'Hệ thống gặp sự cố. Vui lòng thử lại sau.', action: 'Thử lại' },
    },
  },
}

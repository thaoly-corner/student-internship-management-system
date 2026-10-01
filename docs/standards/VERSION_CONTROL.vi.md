# Quy trình Quản lý Phiên bản

[English](VERSION_CONTROL.md)

## Nhánh Dài hạn

- `main`: mã ổn định, sẵn sàng phát hành; không phát triển trực tiếp hoặc force-push.
- `dev`: nhánh tích hợp; không phát triển thông thường trực tiếp hoặc force-push.

Gửi thay đổi qua PR. Các bước phát triển thông thường nằm trong [Hướng dẫn Đóng góp](../CONTRIBUTING.vi.md).

## Tên Nhánh và Nhánh Đích

Dùng mô tả ngắn bằng chữ thường, phân tách bằng dấu gạch ngang sau mã Jira.

| Mẫu | Ví dụ | Tạo từ | Nhánh đích PR |
| --- | --- | --- | --- |
| `feature/<JIRA-ID>-<description>` | `feature/SIMS-12-student-login` | `dev` | `dev` |
| `bugfix/<JIRA-ID>-<description>` | `bugfix/SIMS-18-login-validation` | `dev` | `dev` |
| `chore/<JIRA-ID>-<description>` | `chore/SIMS-30-update-dependencies` | `dev` | `dev` |
| `release/<version>` | `release/v1.0.0` | `dev` | `main`, rồi đồng bộ về `dev` |
| `hotfix/<JIRA-ID>-<description>` | `hotfix/SIMS-25-security-patch` | `main` | `main`, rồi `dev` |

Dùng `chore/*` cho công việc riêng về tài liệu, bảo trì, refactor hoặc kiểm thử; type commit vẫn mô tả thay đổi thực tế. Ví dụ minh họa tên, không xác định tính năng đã phê duyệt.

## Luồng Release và Hotfix

Feature/bugfix thông thường được hợp nhất vào `dev` để tích hợp/kiểm thử; không tự động hợp nhất `dev` trực tiếp lên `main`.

```text
dev → release/vX.Y.Z → CI / xác minh release → review cuối
    → main → tag vX.Y.Z → hợp nhất/đồng bộ thay đổi release về dev

main → hotfix/* → triển khai/kiểm thử → CI/review → main → dev
```

Dùng PR cho cả lần hợp nhất vào main và đồng bộ về `dev`. Gắn tag vào commit phát hành đã phê duyệt trên `main`; xử lý xung đột đồng bộ và chạy lại kiểm tra phù hợp. Xóa nhánh hoàn tất khi không còn cần.

## Quy tắc Commit và Truy vết

Dùng `<type>(<optional-scope>): <JIRA-ID> <description>` cho công việc có Jira. Bỏ ngoặc khi không có scope. Các type được phép: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`.

```text
feat(auth): SIMS-12 add student login
fix(auth): SIMS-18 validate login input
docs: SIMS-20 update setup instructions
```

Tiêu đề PR: `[SIMS-12] Implement student login`. Giữ cùng mã Jira xuyên suốt công việc, nhánh, commit, PR và thay đổi tích hợp; giữ mã trong commit merge/squash cuối hoặc PR liên kết.

Commit có ý nghĩa và phạm vi tập trung. Xử lý xung đột cẩn thận, chạy lại kiểm tra phù hợp và không commit thông tin xác thực hoặc `.env`.

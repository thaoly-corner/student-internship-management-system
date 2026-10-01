# Hướng dẫn Đóng góp

[English](CONTRIBUTING.md)

## Quy trình Phát triển Thông thường

1. Chọn hoặc nhận công việc Jira và xác nhận phạm vi.
2. Cập nhật `dev` cục bộ từ `dev` trên remote trước khi bắt đầu công việc thông thường:

   ```bash
   git switch dev
   git pull --ff-only origin dev
   git switch -c feature/SIMS-12-student-login
   ```

3. Tạo nhánh công việc phù hợp theo [chính sách nhánh](standards/VERSION_CONTROL.vi.md); lệnh trên chỉ minh họa cách đặt tên.
4. Triển khai thay đổi có phạm vi tập trung.
5. Tự đánh giá và chạy kiểm thử/build cục bộ phù hợp theo [README](../README.vi.md#kiểm-thử-và-xác-minh).
6. Commit theo quy ước có mã Jira rồi push nhánh.
7. Mở PR vào nhánh đích phù hợp; feature, bugfix và chore thông thường đưa vào `dev`. Dùng mẫu PR của repo và tiêu đề như `[SIMS-12] Implement student login`.
8. CI chạy. Nhờ thành viên khác review theo [Tiêu chí Đánh giá và Phê duyệt](standards/REVIEW_PROCESS.vi.md).
9. Nếu cần chỉnh sửa, sửa, commit và push; CI chạy lại và reviewer đánh giá lại.
10. Hợp nhất khi phản hồi bắt buộc đã được xử lý, CI đạt và có phê duyệt review. Thay đổi quan trọng cần ít nhất một thành viên khác phê duyệt.
11. Tích hợp và kiểm thử thay đổi đã hợp nhất trên `dev`, cập nhật công việc Jira và xóa nhánh công việc khi không còn cần.

Công việc Jira thông thường không tự động đưa `dev` lên `main`. Luồng release và hotfix riêng tuân theo [quy trình quản lý phiên bản](standards/VERSION_CONTROL.vi.md).

Không phát triển trực tiếp trên `main` hoặc thực hiện phát triển thông thường trực tiếp trên `dev`. Không commit bí mật hoặc `.env`; dùng biến môi trường và `.env.example` chỉ chứa placeholder.

## Truy vết

Với công việc có Jira, giữ cùng mã xuyên suốt công việc Jira, nhánh, commit, PR và thay đổi đã tích hợp. Giữ mã trong commit merge/squash cuối cùng hoặc PR liên kết để truy vết sau tích hợp.

Định dạng commit: `<type>(<optional-scope>): <JIRA-ID> <description>`; bỏ ngoặc khi không có scope. Các type: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`.

```text
feat(auth): SIMS-12 add student login
fix(auth): SIMS-18 validate login input
docs: SIMS-20 update setup instructions
```

Các ví dụ chỉ minh họa cách đặt tên, không xác định tính năng đã phê duyệt. Tên nhánh và nhánh đích release/hotfix được duy trì trong quy trình quản lý phiên bản.

## Tiêu chuẩn Chi tiết

- [Tiêu chuẩn Lập trình](standards/CODING_STANDARDS.vi.md)
- [Quy trình Quản lý Phiên bản](standards/VERSION_CONTROL.vi.md)
- [Tiêu chí Đánh giá và Phê duyệt](standards/REVIEW_PROCESS.vi.md)
- [Tiêu chuẩn Tài liệu](standards/DOCUMENTATION_STANDARDS.vi.md)

Báo cáo quản lý dự án và biên bản dùng chung được lưu trên Google Drive; tài liệu trong repo tập trung vào hướng dẫn thực tế cho lập trình viên.

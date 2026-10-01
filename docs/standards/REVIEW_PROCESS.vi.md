# Tiêu chí Đánh giá và Phê duyệt

[English](REVIEW_PROCESS.md)

Quy trình phát triển và xử lý phản hồi nằm trong [Hướng dẫn Đóng góp](../CONTRIBUTING.vi.md); nhánh đích được quy định trong [Quy trình Quản lý Phiên bản](VERSION_CONTROL.vi.md).

## Tiêu chí Review

Tác giả tự kiểm tra và reviewer đánh giá:

- **Tuân thủ yêu cầu:** thay đổi đúng phạm vi Jira và tiêu chí chấp nhận.
- **Tính đúng đắn chức năng:** hành vi mong muốn hoạt động và hành vi hiện có được giữ đúng.
- **Tiêu chuẩn lập trình:** tên, trách nhiệm và cách triển khai theo [Tiêu chuẩn Lập trình](CODING_STANDARDS.vi.md).
- **Khả năng bảo trì:** thay đổi dễ hiểu, tập trung và tránh logic trùng lặp.
- **Kiểm thử / xác minh:** kiểm tra cục bộ phù hợp và CI đạt; kết quả xác minh được ghi trong PR.
- **An toàn bảo mật / cấu hình:** không lộ bí mật hoặc chi tiết kỹ thuật nhạy cảm; cấu hình môi trường an toàn.
- **Ảnh hưởng tài liệu:** cập nhật hướng dẫn thiết lập hoặc sử dụng bị ảnh hưởng, bao gồm bản song ngữ.

## Nội dung PR và Phê duyệt

Dùng mẫu PR của repo: công việc Jira, tóm tắt, thay đổi, xác minh/kiểm thử, ảnh hưởng tài liệu và checklist. Tiêu đề công việc có Jira dùng `[SIMS-12] Implement student login`, giữ cùng mã với nhánh và commit.

Phản hồi review cần cụ thể và mang tính xây dựng. Xử lý thay đổi bắt buộc, push cập nhật, để CI chạy lại và nhờ review lại trước khi hợp nhất. Thay đổi quan trọng cần ít nhất một thành viên khác ngoài tác giả phê duyệt. Chỉ hợp nhất khi kiểm tra phù hợp đạt và phản hồi bắt buộc đã được xử lý, vào nhánh đích theo chính sách nhánh.

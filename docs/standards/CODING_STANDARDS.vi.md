# Tiêu chuẩn Lập trình

[English](CODING_STANDARDS.md)

Các tiêu chuẩn này chỉ bao gồm những thực hành chung phù hợp với ngăn xếp đã xác nhận. Chúng không định nghĩa kiến trúc ứng dụng.

## Quy tắc Chung

- Sử dụng tên có ý nghĩa và giữ định dạng nhất quán với mã nguồn lân cận.
- Giữ mỗi method, function hoặc component tập trung vào một trách nhiệm.
- Tránh mã trùng lặp và comment không cần thiết; xóa mã cũ đã bị comment.
- Dùng cấu hình môi trường khi phù hợp; bỏ qua `.env` và giữ `.env.example` chỉ chứa placeholder.
- Tự kiểm tra và chạy kiểm thử phù hợp trước khi mở PR.
- Comment nên giải thích lý do của một quyết định, không nhắc lại mã nguồn đang làm gì.
- Không bao giờ mã hóa cứng thông tin xác thực, token hoặc bí mật khác.
- Duy trì sự phân tách trách nhiệm rõ ràng mà không giả định một mẫu kiến trúc chưa được phê duyệt.

## Backend: Java 21, Spring Boot và Maven

- Class, interface và enum sử dụng `PascalCase`.
- Method và variable sử dụng `camelCase`.
- Constant sử dụng `UPPER_SNAKE_CASE`.
- Tên package sử dụng chữ thường; package cơ sở là `com.sims`.
- Kiểm tra đầu vào phù hợp, xử lý lỗi rõ ràng và không lộ bí mật hoặc chi tiết kỹ thuật nhạy cảm.
- Giữ method ngắn gọn và dùng tên mô tả đúng mục đích.
- Chỉ thêm dependency Maven khi được chứng minh là cần thiết bởi một công việc đã phê duyệt.

## Frontend: React và Vite

- Tên React component sử dụng `PascalCase`.
- Variable và function JavaScript sử dụng `camelCase`.
- Tên custom hook bắt đầu bằng `use`.
- Tên tệp component khớp tên component khi phù hợp.
- Tách logic tái sử dụng khi cần.
- Sử dụng tên component và function có ý nghĩa.
- Giữ component tập trung hợp lý và tránh logic trùng lặp.
- Không đặt bí mật trong mã nguồn frontend hoặc biến được Vite công khai.
- Tuân theo định dạng của tệp hiện có cho đến khi nhóm áp dụng một công cụ định dạng.

## Công cụ Tùy chọn

Các công cụ tự động định dạng, lint hoặc phân tích tĩnh có thể được đề xuất sau. Chúng là tùy chọn cho đến khi được nhóm phê duyệt và cấu hình trong kho mã nguồn.

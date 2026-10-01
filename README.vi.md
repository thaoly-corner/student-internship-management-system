# Hệ thống Quản lý Thực tập Sinh viên

[English](README.md)

## Tổng quan Dự án

Hệ thống Quản lý Thực tập Sinh viên là một dự án phần mềm đại học được phát triển theo mô hình monorepo. Kho mã nguồn hiện chỉ cung cấp nền tảng backend và frontend có thể chạy được; yêu cầu nghiệp vụ, mô hình miền, lược đồ cơ sở dữ liệu, API endpoint, cơ chế xác thực và kiến trúc chi tiết vẫn chưa được quyết định.

## Thông tin Môn học

- Môn học: CO3011 - Quản lý Dự án Phần mềm (Software Project Management)
- Loại dự án: Dự án phần mềm đại học dành cho nhóm năm thành viên

## Trạng thái Hiện tại

Thiết lập Ban đầu cho Monorepo và Hạ tầng

## Ngăn xếp Công nghệ

- Backend: Java 21, Spring Boot 3.x và Maven
- Frontend: React với Vite
- Cơ sở dữ liệu: PostgreSQL
- Kiểm thử backend: JUnit 5
- Kiểm thử API: Postman
- Quản lý phiên bản: Git và GitHub

## Cấu trúc Kho mã nguồn

```text
.
├── backend/                 Ứng dụng Spring Boot và kiểm thử
├── frontend/                Ứng dụng React và Vite
├── postman/collections/     Bộ sưu tập Postman trong tương lai
├── docs/                    Hướng dẫn đóng góp và tiêu chuẩn dự án
└── .github/                 GitHub Actions CI và mẫu PR
```

Chưa có mô-đun nghiệp vụ hoặc bộ sưu tập API nào.

## Điều kiện Tiên quyết

- Java 21
- Maven 3.6.3 trở lên
- Node.js 20.19+ hoặc 22.12+
- npm
- Quyền truy cập vào cơ sở dữ liệu PostgreSQL do nhóm cấu hình
- Postman, khi có định nghĩa API

## Cấu hình Môi trường

Tạo tệp môi trường cục bộ và thêm các giá trị cho PostgreSQL instance của bạn:

```bash
cp .env.example .env
```

```dotenv
DB_URL=
DB_USERNAME=
DB_PASSWORD=
```

Không commit `.env` hoặc thông tin xác thực thật. Ứng dụng không tự động đọc `.env`; hãy xuất các giá trị của tệp trong shell trước khi khởi động backend.

## Thiết lập và Chạy Backend

Từ thư mục gốc của kho mã nguồn, nạp môi trường đã cấu hình và khởi động Spring Boot:

```bash
set -a
. ./.env
set +a
cd backend
mvn spring-boot:run
```

Backend mặc định khởi động tại `http://localhost:8080`. Chưa có endpoint ứng dụng nào được định nghĩa.

## Thiết lập và Chạy Frontend

```bash
cd frontend
npm ci
npm run dev
```

Vite sẽ hiển thị URL phát triển cục bộ, thông thường là `http://localhost:5173`.

## Kiểm thử và Xác minh

Chạy kiểm thử backend và xác minh đóng gói:

```bash
cd backend
mvn --batch-mode --no-transfer-progress verify
```

Chưa lựa chọn framework kiểm thử frontend. Xác minh bộ khung frontend hiện tại bằng bản dựng production:

```bash
cd frontend
npm ci
npm run build
```

## Tích hợp Liên tục (CI)

GitHub Actions chạy [CI](.github/workflows/ci.yml) khi mở hoặc cập nhật pull request, push lên `main`, `dev`, `release/*`, `hotfix/*`, và khi chạy thủ công từ tab Actions. Hai job chạy song song:

- **Backend test and build:** Java 21, cache thư viện Maven, và `mvn --batch-mode --no-transfer-progress verify` để chạy kiểm thử và đóng gói ứng dụng.
- **Frontend build:** Node.js 24, cache thư viện npm, `npm ci --no-audit --no-fund`, và `npm run build`.

Kiểm thử tải ngữ cảnh backend hiện tắt cấu hình tự động cho cơ sở dữ liệu nên CI không cần PostgreSQL hoặc secrets của kho mã nguồn. Frontend hiện chưa có script test hoặc lint. Lần chạy mới sẽ hủy lần chạy cũ trên cùng pull request hoặc nhánh.

## Quy trình Kho mã nguồn

`main` chứa mã ổn định, sẵn sàng phát hành; `dev` là nhánh tích hợp. Không phát triển trực tiếp trên `main` hoặc phát triển thông thường trực tiếp trên `dev`.

```text
Jira → nhánh feature/bugfix/chore từ dev → tự kiểm tra → commit/push
     → PR vào dev → CI → review/chỉnh sửa → hợp nhất → tích hợp/kiểm thử → cập nhật Jira
```

Các mẫu nhánh: `feature/<JIRA-ID>-<description>`, `bugfix/<JIRA-ID>-<description>`, `chore/<JIRA-ID>-<description>`, `hotfix/<JIRA-ID>-<description>` và `release/<version>`.

Commit: `<type>(<optional-scope>): <JIRA-ID> <description>`; tiêu đề PR: `[SIMS-12] Implement student login`. Giữ cùng mã Jira xuyên suốt công việc, nhánh, commit, PR và thay đổi tích hợp.

Feature/bugfix thông thường đưa vào `dev`. Release đi từ `dev` qua `release/vX.Y.Z`, CI/xác minh và review, rồi vào `main`, gắn tag và đồng bộ về `dev`. Hotfix tạo từ `main`, qua kiểm thử/CI/review rồi vào `main` và `dev`.

Xem [Hướng dẫn Đóng góp](docs/CONTRIBUTING.vi.md), [chính sách nhánh](docs/standards/VERSION_CONTROL.vi.md) và [tiêu chí review](docs/standards/REVIEW_PROCESS.vi.md).

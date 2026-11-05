# Hệ thống Quản lý Thực tập Sinh viên

[English](README.md)

## Tổng quan Dự án

SIMS quản lý một kỳ thực tập của trường đại học từ khi đăng tin đến khi hoàn thành, cho bốn vai trò: Sinh viên, Doanh nghiệp, Giảng viên và Điều phối viên thực tập. Giao diện chỉ dùng tiếng Việt. Yêu cầu lấy từ SIMS-SRS v0.3 và SIMS-UI-Screen-Inventory v0.3 (bản nháp, trong `source/`), được lập chỉ mục trong `requirements/`. Thiết kế và kiến trúc nằm trong `DESIGN.md`, `docs/ARCHITECTURE.md` và `docs/IMPLEMENTATION-BACKLOG.md`.

## Thông tin Môn học

- Môn học: CO3011 - Quản lý Dự án Phần mềm (Software Project Management)
- Loại dự án: Dự án phần mềm đại học dành cho nhóm năm thành viên

## Trạng thái Hiện tại

Đang thực hiện giai đoạn I1. Đã xong các mô-đun: M00 nền tảng backend, M01 nền tảng frontend, M02 xác thực, và M03 dữ liệu mẫu và dữ liệu tham chiếu. Danh mục theo dõi độ bao phủ yêu cầu là `docs/REQUIREMENT_COVERAGE_BASELINE.md`.

## Ngăn xếp Công nghệ

- Backend: Java 21, Spring Boot 3.5, Spring Security, Spring Data JPA, Flyway, Maven (đi kèm wrapper)
- Frontend: React 19 với Vite, React Router, TanStack Query
- Cơ sở dữ liệu: PostgreSQL 16 trở lên
- Kiểm thử: JUnit 5 với Testcontainers (backend), Vitest và Testing Library (frontend), Playwright với axe (đầu cuối, Chrome và Edge)
- Quản lý phiên bản: Git và GitHub

## Cấu trúc Kho mã nguồn

```text
.
├── backend/             Ứng dụng Spring Boot, migration Flyway, kiểm thử
├── frontend/            Ứng dụng React và Vite, kiểm thử đơn vị, kịch bản Playwright trong e2e/
├── requirements/        Chỉ mục yêu cầu dẫn xuất (bản nháp)
├── source/              SRS và danh mục màn hình gốc (bản nháp)
├── docs/                Đánh giá, quyết định, đặc tả thiết kế, kiến trúc, backlog, tiêu chuẩn
├── docker-compose.yml   PostgreSQL 16 cục bộ (tùy chọn)
└── .github/             GitHub Actions CI và mẫu PR
```

## Điều kiện Tiên quyết

- JDK 21 trở lên (CI dùng 21). Không cần cài Maven: dùng `./mvnw`.
- Node.js 20.19+, 22.12+ hoặc 24
- PostgreSQL 16 trở lên: dịch vụ cục bộ, hoặc Docker để chạy `docker compose up -d db`
- Docker, cũng cần cho kiểm thử tích hợp backend (Testcontainers)

## Cấu hình Môi trường

```bash
cp .env.example .env
```

Điền `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` và `SIMS_SEED_PASSWORD`. `SIMS_SEED_PASSWORD` là mật khẩu dạng thường gán cho mọi tài khoản mẫu, dài ít nhất 8 ký tự. Không bao giờ commit `.env`. Ứng dụng không tự đọc `.env`, nên hãy xuất các giá trị trong shell trước:

```bash
set -a; . ./.env; set +a
```

## Chạy Cục bộ (hai tiến trình)

```bash
docker compose up -d db                                     # tùy chọn: PostgreSQL 16 trên POSTGRES_PORT (mặc định 5433)
cd backend
./mvnw spring-boot:run -Dspring-boot.run.profiles=seed      # đặt lại cơ sở dữ liệu, nạp dữ liệu mẫu rồi thoát
./mvnw spring-boot:run                                      # API tại http://localhost:8080
```

```bash
cd frontend
npm ci
npm run dev                                                 # http://localhost:5173, chuyển tiếp /api tới :8080
```

- **Nạp lại dữ liệu mẫu:** lệnh nạp luôn đặt lại lược đồ, nên hãy chạy lại sau khi kéo migration mới về.
- **Cổng 8080 đã bị chiếm:** chạy backend với `SERVER_PORT=8081` và frontend với `SIMS_API_TARGET=http://localhost:8081`.
- **Tài khoản mẫu:** mọi tài khoản dùng giá trị `SIMS_SEED_PASSWORD`. Danh sách đầy đủ nằm trong `backend/src/main/java/com/sims/seed/SeedData.java`, ví dụ:
  - `dpv.pham.thuha@sims.example.edu` (Điều phối viên)
  - `gv.le.hoangphuc@sims.example.edu` (Giảng viên)
  - `dn.nguyen.vantai@sims.example.edu` (Doanh nghiệp)
  - `sv.2212345@sims.example.edu` (Sinh viên)
- **Dữ liệu mẫu:** toàn bộ người, doanh nghiệp và địa chỉ trong đó đều là giả lập.

## Kiểm thử và Xác minh

```bash
cd backend && ./mvnw verify                      # kiểm thử đơn vị và tích hợp (cần Docker)
cd frontend && npm run lint && npm test && npm run build
cd frontend && npm run test:e2e                  # cần cả hai tiến trình đang chạy và dữ liệu mẫu mới; đọc SIMS_SEED_PASSWORD
```

## Tích hợp Liên tục (CI)

GitHub Actions chạy [CI](.github/workflows/ci.yml) khi mở hoặc cập nhật pull request, khi push lên `main`, `dev`, `release/*` và `hotfix/*`, và khi chạy thủ công. Có ba job:

- **Backend test and build:** JDK 21 và `./mvnw verify`, gồm cả kiểm thử PostgreSQL bằng Testcontainers.
- **Frontend lint, test and build:** Node.js 24, `npm ci`, `npm run lint`, `npm test`, `npm run build`.
- **Quét bí mật:** gitleaks trên toàn bộ lịch sử. Các cảnh báo nhầm đã được rà soát nằm trong `.gitleaksignore`.

Bộ kiểm thử đầu cuối cần backend, cơ sở dữ liệu và trình duyệt đang chạy, nên được chạy cục bộ.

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

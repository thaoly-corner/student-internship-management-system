# Hệ thống Quản lý Thực tập Sinh viên

[English](README.md)

## Tổng quan Dự án

SIMS quản lý một kỳ thực tập của trường đại học từ khi đăng tin đến khi hoàn thành, cho bốn vai trò: Sinh viên, Doanh nghiệp, Giảng viên và Điều phối viên thực tập. Giao diện chỉ dùng tiếng Việt. Yêu cầu lấy từ SIMS-SRS v0.3 và SIMS-UI-Screen-Inventory v0.3 (bản nháp, trong `source/`), được lập chỉ mục trong `requirements/`. Thiết kế và kiến trúc nằm trong `DESIGN.md`, `docs/ARCHITECTURE.md` và `docs/IMPLEMENTATION-BACKLOG.md`.

## Thông tin Môn học

- Môn học: CO3011 - Quản lý Dự án Phần mềm (Software Project Management)
- Loại dự án: Dự án phần mềm đại học dành cho nhóm năm thành viên

## Trạng thái Hiện tại

Đã triển khai I1 và I2 (M00–M10). I2 gồm xem tin/ứng tuyển, xét duyệt đơn, danh sách thực tập theo quyền, phân công giảng viên, hủy thực tập có lịch sử, đóng tin và quản lý kỳ. Xem [bàn giao I2](docs/I2-IMPLEMENTATION.md), [backlog](docs/IMPLEMENTATION-BACKLOG.md) và [độ bao phủ yêu cầu](docs/REQUIREMENT_COVERAGE_BASELINE.md). I3 bắt đầu từ M11; các phần của màn hình dùng chung được triển khai theo từng increment (DEC-06).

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
- Node.js 24 (khớp CI và yêu cầu của các thư viện)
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

Với PowerShell, chạy từ thư mục repository (cũng dùng được file `.env` đặt ở thư mục cha của workspace):

```powershell
$taskEnvFile = if (Test-Path -LiteralPath '.env') { '.env' } else { '..\.env' }
Get-Content -LiteralPath $taskEnvFile | ForEach-Object {
    if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$') {
        $taskValue = $matches[2].Trim().Trim('"').Trim("'")
        Set-Item -LiteralPath ('Env:' + $matches[1]) -Value $taskValue
    }
}
```

Trong thư mục `backend`, dùng `.\mvnw.cmd spring-boot:run`. Dùng `npm.cmd` nếu PowerShell chặn `npm.ps1`. Mỗi terminal cần cấu hình phải nạp lại các biến môi trường.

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

- **Cập nhật cơ sở dữ liệu:** khởi động bình thường sẽ chạy migration Flyway và giữ dữ liệu. Lệnh seed đặt lại toàn bộ lược đồ; chỉ chạy trên database demo có thể xóa khi cần dữ liệu mẫu mới.
- **Cổng 8080 đã bị chiếm:** chạy backend với `SERVER_PORT=8081` và frontend với `SIMS_API_TARGET=http://localhost:8081`.
- **Tài khoản mẫu:** mọi tài khoản dùng giá trị `SIMS_SEED_PASSWORD`. Danh sách đầy đủ nằm trong `backend/src/main/java/com/sims/seed/SeedData.java`, ví dụ:
  - `dpv.pham.thuha@sims.example.edu` (Điều phối viên)
  - `gv.le.hoangphuc@sims.example.edu` (Giảng viên)
  - `dn.nguyen.vantai@sims.example.edu` (Doanh nghiệp)
  - `sv.2212345@sims.example.edu` (Sinh viên)
- **Dữ liệu mẫu:** toàn bộ người, doanh nghiệp và địa chỉ trong đó đều là giả lập.
- **Demo đánh giá:** doanh nghiệp `dn.nguyen.vantai@sims.example.edu` và giảng viên `gv.le.hoangphuc@sims.example.edu` mở danh sách sinh viên để đánh giá thực tập của `sv.2212345@sims.example.edu`. Điều phối viên có thể mở lại phiếu đã nộp trong hồ sơ thực tập. Điểm 0–10, tối đa một chữ số thập phân theo đề xuất PA-05; thang điểm và độ chính xác vẫn chờ xác nhận (DEC-04, OQ-05).
- **Demo I3 (M14):** điều phối viên đổi giảng viên ở K-06 (*Đổi*) và xử lý yêu cầu hủy mà sinh viên gửi từ *Kỳ thực tập của tôi*; số yêu cầu đang mở hiện ở trang tổng quan. Giảng viên lọc *Sinh viên hướng dẫn* theo lớp, trạng thái và mốc quá hạn.
- **Demo điều kiện hoàn tất:** mở hồ sơ `sv.2212358@sims.example.edu` trong danh sách thực tập của điều phối viên. Ngày kết thúc mẫu còn ở tương lai; có thể dùng quyết định thời hạn kèm lý do để thử ngay. Hệ thống xét lại khi nộp báo cáo cuối kỳ, nộp hoặc mở lại đánh giá, đổi ngày kết thúc hoặc quyết định thời hạn, và lúc 00:05 mỗi ngày (Asia/Ho_Chi_Minh). Hoàn thành cần đủ cả bốn điều kiện; theo PA-07 ngày kết thúc dự kiến được tính là ngày đã kết thúc.
- **Demo I4 (M15–M18):** seed thêm tin đã đóng *Thực tập sinh Kiểm thử tự động* (Sông Xanh, giảng viên `gv.nguyen.thimai@sims.example.edu`), đợt thực tập đã kết thúc 2 ngày trước. `sv.2212349@sims.example.edu` đã **Hoàn thành** (đã nộp báo cáo cuối kỳ và đủ hai đánh giá; xem *Kết quả thực tập* và X-03). `sv.2212352@sims.example.edu` và `sv.2212355@sims.example.edu` vẫn Đang thực tập vì đánh giá của giảng viên mới là bản nháp: hai hồ sơ này hiện trong tab *Cần chú ý* của điều phối viên và panel *Đánh giá cần nộp* của giảng viên. Dữ liệu được tạo qua service thật (SeedRunnerTest); `e2e/completion.spec.js` hoàn tất mỗi trình duyệt một hồ sơ trong hai hồ sơ đang chờ.
- **Demo I3 (M13):** `sv.2212358@sims.example.edu` có thực tập đang diễn ra (seed lùi 38 ngày, trạng thái Đang thực tập) với ba báo cáo tuần; `gv.tran.quocbao@sims.example.edu` thấy *Báo cáo chờ nhận xét* ở trang chủ và nhận xét trong X-05.
- **Demo I3 (M12):** `sv.2212345@sims.example.edu` (giảng viên `gv.le.hoangphuc@sims.example.edu`) đánh dấu hoàn thành mốc kèm minh chứng ở *Kỳ thực tập của tôi*; `sv.2212346@sims.example.edu` cho thấy trường hợp chưa có giảng viên (BR8). Giảng viên chỉnh mốc từ *Sinh viên hướng dẫn* → *Mốc công việc*; điều phối viên sửa *Mẫu mốc công việc*.
- **Demo I3 (M11):** đăng nhập `sv.2212346@sims.example.edu`, mở *Tài liệu và báo cáo* để tải lên, tải xuống và xóa tài liệu liên quan. Tệp được lưu dưới `SIMS_STORAGE_ROOT` (mặc định `backend/data/files`, đã bỏ qua trong Git); seed không tạo tệp.
- **Demo I2:** `sv.2212346@sims.example.edu` có thực tập chờ phân công giảng viên; `sv.2212357@sims.example.edu` có thực tập đã hủy kèm lý do/lịch sử. Seed cũng có trường hợp BR2, tin đủ chỗ, đơn đã rút, tin hết hạn và kỳ/tin cũ đã đóng. Mọi tài khoản mẫu dùng `SIMS_SEED_PASSWORD`.

## Lệnh Makefile (Bash/WSL)

Từ thư mục gốc, chạy `make` để xem danh sách lệnh. Sau khi cấu hình `.env`:

```bash
make db-up        # khởi động PostgreSQL
make install      # cài dependency frontend; npm ci tạo lại node_modules
make dev          # chạy backend và frontend; Ctrl+C để dừng
```

Cũng có thể chạy riêng `make backend` và `make frontend` trong hai terminal. Dùng `make test`, `make lint`, `make build` và `make e2e` để kiểm thử. `make e2e` cần ứng dụng đang chạy và dữ liệu mẫu như hướng dẫn bên dưới. `make db-down` dừng container và giữ dữ liệu.

`make seed` đặt lại toàn bộ schema của database được cấu hình trong `DB_URL`; chỉ dùng cho database demo có thể xóa.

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

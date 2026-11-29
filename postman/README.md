# Postman: kiểm thử API SIMS

| File | Dùng để |
|---|---|
| `collections/SIMS-API-scenario.postman_collection.json` | Kịch bản chạy tuần tự có kiểm thử tự động: xác thực, bốn vai trò, ma trận phân quyền 401/403 ở server, validation 422, xung đột trạng thái 409. |
| `collections/SIMS-API-reference.postman_collection.json` | Mọi endpoint của backend, nhóm theo module, kèm body mẫu. Gọi tay; không có kiểm thử. |
| `environments/SIMS-local.postman_environment.json` | `baseUrl` và tài khoản mẫu. `seedPassword` để trống, tự điền. |
| `build-collections.mjs` | Nguồn sinh hai collection. Sửa file này rồi chạy `node postman/build-collections.mjs`; không sửa JSON bằng tay. |

## Chạy

1. Chạy database, `make seed`, rồi `make backend` (API tại `http://localhost:8080`).
2. Postman: Import ba file JSON, chọn environment **SIMS · local**, điền `seedPassword` bằng giá trị `SIMS_SEED_PASSWORD` (kiểu *secret*, không commit giá trị này).
3. Chạy collection **SIMS API · Kịch bản kiểm thử** bằng Collection Runner, giữ đúng thứ tự thư mục 00 → 05.

Dòng lệnh (Newman):

```bash
npx newman run postman/collections/SIMS-API-scenario.postman_collection.json \
  -e postman/environments/SIMS-local.postman_environment.json \
  --env-var "seedPassword=$SIMS_SEED_PASSWORD"
```

## Cách xác thực hoạt động

Backend dùng phiên cookie `SIMS_SESSION` (HttpOnly) và CSRF cookie `XSRF-TOKEN` (`SecurityConfig`). Script cấp collection
đọc `XSRF-TOKEN` từ mỗi phản hồi và gắn header `X-XSRF-TOKEN` cho POST/PUT/DELETE. Vì Postman chỉ có một cookie jar cho
`localhost`, mỗi lúc chỉ một vai trò đăng nhập: mỗi thư mục mở đầu bằng *Đăng nhập* và kết thúc bằng *Đăng xuất* + *Lấy CSRF token*.

## Lưu ý

- Kịch bản **ghi dữ liệu**: thư mục 02 tạo hai tin tuyển dụng, thư mục 03 duyệt một tin và từ chối tin kia; hồ sơ sinh viên
  được lưu lại với cùng giá trị (tăng `version`). Chạy `make seed` để về dữ liệu mẫu ban đầu.
- Các request cần id lấy từ request trước (ví dụ `studentPlacementId`) sẽ tự bỏ qua nếu dữ liệu không có bản ghi tương ứng.
- Request ghi trong collection tham chiếu cần `version` hiện tại của bản ghi (khóa lạc quan); sai `version` trả 409 `STALE_STATE`.
- Collection kiểm thử API thật, không thay cho kiểm thử backend (`./mvnw test`, gồm `PermissionMatrixTest`).

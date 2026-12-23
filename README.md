# Lưu & Khôi phục TKB HUST (Bookmarklet tự cập nhật)

Bookmarklet hỗ trợ lưu và khôi phục toàn bộ trạng thái soạn thời khóa biểu trên [hungitb.github.io/tkb-hust](https://hungitb.github.io/tkb-hust/):
- Danh sách môn học & chương trình đào tạo (`CT CHUẨN`, `ELITECH`, `SIE`)
- Từng mã lớp đã chọn / bỏ chọn trong `Chọn lớp`
- Trạng thái `Tạm bỏ qua khi xếp TKB`
- Các buổi nghỉ sáng/chiều & `Cài đặt trang web nâng cao`
- File Excel thời khóa biểu (`.xlsx`/`.xls`) lưu cục bộ trong `IndexedDB` của trình duyệt

## Cách đưa lên GitHub Pages (chỉ làm 1 lần)

1. Tạo một repository **Public** mới trên GitHub (ví dụ `tkb-hust-saver`).
2. Push thư mục này lên nhánh `main`:
   ```bash
   git remote add origin https://github.com/<USERNAME>/<REPO>.git
   git push -u origin main
   ```
3. Vào **Settings → Pages** của repo trên GitHub → mục **Branch** chọn `main` (`/ (root)`) → bấm **Save**.
4. Đợi ~1 phút, mở trang `https://<USERNAME>.github.io/<REPO>/` và gửi link đó cho bạn bè:
   - Mọi người chỉ cần **kéo thả nút xanh** lên thanh dấu trang (hoặc copy mã 1 dòng).
   - Về sau mỗi khi bạn sửa `tkb-saver.js` (nhớ tăng `TOOL_VERSION`) và `git push`, tất cả mọi người sẽ **tự động dùng bản mới nhất** ngay lần bấm tiếp theo!

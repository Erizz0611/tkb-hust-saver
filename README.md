# 📚 Lưu & Khôi phục TKB HUST (Bookmarklet tự cập nhật)

Bookmarklet hỗ trợ lưu và khôi phục toàn bộ trạng thái soạn thời khóa biểu trên [hungitb.github.io/tkb-hust](https://hungitb.github.io/tkb-hust/):
- Danh sách môn học & chương trình đào tạo (`CT CHUẨN`, `ELITECH`, `SIE`)
- Từng mã lớp đã chọn / bỏ chọn trong `Chọn lớp`
- Trạng thái `Tạm bỏ qua khi xếp TKB`
- Các buổi nghỉ sáng/chiều & `Cài đặt trang web nâng cao`
- File Excel thời khóa biểu (`.xlsx`/`.xls`) lưu cục bộ trong `IndexedDB` của trình duyệt

## Cài đặt nhanh (tự động cập nhật bản mới nhất)

- **Cách 1 (Kéo thả 1 chạm):** Mở trang [https://erizz0611.github.io/tkb-hust-saver/](https://erizz0611.github.io/tkb-hust-saver/) rồi kéo nút xanh lên Thanh dấu trang Chrome (`Ctrl + Shift + B`).
- **Cách 2 (Dán thủ công):** Tạo dấu trang mới trên Chrome và dán đoạn mã 1 dòng sau vào ô **URL**:
  ```javascript
  javascript:(function(){if(!location.href.includes('hungitb.github.io/tkb-hust'))return alert('Bookmarklet này chỉ dùng trên https://hungitb.github.io/tkb-hust/');var s=document.createElement('script');s.src='https://erizz0611.github.io/tkb-hust-saver/tkb-saver.js?t='+Date.now();s.onerror=function(){alert('Không tải được tool TKB HUST từ GitHub!');};document.head.appendChild(s);})();
  ```

## Cập nhật tool cho tất cả mọi người

Mỗi khi sửa `tkb-saver.js`, chỉ cần tăng `TOOL_VERSION` và `git push` lên nhánh `main` — tất cả mọi người sẽ tự động dùng bản mới nhất ngay lần bấm tiếp theo.

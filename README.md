# Thiệp Giáng sinh 3D

Cây thông 3D tự mọc, sau đó hiện một phong bì thắt nơ. Chạm vào phong bì để mở tấm thiệp viết tay, có nhạc đi kèm. Làm bằng HTML, CSS và JavaScript thuần, không cần cài đặt hay build.

## Đưa lên GitHub Pages

1. Vào <https://github.com/new>, đặt tên kho, ví dụ `merry-christmas`, chọn **Public** rồi bấm **Create repository**.
2. Bấm **uploading an existing file**. Mở thư mục dự án, chọn **tất cả những gì bên trong** (`index.html`, `css`, `js`, `images`, `music`, `vendor`, `README.md`) rồi kéo vào trang. Bấm **Commit changes**.
3. Vào **Settings → Pages**. Ở mục **Source** chọn **Deploy from a branch**, ở mục **Branch** chọn `main` và `/ (root)`, rồi bấm **Save**.
4. Chờ vài phút rồi tải lại trang Settings → Pages. Link thiệp có dạng `https://TEN-GITHUB.github.io/merry-christmas/`.

> **Riêng tư:** kho Public nghĩa là ai tìm thấy cũng xem được ảnh thiệp viết tay. Thẻ `noindex` trong `index.html` chỉ xin công cụ tìm kiếm bỏ qua trang, không khóa trang lại.

## Chạy thử trên máy

Mở **cả thư mục** bằng WebStorm, mở `index.html` rồi bấm biểu tượng Chrome ở góc trên bên phải.
Hoặc chạy lệnh sau trong thư mục dự án rồi vào <http://localhost:8000>:

    python3 -m http.server 8000

Bấm đúp vào `index.html` cũng xem được.

## Cấu trúc

| File | Nội dung |
|---|---|
| `index.html` | Khung trang, hình vẽ phong bì và nơ |
| `css/style.css` | Màu sắc, bố cục, toàn bộ chuyển động của phong bì và thiệp |
| `js/config.js` | **Cài đặt**: file nhạc, âm lượng, link bài hát |
| `js/card.js` | Thứ tự các cảnh mở thiệp, lật trang, vuốt |
| `js/music.js` | Bật, tắt nhạc nền |
| `js/tree.js` | Cây thông 3D, tuyết, camera |
| `images/` | Bìa, hai trang trong, ảnh xem trước, biểu tượng |
| `music/` | Nhạc nền `nhac.mp3` |
| `vendor/` | Thư viện Three.js r160 (giấy phép MIT) |

## Chỉnh sửa thường gặp

- **Đổi nhạc nền:** chép file mp3 khác vào `music/`, rồi sửa `music` trong `js/config.js`. Chỉ dùng nhạc được phép đăng lại (xem mục Bản quyền).
- **Đổi link nút "Nghe bài hát":** sửa `songLink` trong `js/config.js`.
- **Đổi thiệp:** thay ảnh cùng tên trong `images/`, và sửa phần chữ `alt` trong `index.html` cho khớp.
- **Đổi màu phong bì:** trong `index.html`, thay `#7fc0de` (thân) và `#92cde6` (nắp).
- **Đổi tốc độ mở thiệp:** các số mili giây trong hàm `openCard()` ở `js/card.js`.
- **Cây mọc nhanh hay chậm:** `GROW_TIME` ở đầu `js/tree.js`.

## Ảnh xem trước khi gửi link

Messenger và Zalo cần địa chỉ đầy đủ, nên dòng `og:image` trong `index.html` ghi sẵn link của trang này. Nếu đổi tên kho hoặc địa chỉ trang, nhớ sửa lại dòng đó.

## Bản quyền

Nhạc nền `music/nhac.mp3` là bản phối riêng, tạo bằng máy cho thiệp này, dựa trên hai giai điệu đã thuộc về công chúng: *Jingle Bells* (James Pierpont, 1857) và *Deck the Halls* (dân ca xứ Wales).

Nếu thay nhạc, hãy lấy từ nơi cho phép dùng lại, ví dụ Pixabay Music hoặc YouTube Audio Library, và đọc giấy phép của từng bài. Ghi nguồn không thay cho việc xin phép.
 Mẫu bìa thiệp thuộc về nhà sản xuất thiệp.

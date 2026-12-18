'use strict';
// The REST API answers errors in English (docs/API.md); this file says the same thing in Vietnamese for the pages.
// [pattern, text]: $1, $2 are the values inside the English message. The first pattern that matches wins.
const API_MESSAGES = [
  // account
  [/^Email already exists$/, 'Email này đã được đăng ký.'],
  [/^Email is invalid$/, 'Email chưa đúng định dạng.'],
  [/^Email or Password is incorrect$/, 'Email hoặc mật khẩu chưa đúng.'],
  [/^Password must be at least (\d+) characters$/, 'Mật khẩu cần ít nhất $1 ký tự.'],
  [/^Old password is incorrect$/, 'Mật khẩu hiện tại chưa đúng.'],
  [/^New password must be different/, 'Mật khẩu mới phải khác mật khẩu hiện tại.'],
  [/phone must be 10 digits/i, 'Số điện thoại gồm 10 chữ số và bắt đầu bằng 0.'],
  [/^User is disabled$/, 'Tài khoản đang bị khóa.'],
  [/^Please log in first$/, 'Vui lòng đăng nhập.'],
  [/^You do not have permission$/, 'Bạn không có quyền thực hiện thao tác này.'],
  [/^You cannot change your own (status|role)$/, 'Bạn không thể tự đổi trạng thái hoặc vai trò của mình.'],
  // cart, checkout and wallet
  [/^(.+) is sold out\./, '$1 đã hết hàng. Hãy cập nhật giỏ hàng.'],
  [/^Only (\d+) left of (.+)\. Please update your cart$/, 'Chỉ còn $1 sản phẩm $2. Hãy cập nhật giỏ hàng.'],
  [/^A product in your cart is no longer available$/, 'Một sản phẩm trong giỏ không còn bán. Hãy xóa sản phẩm đó khỏi giỏ.'],
  [/^A store in your cart is no longer active$/, 'Một cửa hàng trong giỏ đã ngừng hoạt động. Hãy xóa sản phẩm của cửa hàng đó khỏi giỏ.'],
  [/^Please select at least one item/, 'Hãy chọn ít nhất một sản phẩm trong giỏ.'],
  [/^Insufficient wallet balance/, 'Số dư ví không đủ để thanh toán.'],
  [/^Balance is not enough/, 'Số dư ví không đủ để trừ.'],
  [/^Quantity must be at least 1$/, 'Số lượng ít nhất là 1.'],
  // orders, ratings and complaints
  [/^Cannot change (order|product|store)/, 'Trạng thái đã thay đổi nên thao tác này không còn thực hiện được. Hãy tải lại trang.'],
  [/status has just changed, please reload$/, 'Trạng thái vừa được người khác thay đổi. Hãy tải lại trang.'],
  [/^You have already rated/, 'Bạn đã đánh giá sản phẩm này rồi.'],
  [/^You can rate a product after/, 'Bạn chỉ đánh giá được sau khi đã nhận hàng.'],
  [/^This order already has a complaint$/, 'Đơn này đã có khiếu nại.'],
  [/^Complaint was already resolved$/, 'Khiếu nại này đã được xử lý trước đó.'],
  [/^Shop did not confirm within (\d+) hours$/, 'Shop không xác nhận trong $1 giờ nên hệ thống tự hủy.'],
  // products, shops and categories
  [/^Category still has products$/, 'Danh mục vẫn còn sản phẩm nên chưa xóa được.'],
  [/^Category already exists$/, 'Danh mục này đã có.'],
  [/^Variant '(.+)' already exists$/, 'Phân loại "$1" đã có.'],
  [/^A product must keep at least one variant/, 'Sản phẩm phải còn ít nhất một phân loại. Hãy xóa cả sản phẩm nếu không bán nữa.'],
  [/^Your store is not active$/, 'Cửa hàng chưa hoạt động nên chưa thể thay đổi sản phẩm.'],
  [/^(Price|Stock|Prices) must not be negative$/, 'Giá và tồn kho không được âm.'],
  [/^Price must have at most/, 'Giá bán quá lớn.'],
  // uploads
  [/^File is too large/, 'Ảnh quá lớn. Chọn ảnh tối đa 5 MB.'],
  [/^(Only JPEG or PNG images are allowed|The file is not a valid image|The file is empty|Image is too large)/, 'Ảnh không hợp lệ. Chọn ảnh PNG hoặc JPEG tối đa 5 MB.'],
  // general
  [/^Product not found$/, 'Sản phẩm này không còn bán hoặc không tồn tại.'],
  [/^Store not found$/, 'Cửa hàng này không hoạt động hoặc không tồn tại.'],
  [/^Order not found$/, 'Không tìm thấy đơn hàng này.'],
  [/ not found( in cart)?$/, 'Không tìm thấy nội dung này. Hãy tải lại trang.'],
  [/ is required$/, 'Vui lòng nhập đủ thông tin bắt buộc.'],
  [/ must be at most (\d+) characters$/, 'Nội dung nhập quá dài (tối đa $1 ký tự).'],
  [/^Internal server error$/, 'Máy chủ đang gặp lỗi. Vui lòng thử lại sau.']
];

// Validation errors look like "account.email: Email is invalid": the field name in front is dropped
function apiMessage(text) {
  const message = text.replace(/^[\w.[\]]+: /, '');
  for (const [pattern, vietnamese] of API_MESSAGES) {
    const match = pattern.exec(message);
    if (match) return vietnamese.replace(/\$(\d)/g, (all, n) => match[n]);
  }
  return message;
}

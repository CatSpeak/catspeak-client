// Các route ẩn widget trợ giúp toàn cục (nút "?" nổi góc phải-dưới):
// phòng học trực tuyến, chat, phòng thi đánh giá trình độ và các form dài một cột
// — nơi nút "?" đè lên khối nút điều khiển/CTA cuối khung.
const HELP_HIDDEN_PATHS = [
  "/meet",
  "/room",
  "/chat",
  // Phòng thi đánh giá trình độ: "?" đè lên nút "Hoàn tất câu trả lời" ở góc phải-dưới.
  "/level-assessment/session",
  // Form tạo dài (khóa học, lớp, bài nộp, đề thi, voucher) và trình soạn/làm bài:
  // FAB "?" che nút Lưu/Hủy ở thanh hành động dưới cùng trên màn hẹp.
  "/courses/create",
  "/classes/create-class",
  "/create-assignment",
  "/create-exam",
  "/vouchers/create",
  "/quiz/",
  "/assignment/",
  "/workspace/vocabulary-galaxy",
  // Khu vực cài đặt: FAB "?" đè lên thanh hành động/nút lưu ở cột nội dung.
  "/setting",
]

export const isHelpHidden = (pathname = "") =>
  HELP_HIDDEN_PATHS.some((path) => pathname.includes(path))
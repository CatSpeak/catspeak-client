export default {
  title: "Bản ghi hình",
  refresh: "Làm mới",
  planRequiredTitle: "Cần gói Pro",
  planRequired:
    "Tính năng ghi hình cuộc gọi yêu cầu gói có quyền ghi hình. Nâng cấp CatSpeak Pro để ghi hình cuộc gọi và quản lý bản ghi của bạn!",
  upgradeToPro: "Nâng cấp Pro",
  proRequired:
    "Tính năng ghi hình chỉ dành cho tài khoản Pro (hoặc Giáo viên trong phòng học). Vui lòng nâng cấp gói Pro để ghi hình cuộc gọi!",
  proBadge: "Pro",
  storage: {
    title: "Dung lượng",
    used: "{{used}} / {{limit}} MB",
    percentUsed: "Đã dùng {{percent}}%",
    limit_used: "trong số {{limit}} đã dùng",
    quotaExceeded:
      "Đã hết dung lượng — xoá bớt bản ghi để giải phóng không gian",
    warningAlmostFull:
      "Dung lượng lưu trữ sắp đầy. Recording có thể tự động dừng nếu vượt quá giới hạn.",
    warningLimitReached:
      "Recording đã tự động dừng do vượt quá dung lượng lưu trữ. File recording đã được lưu một phần.",
  },
  errors: {
    proRequired:
      "Tính năng ghi hình chỉ dành cho tài khoản Pro (hoặc Giáo viên trong phòng học). Vui lòng nâng cấp gói Pro để ghi hình cuộc gọi!",
    noRoom: "Không có phòng đang hoạt động — không thể ghi hình.",
    noEgress:
      "Đã bắt đầu ghi hình nhưng không nhận được ID nguồn ra — việc dừng có thể không hoạt động.",
    noMedia:
      "Vui lòng bật camera, micrô hoặc chia sẻ màn hình trước khi ghi hình.",
    interrupted:
      "Recording trước đó đã bị gián đoạn. File recording đã được lưu một phần.",
    disconnected: "Kết nối bị gián đoạn. Recording tạm dừng...",
  },
  list: {
    emptyTitle: "Chưa có bản ghi nào",
    emptyDescription: "Khi bạn ghi hình cuộc gọi, chúng sẽ xuất hiện ở đây.",
    count_one: "1 bản ghi",
    count_other: "{{count}} bản ghi",
    fileUnavailable: "Không có file — bản ghi có thể đang được xử lý",
    error: "Không thể tải danh sách bản ghi.",
    retry: "Thử lại",
    noResults: "Không có bản ghi nào phù hợp với bộ lọc.",
  },
  filters: {
    all: "Tất cả",
    local: "Cục bộ",
    drive: "Google Drive",
  },
  status: {
    completed: "hoàn thành",
    failed: "thất bại",
    partialCompleted: "lưu một phần",
  },
  player: {
    title: "Bản ghi hình",
    defaultTitle: "Video bài giảng",
    loadingVideo: "Đang tải video...",
    videoNotAvailable: "Đường dẫn video hiện không khả dụng.",
    videoLoadError: "Không thể phát video bài giảng.",
    retry: "Thử lại",
    browserNotSupported: "Trình duyệt của bạn không hỗ trợ thẻ video.",
    urlExpiry: "Liên kết hết hạn sau 60 phút",
    meetingIdFallback: "Bản ghi #{{id}}",
    sessionBadge: "Buổi {{number}}",
    publishedBadge: "Đã đăng lên giảng đường",
    draftBadge: "Bản nháp (Chưa đăng)",
  },
  deleteModal: {
    title: "Xóa bản ghi?",
    description: "Hành động này sẽ xóa vĩnh viễn bản ghi",
    cannotUndo: "Hành động này không thể hoàn tác.",
    cancel: "Hủy",
    confirm: "Xóa",
    deleting: "Đang xóa…",
  },
  actions: {
    play: "Phát bản ghi",
    playUnavailable: "Không có file",
    download: "Tải xuống bản ghi",
    downloadUnavailable: "Không có file",
    delete: "Xóa bản ghi",
    savedToDrive: "Đã lưu trên Drive",
    startSuccess: "Đã bắt đầu ghi hình",
    stopSuccess: "Đã dừng ghi hình — đang tải lên…",
    deleteSuccess: "Đã xóa bản ghi",
    deleteFailed: "Không thể xóa bản ghi.",
    viewRecordings: "Xem bản ghi",
    uploadingToDrive: "Đang tải lên Google Drive...",
    uploadToDrive: "Tải lên Drive",
  },
}

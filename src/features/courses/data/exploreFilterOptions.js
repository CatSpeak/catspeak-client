export const getExploreLanguageOptions = (labels) => [
  { value: "all", label: labels.allLanguages || "Tất cả ngôn ngữ" },
  { value: "english", label: labels.languages?.English || "English" },
  { value: "chinese", label: labels.languages?.Chinese || "Chinese" },
  { value: "japanese", label: labels.languages?.Japanese || "Japanese" },
  { value: "vietnamese", label: labels.languages?.Vietnamese || "Vietnamese" },
]

export const getExploreEnrollmentStatusOptions = (labels) => [
  { value: "all", label: labels.enrollmentStatusAll || "Tất cả" },
  { value: "open", label: labels.enrollmentStatusOpen || "Đang mở đăng ký" },
  { value: "upcoming", label: labels.enrollmentStatusUpcoming || "Chưa mở đăng ký" },
  { value: "closed", label: labels.enrollmentStatusClosed || "Đã đóng đăng ký" },
]

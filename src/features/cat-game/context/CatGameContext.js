import { createContext } from "react"

/**
 * Hai context tách riêng: thành phần chỉ gửi hành động (nút bấm) không phải vẽ lại khi chỉ số đổi.
 * Phiên làm bài sẽ có context riêng (bước 2), để gõ đáp án không vẽ lại HUD.
 */
export const CatGameStateContext = createContext(null)
export const CatGameDispatchContext = createContext(null)

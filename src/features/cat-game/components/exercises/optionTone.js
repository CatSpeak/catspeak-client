import { OPTION_BAD, OPTION_IDLE, OPTION_OK, OPTION_SELECTED } from "../ui"

/** Trạng thái màu của một ô lựa chọn trước và sau khi chấm. */
export const optionTone = ({ index, selected, correct, checked }) => {
  if (!checked) return selected === index ? OPTION_SELECTED : OPTION_IDLE
  if (index === correct) return OPTION_OK
  if (index === selected) return OPTION_BAD
  return `${OPTION_IDLE} opacity-60`
}

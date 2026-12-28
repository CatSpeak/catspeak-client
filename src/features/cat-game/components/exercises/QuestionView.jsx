import React from "react"
import ChoiceQuestion from "./ChoiceQuestion"
import TrueFalseQuestion from "./TrueFalseQuestion"
import MatchQuestion from "./MatchQuestion"
import OrderQuestion from "./OrderQuestion"
import TypeQuestion from "./TypeQuestion"
import SpeakQuestion from "./SpeakQuestion"
import StrokeQuestion from "./StrokeQuestion"

const VIEWS = {
  mc: ChoiceQuestion,
  fill: ChoiceQuestion,
  ls: ChoiceQuestion,
  rd: ChoiceQuestion,
  tf: TrueFalseQuestion,
  match: MatchQuestion,
  order: OrderQuestion,
  tr: TypeQuestion,
  lt: TypeQuestion,
  sr: SpeakQuestion,
  stroke: StrokeQuestion,
}

/** Chọn component theo dạng câu hỏi (`q.t`). */
const QuestionView = (props) => {
  const View = VIEWS[props.item.q.t]
  return View ? <View {...props} /> : null
}

export default QuestionView

import React, { useState } from 'react';
import { useLanguage } from "@/shared/context/LanguageContext";

const BADGE_BASE =
  'px-2.5 py-1 rounded-full border text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap';

// Distinct tones per quiz state: neutral = not started, sky = scheduled,
// blue = submitted, emerald = passed, rose = failed/expired, amber = in progress.
const TONE_CLASSES = {
  neutral:
    'bg-gray-100 dark:bg-[#2A2A2A] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-[#3F3F3F]',
  sky: 'bg-sky-50 dark:bg-sky-950/30 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-900/40',
  blue: 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900/40',
  success:
    'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/40',
  warning:
    'bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-900/40',
  danger:
    'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900/40',
};

const Badge = ({ tone = 'neutral', children }) => (
  <span className={`${BADGE_BASE} ${TONE_CLASSES[tone] || TONE_CLASSES.neutral}`}>
    {children}
  </span>
);

const QuizStatusBadge = ({ quiz, isCompleted, closeTime }) => {
  const [nowMs] = useState(() => Date.now());
  const { t } = useLanguage();
  const cg = t.courses?.grading || {};

  let status = quiz?.studentSubmission?.status || quiz?.recordStatus;

  const rawStatus = status || "todo";
  const recordStatus = typeof rawStatus === "string" ? rawStatus.trim().toLowerCase() : rawStatus;

  const isDone = recordStatus === "completed" || recordStatus === "submitted" || recordStatus === "graded" || isCompleted;
  const isInProgress = recordStatus === "inprogress";

  if (recordStatus === "passed") {
    return <Badge tone="success">{cg.quizStatusPassed || "Đạt"}</Badge>;
  }

  if (recordStatus === "failed") {
    return <Badge tone="danger">{cg.quizStatusFailed || "Không đạt"}</Badge>;
  }

  if (isDone) {
    return <Badge tone="blue">{cg.quizStatusSubmitted || "Đã nộp"}</Badge>;
  }

  if (isInProgress) {
    return (
      <Badge tone="warning">
        <span className="mr-1 inline-block w-1.5 h-1.5 align-middle rounded-full bg-amber-500 animate-pulse" />
        {cg.quizStatusInProgress || "Đang làm"}
      </Badge>
    );
  }

  const openTimeMs = quiz?.openTime ? new Date(quiz.openTime).getTime() : 0;
  const quizStatusLower = String(quiz?.status || "").trim().toLowerCase();
  const closeTimeMs = closeTime ? new Date(closeTime).getTime() : 0;
  const isExpired = quizStatusLower === "closed" || (closeTimeMs > 0 && closeTimeMs < nowMs);

  if (isExpired) {
    return <Badge tone="danger">{cg.badgeExpired || "Hết hạn"}</Badge>;
  }

  const isUpcoming =
    quizStatusLower === "upcoming" ||
    (Number.isFinite(openTimeMs) && openTimeMs > 0 && openTimeMs > nowMs);

  if (isUpcoming) {
    return <Badge tone="sky">{cg.badgeUpcomingOpen || "Sắp mở"}</Badge>;
  }

  return <Badge tone="neutral">{cg.quizStatusToDo || "Chưa làm"}</Badge>;
};

export default QuizStatusBadge;

import React, { useState } from "react";
import {
  Volume2,
  Trash2,
  ChevronDown,
  ChevronUp,
  Book,
  Calendar,
  GraduationCap,
} from "lucide-react";
import IconButton from "@/shared/components/ui/buttons/IconButton";
import { useLanguage } from "@/shared/context/LanguageContext";
import LearnStateBadge from "./LearnStateBadge";
import dayjs from "dayjs";

const langMap = {
  English: "EN",
  Chinese: "ZH",
  Japanese: "JA",
  Vietnamese: "VI",
};

export const VocabularyGridCard = ({ word, onPlayAudio, onDelete }) => {
  const [expanded, setExpanded] = useState(false);
  const { t } = useLanguage();
  const v = t.vocabularyNotebook?.card;

  const mappedLang =
    langMap[word.sourceLanguage] ||
    word.sourceLanguage?.substring(0, 2).toUpperCase() ||
    "EN";
  const type = word.partOfSpeech || word.type;
  const ipa = word.phonetic || word.ipa;
  const example = word.exampleSentence || word.example;

  const hasExtraContent =
    example ||
    word.teacherNote ||
    (word.relatedWords && word.relatedWords.length > 0);

  return (
    <div className="bg-white dark:bg-[#1A1A1A] rounded-2xl border border-border dark:border-[#3F3F3F] p-4 hover:shadow-md transition-shadow flex flex-col h-fit self-start w-full">
      <div className="space-y-1">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white leading-tight break-words truncate">
              {word.word}
            </h3>
            <div className="bg-[#EFF6FF] dark:bg-blue-950/40 border border-[#BFDBFE] dark:border-blue-800 text-[#1D4ED8] dark:text-blue-300 text-xs uppercase px-2 py-0.5 font-semibold rounded shrink-0">
              {mappedLang}
            </div>
          </div>
          {onDelete && (
            <IconButton variant="ghost" size="xs" onClick={() => onDelete(word)}>
              <Trash2 className="w-5 h-5" />
            </IconButton>
          )}
        </div>

        <div className="flex items-center gap-1">
          {ipa && <span className="text-[#6B7280] dark:text-neutral-400 font-mono">{ipa}</span>}
          <IconButton
            variant="ghost"
            size="xs"
            onClick={() => onPlayAudio(word.word, mappedLang, word.audioUrl)}
          >
            <Volume2 className="w-4 h-4 text-[#990011] dark:text-red-400" />
          </IconButton>
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-1">
          <div className="bg-[#F3F4F6] dark:bg-[#272727] border border-[#D1D5DB] dark:border-[#3F3F3F] text-[#4B5563] dark:text-neutral-300 text-xs uppercase px-2 py-0.5 font-semibold rounded shrink-0">
            {type ? v?.[type] || type : v?.noun || "Danh từ"}
          </div>
          <LearnStateBadge state={word.learnState} />
          {word.teacherNote && (
            <div className="flex items-center gap-1 bg-[#FFF7ED] dark:bg-amber-950/40 border border-[#FED7AA] dark:border-amber-800 text-[#C2410C] dark:text-amber-300 text-xs px-2 py-0.5 font-semibold rounded shrink-0">
              <GraduationCap className="w-3 h-3 shrink-0" />
              <span>{v?.hasTeacherNote || "Có ghi chú GV"}</span>
            </div>
          )}
        </div>
      </div>

      <p className="font-medium text-[#4B5563] dark:text-neutral-200 mt-2 line-clamp-3 mb-3">
        {word.meaning}
      </p>

      <div className="">
        {hasExtraContent && (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                <Book className="w-4 h-4 text-primary dark:text-red-400 shrink-0" />
                <span className="text-xs text-[#9CA3AF] dark:text-neutral-400 font-medium">
                  {v?.scriptLabel || "Script:"}{" "}
                  {word.scriptName ||
                    (word.scriptId
                      ? `Script ${word.scriptId}`
                      : "Tương tác từ vựng")}
                </span>
              </div>
            </div>

            <button
              className="text-xs text-[#990011] dark:text-red-400 font-bold flex items-center transition-colors hover:underline"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? v?.collapse || "Thu gọn" : v?.expand || "Chi tiết"}
            </button>
          </div>
        )}

        <div
          className={`grid transition-all duration-300 ease-in-out ${expanded ? "grid-rows-[1fr] opacity-100 mt-3 pt-3 border-t border-gray-100 dark:border-[#3F3F3F]" : "grid-rows-[0fr] opacity-0 mt-0 pt-0 border-t-0"}`}
        >
          <div className="overflow-hidden">
            <div className="flex flex-col gap-3">
              {example && (
                <div className="text-sm bg-gray-50 dark:bg-[#242424] rounded-xl p-2 text-[#1F2937] dark:text-neutral-200 italic border-l-4 border-primary">
                  "{example}"
                </div>
              )}

              {word.teacherNote && (
                <div className="bg-[#fffcf1] dark:bg-amber-950/30 p-2 rounded-xl border-l-4 border-[#f59e0b] dark:border-amber-600">
                  <div className="flex items-center gap-1">
                    <GraduationCap className="w-4 h-4 text-[#92400E] dark:text-amber-400 shrink-0" />
                    <p className="text-xs font-semibold text-orange-700 dark:text-amber-400 mb-1">
                      {v?.teacherNote || "Ghi chú từ giáo viên"}
                    </p>
                  </div>
                  <p className="text-xs text-gray-700 dark:text-amber-200">{word.teacherNote}</p>
                </div>
              )}

              {word.relatedWords && word.relatedWords.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {word.relatedWords.map((related, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-1 bg-[#F3F4F6] dark:bg-[#272727] rounded-md text-xs text-[#4B5563] dark:text-neutral-300 font-medium"
                    >
                      {related}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useVocabularyNotebook } from "../hooks/useVocabularyNotebook"
import { VocabularyNotebookFilters } from "../components/vocabulary-notebook/VocabularyNotebookFilters"
import { VocabularyListCard } from "../components/vocabulary-notebook/VocabularyListCard"
import { VocabularyGridCard } from "../components/vocabulary-notebook/VocabularyGridCard"
import { VocabularyEmptyState } from "../components/vocabulary-notebook/VocabularyEmptyState"
import { DeleteWordConfirmModal } from "../components/vocabulary-notebook/DeleteWordConfirmModal"
// Nút ôn tập mở màn chọn chế độ; chế độ "Thẻ ghi nhớ" mở modal lật thẻ (VocabularyReviewModal).
import VocabularyReview from "../components/vocabulary-review/VocabularyReview"
import Pagination from "@/shared/components/ui/navigation/Pagination"

const VocabularyNotebookPage = () => {
  const [viewMode, setViewMode] = useState("list") // 'list' | 'grid'
  const [wordToDelete, setWordToDelete] = useState(null)
  const [reviewing, setReviewing] = useState(false)

  const navigate = useNavigate()

  const {
    words,
    allWords,
    filteredWords,
    allWordsCount,
    community,
    otherCommunitiesCount,
    searchQuery,
    setSearchQuery,
    scriptFilter,
    setScriptFilter,
    sortBy,
    setSortBy,
    currentPage,
    setCurrentPage,
    totalPages,
    availableScripts,
    deleteWord,
    playAudio,
    resetFilters,
    isFetching,
  } = useVocabularyNotebook()

  const handleDeleteConfirm = (id) => {
    deleteWord(id)
    setWordToDelete(null)
  }

  // Ôn theo bộ lọc đang chọn, không có kết quả thì ôn cả sổ.
  // Đổi tên field của sổ sang dạng màn ôn tập dùng (pos, ipa, example).
  const reviewWords = useMemo(
    () =>
      (filteredWords.length > 0 ? filteredWords : allWords).map((w) => ({
        ...w,
        pos: w.pos || w.partOfSpeech || w.type,
        ipa: w.ipa || w.phonetic,
        example: w.example || w.exampleSentence,
        exampleMeaning: w.exampleMeaning,
      })),
    [filteredWords, allWords],
  )

  if (reviewing)
    return (
      <VocabularyReview
        words={reviewWords}
        onExit={() => setReviewing(false)}
        onPlayAudio={playAudio}
      />
    )

  return (
    <div className="w-full pt-4">
      <div className="px-4 pb-4">
        {isFetching && allWordsCount === 0 ? (
          <div className="py-12 flex justify-center items-center text-slate-400 italic">
            Đang tải danh sách từ vựng...
          </div>
        ) : allWordsCount > 0 ? (
          <>
            <VocabularyNotebookFilters
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              scriptFilter={scriptFilter}
              setScriptFilter={setScriptFilter}
              sortBy={sortBy}
              setSortBy={setSortBy}
              availableScripts={availableScripts}
              viewMode={viewMode}
              setViewMode={setViewMode}
              totalWords={allWordsCount}
              onReview={() => setReviewing(true)}
            />

            {words.length > 0 ? (
              <>
                {viewMode === "list" ? (
                  <div className="flex flex-col gap-4 mb-8">
                    {words.map((word) => (
                      <VocabularyListCard
                        key={word.id}
                        word={word}
                        onPlayAudio={playAudio}
                        onDelete={setWordToDelete}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-start mb-8">
                    {words.map((word) => (
                      <VocabularyGridCard
                        key={word.id}
                        word={word}
                        onPlayAudio={playAudio}
                        onDelete={setWordToDelete}
                      />
                    ))}
                  </div>
                )}

                {totalPages > 1 && (
                  <div className="flex justify-center mt-6 mb-8">
                    <Pagination
                      page={currentPage}
                      totalPages={totalPages}
                      onChangePage={setCurrentPage}
                    />
                  </div>
                )}
              </>
            ) : (
              <VocabularyEmptyState isSearch={true} onReset={resetFilters} />
            )}
          </>
        ) : (
          <VocabularyEmptyState
            isSearch={false}
            community={community}
            hasWordsElsewhere={otherCommunitiesCount > 0}
            onAction={() => navigate(`/${community}/community`)}
          />
        )}

        {wordToDelete && (
          <DeleteWordConfirmModal
            open={!!wordToDelete}
            word={wordToDelete}
            onClose={() => setWordToDelete(null)}
            onConfirm={handleDeleteConfirm}
          />
        )}
      </div>
    </div>
  )
}

export default VocabularyNotebookPage

import { useState, useMemo, useCallback } from 'react';
import { getCommunityLang } from '@/shared/utils/navigation';
import { getSafeMediaUrl } from '@/shared/utils/imageUtils';
import { useGalaxyWords } from '@/features/vocabulary-galaxy/hooks/useGalaxyWords';
import { learnedNotebookWords } from '../utils/notebookWords';

/**
 * Sổ từ vựng = các từ đã học trên Ngân hà của cộng đồng hiện tại.
 * Dùng chung nguồn với Ngân hà (useGalaxyWords: catalog + trạng thái học), không dùng API
 * /interactive-vocabulary cũ. Học xong 1 từ (learning path) hoặc ôn xong (system-review/review)
 * đều invalidate tag VocabularyState nên từ mới học tự xuất hiện, nhãn trạng thái tự cập nhật.
 */
export const useVocabularyNotebook = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [scriptFilter, setScriptFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Đổi cộng đồng ở header sẽ tải lại trang, nên chỉ cần đọc một lần.
  const [community] = useState(() => getCommunityLang());
  const galaxy = useGalaxyWords({ community });
  const isFetching = galaxy.status === 'loading';

  const words = useMemo(
    () => learnedNotebookWords(galaxy.words, galaxy.clusters, community),
    [galaxy.words, galaxy.clusters, community],
  );

  // Derived state for available scripts based on current words
  const availableScripts = useMemo(() => {
    const scriptMap = new Map();
    words.forEach(word => {
      if (!scriptMap.has(word.scriptId)) {
        scriptMap.set(word.scriptId, {
          id: word.scriptId,
          name: word.scriptName || `Script ${word.scriptId}`,
          count: 0
        });
      }
      scriptMap.get(word.scriptId).count += 1;
    });
    return Array.from(scriptMap.values());
  }, [words]);

  // Filter and sort words
  const filteredAndSortedWords = useMemo(() => {
    let result = [...words];

    // Search filter
    if (searchQuery) {
      const lowerQuery = searchQuery.toLowerCase();
      result = result.filter(
        word =>
          (word.word || '').toLowerCase().includes(lowerQuery) ||
          (word.meaning || '').toLowerCase().includes(lowerQuery)
      );
    }

    // Script filter
    if (scriptFilter !== 'all') {
      result = result.filter(word => word.scriptId === scriptFilter);
    }

    // Sort
    result.sort((a, b) => {
      switch (sortBy) {
        case 'newest':
          return new Date(b.createdAt) - new Date(a.createdAt);
        case 'oldest':
          return new Date(a.createdAt) - new Date(b.createdAt);
        case 'a-z':
          return (a.word || '').localeCompare(b.word || '');
        case 'z-a':
          return (b.word || '').localeCompare(a.word || '');
        case 'length':
          return (a.word || '').length - (b.word || '').length;
        default:
          return 0;
      }
    });

    return result;
  }, [words, searchQuery, scriptFilter, sortBy]);

  // Pagination
  const totalPages = Math.ceil(filteredAndSortedWords.length / itemsPerPage);
  const paginatedWords = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredAndSortedWords.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredAndSortedWords, currentPage, itemsPerPage]);

  const playAudio = useCallback((text, language, audioUrl) => {
    const safeUrl = getSafeMediaUrl(audioUrl);
    if (safeUrl) {
      const audio = new Audio(safeUrl);
      audio.play().catch(console.error);
      return;
    }

    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);

      // Map language code to BCP 47 locale
      const langMap = {
        'en': 'en-US',
        'zh': 'zh-CN',
        'ja': 'ja-JP',
        'English': 'en-US',
        'Chinese': 'zh-CN',
        'Japanese': 'ja-JP',
        'EN': 'en-US',
        'ZH': 'zh-CN',
        'JA': 'ja-JP'
      };

      utterance.lang = langMap[language] || 'en-US';
      window.speechSynthesis.speak(utterance);
    } else {
      console.warn("Speech Synthesis not supported in this browser.");
    }
  }, []);

  const resetFilters = useCallback(() => {
    setSearchQuery('');
    setScriptFilter('all');
    setSortBy('newest');
    setCurrentPage(1);
  }, []);

  // ISS-52: any filter/sort change returns to page 1 so the notebook never
  // gets stuck on an empty page 2 after narrowing the result set.
  const handleSetSearchQuery = useCallback((value) => {
    setSearchQuery(value);
    setCurrentPage(1);
  }, []);

  const handleSetScriptFilter = useCallback((value) => {
    setScriptFilter(value);
    setCurrentPage(1);
  }, []);

  const handleSetSortBy = useCallback((value) => {
    setSortBy(value);
    setCurrentPage(1);
  }, []);

  return {
    words: paginatedWords,
    allWords: words,
    filteredWords: filteredAndSortedWords,
    totalWords: filteredAndSortedWords.length,
    allWordsCount: words.length,
    community,
    searchQuery,
    setSearchQuery: handleSetSearchQuery,
    scriptFilter,
    setScriptFilter: handleSetScriptFilter,
    sortBy,
    setSortBy: handleSetSortBy,
    currentPage,
    setCurrentPage,
    totalPages,
    availableScripts,
    playAudio,
    resetFilters,
    isFetching
  };
};

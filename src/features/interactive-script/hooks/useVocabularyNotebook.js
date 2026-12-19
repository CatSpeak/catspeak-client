import { useState, useMemo, useCallback } from 'react';
import { useGetVocabulariesQuery, useDeleteVocabularyMutation } from '@/store/api/interactiveScriptApi';
import { getClassLanguageCode, getCommunityLang } from '@/shared/utils/navigation';

/**
 * A word belongs to the community of its source language. `sourceLanguage` is
 * stored either as a name ("Chinese") or a code ("zh"); words without a
 * recognisable language are shown in every community so none get lost.
 */
export const belongsToCommunity = (word, community) => {
  const code = getClassLanguageCode(word?.sourceLanguage);
  return !code || code === community;
};

export const useVocabularyNotebook = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [scriptFilter, setScriptFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // The API returns every saved word (all pages); the notebook only shows the
  // words of the community the learner is in. Switching community reloads the
  // page, so reading it once per mount is enough.
  const { data: apiResponse, isFetching } = useGetVocabulariesQuery();
  const [community] = useState(() => getCommunityLang());
  const savedWords = useMemo(
    () =>
      apiResponse?.items ||
      apiResponse?.data ||
      (Array.isArray(apiResponse) ? apiResponse : []),
    [apiResponse],
  );
  const words = useMemo(
    () => savedWords.filter((word) => belongsToCommunity(word, community)),
    [savedWords, community],
  );

  const [deleteVocabularyMutation] = useDeleteVocabularyMutation();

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

  // Actions
  const deleteWord = useCallback(async (id) => {
    try {
      await deleteVocabularyMutation(id).unwrap();
    } catch (e) {
      console.error(e);
    }
  }, [deleteVocabularyMutation]);

  const playAudio = useCallback((text, language, audioUrl) => {
    if (audioUrl) {
      const audio = new Audio(audioUrl);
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
        'Japanese': 'ja-JP'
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
    otherCommunitiesCount: savedWords.length - words.length,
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
    deleteWord,
    playAudio,
    resetFilters,
    isFetching
  };
};

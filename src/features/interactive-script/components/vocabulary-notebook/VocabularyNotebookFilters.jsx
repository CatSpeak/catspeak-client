import React from 'react';
import SearchInput from '@/shared/components/ui/inputs/SearchInput';
import Dropdown from '@/shared/components/ui/Dropdown';
import IconButton from '@/shared/components/ui/buttons/IconButton';
import { Gamepad, LayoutGrid, List } from 'lucide-react';
import { PillButton } from '@/shared/components/ui/buttons';
import { useLanguage } from '@/shared/context/LanguageContext';

export const VocabularyNotebookFilters = ({
  searchQuery,
  setSearchQuery,
  scriptFilter,
  setScriptFilter,
  sortBy,
  setSortBy,
  availableScripts,
  viewMode,
  setViewMode,
  totalWords,
  onReview
}) => {
  const { t } = useLanguage();
  const v = t.vocabularyNotebook?.filters;
  const scriptOptions = [
    { label: `${v?.all || 'Tất cả'} ${v?.script?.toLowerCase() || 'kịch bản'}`, value: 'all' },
    ...availableScripts.map(script => ({
      label: `${script.name} (${script.count} ${t.vocabularyNotebook?.wordCount?.split(' ')?.[1] || 'từ'})`,
      value: script.id
    }))
  ];

  const sortOptions = [
    { label: v?.sortOptions?.newest || 'Mới lưu nhất', value: 'newest' },
    { label: v?.sortOptions?.oldest || 'Cũ nhất', value: 'oldest' },
    { label: v?.sortOptions?.az || 'A → Z', value: 'a-z' },
    { label: v?.sortOptions?.za || 'Z → A', value: 'z-a' },
    { label: v?.sortOptions?.length || 'Độ dài từ', value: 'length' }
  ];

  return (
    <div className="flex flex-col sm:flex-row gap-4 justify-between items-center mb-6">
      
      <div className="w-full sm:w-1/3">
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder={v?.searchPlaceholder || 'Tìm kiếm từ vựng, ý nghĩa...'}
        />
      </div>

      
      <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto pb-2 sm:pb-0">
        {onReview && (
          <PillButton
            variant="primary"
            startIcon={<Gamepad />}
            onClick={onReview}
            disabled={!totalWords}
          >
            {t.vocabularyNotebook?.reviewNow || 'Ôn tập ngay'}{' '}
            <span className="rounded-full shadow-faq-card px-3 py-1 bg-cath-red-400">
              {t.vocabularyNotebook?.wordCount?.replace('{{count}}', totalWords) ||
                `${totalWords} từ`}
            </span>
          </PillButton>
        )}
        
        <Dropdown
          options={scriptOptions}
          value={scriptFilter}
          onChange={(val) => setScriptFilter(val)}
          placeholder={v?.script || 'Kịch bản'}
          dropdownClassName="w-64"
        />

        <Dropdown
          options={sortOptions}
          value={sortBy}
          onChange={(val) => setSortBy(val)}
          placeholder={v?.sort || 'Sắp xếp'}
          dropdownClassName="w-48"
        />

        <div className="flex rounded-full items-center">
          <IconButton
            variant={viewMode === 'list' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setViewMode('list')}
          // startIcon={ }
          >
            {/* Danh sách */}
            <List className="w-4 h-4" />
          </IconButton>
          <IconButton
            variant={viewMode === 'grid' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setViewMode('grid')}
          // startIcon={ }
          >
            {/* Lưới */}
            <LayoutGrid className="w-4 h-4" />
          </IconButton>
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { BookX, BookOpen } from 'lucide-react';
import PillButton from '@/shared/components/ui/buttons/PillButton';
import { useLanguage } from '@/shared/context/LanguageContext';

export const VocabularyEmptyState = ({
  isSearch,
  onReset,
  onAction,
  community,
  hasWordsElsewhere = false,
  title: titleOverride,
  description: descriptionOverride,
  actionLabel,
}) => {
  const { t } = useLanguage();
  const v = t.vocabularyNotebook?.emptyState;
  // Words exist, just not in this community: say so instead of "empty notebook".
  const languageName = t.header?.languages?.[community] || community;
  const withLanguage = (text) => (text || '').replaceAll('{{language}}', languageName);
  const title =
    titleOverride ?? (hasWordsElsewhere ? withLanguage(v?.titleCommunity) : v?.titleEmpty);
  const description =
    descriptionOverride ?? (hasWordsElsewhere ? withLanguage(v?.descCommunity) : v?.descEmpty);

  if (isSearch) {
    return (
      <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-[#1A1A1A] rounded-2xl border border-border border-dashed">
        <div className="w-16 h-16 bg-gray-100 dark:bg-[#272727] rounded-full flex items-center justify-center text-gray-400 dark:text-neutral-400 mb-4">
          <BookX className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{v?.titleSearch}</h3>
        <p className="text-gray-500 dark:text-neutral-400 mb-6 text-center max-w-md">
          {v?.descSearch}
        </p>
        <PillButton variant="secondary" onClick={onReset}>
          {v?.clearBtn}
        </PillButton>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-[#1A1A1A] rounded-2xl border border-border border-dashed">
      <div className="w-16 h-16 bg-primary/10 dark:bg-rose-950/40 rounded-full flex items-center justify-center text-primary dark:text-red-400 mb-4">
        <BookOpen className="w-8 h-8" />
      </div>
      <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{title}</h3>
      <p className="text-gray-500 dark:text-neutral-400 mb-6 text-center max-w-md">
        {description}
      </p>
      <PillButton variant="primary" onClick={onAction}>
        {actionLabel ?? v?.exploreBtn}
      </PillButton>
    </div>
  );
};

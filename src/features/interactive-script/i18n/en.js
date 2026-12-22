export default {
  vocabularyNotebook: {
    title: "Vocabulary Notebook",
    subtitle: "Store and review all your saved vocabulary from conversations and room scripts.",
    reviewNow: "Review Now",
    viewList: "List view",
    viewGrid: "Grid view",
    wordCount: "{{count}} words",
    
    filters: {
      searchPlaceholder: "Search vocabulary, meaning...",
      language: "Language",
      script: "Script",
      sort: "Sort by",
      all: "All",
      sortOptions: {
        newest: "Newest",
        oldest: "Oldest",
        az: "A → Z",
        za: "Z → A",
        length: "Word Length"
      }
    },
    
    card: {
      noun: "Noun",
      verb: "Verb",
      adj: "Adj",
      adv: "Adv",
      teacherNote: "Teacher's Note",
      relatedWords: "Related words:",
      scriptLabel: "Script:",
      expand: "Details",
      collapse: "Collapse"
    },
    
    emptyState: {
      titleEmpty: "Your vocabulary notebook is empty",
      descEmpty: "You haven't saved any words yet. Go back to the interactive scripts and select \"Save\" to add words to your notebook.",
      exploreBtn: "Explore Scripts",
      titleLearned: "No learned words yet",
      descLearned: "Learn words in the Vocabulary Galaxy: click a star and choose \"Learn word\". Learned words appear here so you can review them.",
      galaxyBtn: "Open Vocabulary Galaxy",
      
      titleSearch: "No results found",
      descSearch: "There are no words matching your search criteria and filters.",
      clearBtn: "Clear filters",
      titleCommunity: "You haven't saved any {{language}} words yet",
      descCommunity: "Words you saved in other communities are still in your notebook. Switch community in the top bar to see them, or save new words from {{language}} scripts.",
    },
    
    deleteModal: {
      title: "Remove from notebook",
      message: "The word \"{{word}}\" will be deleted from your learning list and review history.",
      cancel: "Cancel",
      confirm: "Remove"
    },
    reviewModal: {
      title: "Vocabulary review",
      subtitle: "Flip the cards to memorise your saved words.",
      progress: "Card {{current}}/{{total}}",
      flipHint: "Tap to reveal the meaning",
      playAudio: "Play pronunciation",
      flip: "Flip card",
      shuffle: "Shuffle",
      prev: "Previous",
      next: "Next",
      mastered: "Remembered",
      reviewAgain: "Review again",
      masteredCount: "Remembered",
      reviewAgainCount: "Review again",
      completedTitle: "Review session complete!",
      reviewAgainBtn: "Review missed words",
      restartBtn: "Start over",
      closeBtn: "Close",
      empty: "There are no saved words to review."
    }
  },
  widget: {
    shuffleTopic: "Shuffle Topic",
    translateFull: "Translate Full Paragraph",
    hint: "Click any word to see its meaning and save it to your personal learning list",
    translationPanel: {
      title: "Reference Translation",
      featuredQuote: "Featured Quote",
      hideBtn: "Hide Translation",
      reportInaccurate: "Report inaccuracy",
      reportTitle: "Suggest a better translation:",
      reportSuccess: "Thank you for your feedback!",
      reportPlaceholder: "Enter a more accurate translation...",
      cancel: "Cancel",
      submitReport: "Send Feedback",
      aiDisclaimer: "AI translation is for reference only",
      reasons: {
        wrongMeaning: "Incorrect meaning",
        unnatural: "Unnatural translation",
        missingWords: "Missing or extra words",
        other: "Other reason"
      }
    },
    langPairs: {
      "en-vi": "English → Vietnamese",
      "en-zh": "English → Chinese",
      "en-ja": "English → Japanese",
      "vi-en": "Vietnamese → English"
    },
    lookup: {
      meaning: "Meaning",
      instructorNote: "Detailed explanation (Cat Speak Instructor)",
      example: "Example",
      relatedWords: "Related words",
      saved: "Saved to notebook",
      save: "Add to notebook",
      collapseExamples: "Collapse examples",
      moreExamples: "View more examples",
      langPlaceholder: "English -> English",
      listenBtn: "Listen to pronunciation",
      closeBtn: "Close popup",
      fetchingTitle: "Looking up \"{{word}}\"...",
      fetchingDesc: "Retrieving definition and phonetics",
      contributeSuccess: "Feedback submitted!",
      contributeError: "An error occurred while submitting feedback.",
      saveSuccess: "Saved word to Vocabulary Notebook!",
      saveError: "Could not save word. Please try again."
    },
    notFound: {
      title: "No definition found for this word.",
      desc: "The system currently has no meaning data for this word in the current dictionary.",
      tryOther: "Try another language:",
      contribute: "Contribute meaning",
      openDict: "Look up in open dictionary",
      contributeNew: "Contribute new meaning",
      type: "Contribution type:",
      defaultType: "Standard Definition",
      meaningYouKnow: "Meaning you know:",
      meaningPlaceholder: "Enter definition or explanation for this word...",
      cancel: "Cancel",
      submitting: "Submitting...",
      submit: "Submit contribution",
      errorEmpty: "Please enter a definition for the word.",
      success: "Thank you for contributing!",
      types: {
        definition: "Standard Definition",
        context: "Specific Term / Context",
        example: "Example sentence"
      }
    }
  }
};

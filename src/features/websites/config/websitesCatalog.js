// Pure data catalog for the resources hub (no React / lucide-react imports).
// Consumed both by the SPA (via websitesData.js) and by the Vercel Edge OG engine.

export const RESOURCE_CATEGORY_META = {
  all: { labelEn: "All Resources", labelZh: "全部资源" },
  test: {
    labelEn: "Practice Tests",
    labelZh: "模拟考试",
    iconKey: "BookOpenCheckIcon",
  },
  platform: {
    labelEn: "Learning Platforms",
    labelZh: "综合平台",
    iconKey: "LibraryBig",
  },
  listening: { labelEn: "Listening", labelZh: "听力训练", iconKey: "Headphones" },
  grammar: { labelEn: "Grammar", labelZh: "语法学习", iconKey: "Puzzle" },
  vocabulary: { labelEn: "Vocabulary", labelZh: "词汇积累", iconKey: "NotebookPen" },
  pronunciation: {
    labelEn: "Pronunciation",
    labelZh: "发音与拼音",
    iconKey: "MicVocal",
  },
  news: {
    labelEn: "News & Articles",
    labelZh: "分级阅读与新闻",
    iconKey: "Newspaper",
  },
  exam: {
    labelEn: "IELTS / HSK / JLPT Prep",
    labelZh: "备考专区",
    iconKey: "BookOpenCheck",
  },
  reading: {
    labelEn: "Graded Readers",
    labelZh: "阅读拓展",
    iconKey: "BookOpenText",
  },
  dictionary: {
    labelEn: "Dictionaries",
    labelZh: "实用词典",
    iconKey: "LibraryBig",
  },
  writing: { labelEn: "Hanzi Writing", labelZh: "汉字书写", iconKey: "NotebookPen" },
  games: { labelEn: "Games", labelZh: "游戏", iconKey: "Gamepad2" },
  kids: { labelEn: "For Kids", labelZh: "少儿学习", iconKey: "Baby" },
}

/**
 * Get total number of resources for a given language and optional category.
 * If category is not provided (or undefined / "all"), counts every resource for that language.
 *
 * @param {"ja" | "zh" | "en"} [lang] - Language code
 * @param {string} [category] - Optional category key (e.g. "test", "platform", "listening", etc.)
 * @returns {number} Total count of matching resources
 */
export const getWebsiteCount = (lang, category) => {
  let count = 0
  WEBSITE_GROUPS.forEach((group) => {
    if (lang && group.lang !== lang) return
    const groupCategory = group.category || group.key
    if (category && category !== "all" && groupCategory !== category) return
    count += group.subItems?.length || 0
  })
  return count
}

export const WEBSITE_GROUPS = [
  {
    key: "test",
    category: "test",
    iconKey: "BookOpenCheckIcon",
    lang: "en",
    subItems: [
      {
        key: "ef-set",
        label: "EF SET",
        path: "/resources/ef-set",
        img: "/website-icons/ef-set.ico",
        color: "#db008f",
        description:
          "Free standardized English test with instant score report aligned to CEFR levels.",
      },
    ],
  },
  {
    key: "platform",
    category: "platform",
    iconKey: "LibraryBig",
    lang: "en",
    subItems: [
      {
        key: "fluentez",
        label: "Fluentez",
        path: "/resources/fluentez",
        color: "#00b6e3",
        description:
          "Comprehensive video-based platform to learn English online for free.",
      },
      {
        key: "questsme",
        label: "Questsme",
        path: "/resources/questsme",
        img: "/website-icons/questsme.png",
        color: "#f7ca14",
        description:
          "A journey to enhance knowledge about your favorite brands.",
      },
      {
        key: "eflnet",
        label: "Eflnet",
        path: "/resources/eflnet",
        color: "#c7420e",
        description: "Free, focused practice for every part of your English.",
      },
      {
        key: "agenda-web",
        label: "Agenda Web",
        path: "/resources/agenda-web",
        description:
          "English exercises online to practise grammar, vocabulary, verbs, listening, reading and phonetics. Interactive ESL activities and practice tests for all levels.",
      },
      {
        key: "free-daily-english",
        label: "Free Daily English",
        path: "/resources/free-daily-english",
        color: "#ba652d",
        description:
          "Get FREE daily English lessons for all CEFR levels (A1-B2). Master vocabulary, grammar, phrasal verbs & idioms with audio examples. Join thousands of learners improving daily. Start learning English for free now!",
      },
      {
        key: "esl-tests",
        label: "ESL Tests",
        path: "/resources/esl-tests",
        color: "#3aafba",
        description:
          "Free English practice tests for every CEFR level — A1 to C2. Grammar, reading, listening and vocabulary. Find your exact level and start improving today. No sign-up.",
      },
      {
        key: "english-maven",
        label: "EnglishMaven",
        path: "/resources/english-maven",
        color: "#048cc7",
        description:
          "Take free online English lessons and exercises here. English Maven offers hundreds of English grammar and vocabulary lessons to help you study English online.",
      },
      {
        key: "talkdrill",
        label: "TalkDrill",
        path: "/resources/talkdrill",
        color: "#4d40e3",
        img: "/website-icons/talkdrill.ico",
        description: "Master English conversations Anytime, Anywhere.",
      },
      {
        key: "englishpage",
        label: "Englishpage",
        path: "/resources/englishpage",
        color: "#326699",
        description: "Quality Resources for English Learners.",
      },
      {
        key: "learnenglishfeelgood",
        label: "Learn English Feel Good",
        path: "/resources/learnenglishfeelgood",
        color: "#006699",
        img: "/website-icons/learnenglishfeelgood.png",
        description: "Free ESL Grammar, Vocabulary & Listening Exercises.",
      },
    ],
  },
  {
    key: "listening",
    category: "listening",
    iconKey: "Headphones",
    lang: "en",
    subItems: [
      {
        key: "elllo",
        label: "ELLLO",
        path: "/resources/elllo",
        img: "/website-icons/elllo.ico",
        color: "#003366",
        description:
          "Over 3,000 free listening activities with transcripts and quizzes for all levels.",
      },
      {
        key: "randalls-esl-cyber-listening-lab",
        label: "Randall's ESL Cyber Listening Lab",
        path: "/resources/randalls-esl-cyber-listening-lab",
        img: "/website-icons/esl-lab.webp",
        color: "#124c75",
        description:
          "Everyday conversation audio quizzes for beginner, intermediate, and advanced learners.",
      },
      {
        key: "esl-yes",
        label: "ESL Yes",
        path: "/resources/esl-yes",
        color: "#00bf00",
        description:
          "1,600+ short audio stories with scripts and vocabulary practice.",
      },
      {
        key: "esl-podcast",
        label: "ESL Podcast (ESLPod)",
        path: "/resources/esl-podcast",
        img: "/website-icons/esl-podcast.jpg",
        color: "#8bc73e",
        description:
          "Slow, clear English podcasts explaining cultural context and idioms.",
      },
      {
        key: "listeninenglish",
        label: "Listen in English",
        path: "/resources/listeninenglish",
        img: "/website-icons/listeninenglish.png",
        description:
          "Free ESL listening practice with BBC news, TV and movie clips, and podcasts. Improve comprehension, vocabulary, and pronunciation.",
      },
      {
        key: "dailydictation",
        label: "DailyDictation",
        path: "/resources/dailydictation",
        color: "#1d73bf",
        description:
          "Online dictation exercises for learners to improve English listening skills quickly. All levels from basic, intermediate to advanced. 100% Free.",
      },
      {
        key: "levelupesl",
        label: "LevelUpESL",
        path: "/resources/levelupesl",
        color: "#4f47e6",
        description: "Master English by Playing.",
      },
    ],
  },
  {
    key: "grammar",
    category: "grammar",
    iconKey: "Puzzle",
    lang: "en",
    subItems: [
      {
        key: "perfect-english-grammar",
        label: "Perfect English Grammar",
        path: "/resources/perfect-english-grammar",
        img: "/website-icons/perfect-english-grammar.webp",
        color: "#00918a",
        description:
          "Clear explanations and interactive exercises for English verb tenses & grammar rules.",
      },
      {
        key: "english-grammar-online",
        label: "English Grammar Online",
        path: "/resources/english-grammar-online",
        img: "/website-icons/english-grammar-online.png",
        description:
          "Free online grammar, vocabulary, reading, and listening exercises.",
      },
      {
        key: "learngrammar",
        label: "LearnGrammar.net",
        path: "/resources/learngrammar",
        img: "/website-icons/learngrammar.png",
        color: "#657e80",
        description: "Structured grammar reference guide and practice quizzes.",
      },
    ],
  },
  {
    key: "vocabulary",
    category: "vocabulary",
    iconKey: "NotebookPen",
    lang: "en",
    subItems: [
      {
        key: "quizlet",
        label: "Quizlet",
        path: "/resources/quizlet",
        img: "/website-icons/quizlet.png",
        color: "#4255ff",
        description:
          "Create and study digital flashcards, practice tests, and interactive memory games.",
      },
      {
        key: "gamestolearnenglish",
        label: "Games to Learn English",
        path: "/resources/gamestolearnenglish",
        img: "/website-icons/gamestolearnenglish.png",
        color: "#000066",
        description:
          "Free online ESL games to help students learn English in a fun and interactive way.",
      },
    ],
  },
  {
    key: "pronunciation",
    category: "pronunciation",
    iconKey: "MicVocal",
    lang: "en",
    subItems: [
      {
        key: "eztalking-ai",
        label: "EZTalking AI",
        path: "/resources/eztalking-ai",
        img: "/website-icons/eztalking-ai.png",
        color: "#edba1f",
        description:
          "AI-powered pronunciation scoring and speaking practice assistant.",
      },
      {
        key: "howtopronounce",
        label: "HowToPronounce.com",
        path: "/resources/howtopronounce",
        img: "/website-icons/howtopronounce.png",
        color: "#a4cc37",
        description:
          "Audio pronunciation dictionary featuring global accents and audio recordings.",
      },
      {
        key: "shadola",
        label: "Shadola",
        path: "/resources/shadola",
        color: "#6d5ef7",
        description: "Master spoken English with the Shadowing technique.",
      },
    ],
  },
  {
    key: "graded-news",
    category: "news",
    iconKey: "Newspaper",
    lang: "en",
    subItems: [
      {
        key: "english-news-in-levels",
        label: "English News in Levels",
        path: "/resources/english-news-in-levels",
        description:
          "World news articles written in 3 different English difficulty levels with audio.",
      },
      {
        key: "breaking-news-english",
        label: "Breaking News English",
        path: "/resources/breaking-news-english",
        description:
          "Free interactive lessons on current events with 7 levels of difficulty.",
      },
      {
        key: "read-in-levels",
        label: "Read in Levels",
        path: "/resources/read-in-levels",
        img: "/website-icons/read-in-levels.ico",
        color: "#ffb833",
        description: "One story a day, hand-adapted from A1 to C1.",
      },
      {
        key: "newslish",
        label: "Newslish",
        path: "/resources/newslish",
        img: "/website-icons/newslish.ico",
        color: "#f7f5f0",
        description: "Learn English with real news. 10 minutes a day.",
      },
    ],
  },
  {
    key: "exam",
    category: "exam",
    iconKey: "BookOpenCheck",
    lang: "en",
    subItems: [
      {
        key: "mini-ielts",
        label: "Mini IELTS",
        path: "/resources/mini-ielts",
        img: "/website-icons/mini-ielts.ico",
        description:
          "Short 10-minute IELTS Reading and Listening practice tests with answers.",
      },
      {
        key: "ielts-free-tests",
        label: "IELTS Free Tests",
        path: "/resources/ielts-free-tests",
        description:
          "Full mock exams and practice exercises for Academic and General IELTS.",
      },
      {
        key: "alfa-ielts",
        label: "Alfa IELTS",
        path: "/resources/alfa-ielts",
        description:
          "AI-evaluated IELTS practice platform for speaking and writing modules.",
      },
    ],
  },
  {
    key: "kids",
    category: "kids",
    iconKey: "Baby",
    lang: "en",
    subItems: [
      {
        key: "nat-geo-kids",
        label: "Nat Geo Kids",
        path: "/resources/nat-geo-kids",
        color: "#009900",
        description:
          "Fun science, animal articles, and educational games for younger learners.",
      },
    ],
  },
  {
    key: "reading",
    category: "reading",
    iconKey: "BookOpenText",
    lang: "en",
    subItems: [
      {
        key: "esol-courses",
        label: "ESOL Courses",
        path: "/resources/esol-courses",
        description:
          "Free online English lessons, reading comprehension, and song quizzes.",
      },
      {
        key: "free-graded-readers",
        label: "Free Graded Readers",
        path: "/resources/free-graded-readers",
        description:
          "E-books adapted for English learners at various proficiency levels.",
      },
      {
        key: "english-e-reader",
        label: "English e-Reader",
        path: "/resources/english-e-reader",
        img: "/website-icons/english-e-reader.png",
        description:
          "Extensive online library of graded readers in EPUB, MOBI, and FB2 formats.",
      },
      {
        key: "extensive-reading-foundation",
        label: "Extensive Reading Foundation",
        path: "/resources/extensive-reading-foundation",
        img: "/website-icons/extensive-reading-foundation.jpg",
        description:
          "Resources and reading lists to promote pleasure reading in foreign languages.",
      },
    ],
  },
  {
    key: "dictionary",
    category: "dictionary",
    iconKey: "LibraryBig",
    lang: "en",
    subItems: [
      {
        key: "merriam-webster-learners-dictionary",
        label: "Merriam-Webster Learner's Dictionary",
        path: "/resources/merriam-webster-learners-dictionary",
        color: "#398596",
        description:
          "Clear definitions, example sentences, and audio pronunciations for English learners.",
      },
    ],
  },
  {
    key: "multilingual",
    category: "platform",
    iconKey: "Languages",
    lang: "en",
    subItems: [
      {
        key: "language-transfer",
        label: "Language Transfer",
        path: "/resources/language-transfer",
        img: "/website-icons/language-transfer.png",
        description:
          "Free audio courses using Thinking Method to master language structures quickly.",
      },
    ],
  },

  // --- Tiếng Trung (zh) ---
  {
    key: "gdpt-materials",
    category: "platform",
    iconKey: "Library",
    lang: "zh",
    subItems: [
      {
        key: "hanh-trang-so",
        label: "Hành Trang Số (NXBGD)",
        path: "/resources/hanh-trang-so",
        img: "/website-icons/nxbgd.png",
        description:
          "Kho sách giáo khoa & học liệu số chuẩn NXB Giáo dục Việt Nam.",
      },
      {
        key: "hoc10",
        label: "Hoc10",
        path: "/resources/hoc10",
        img: "/website-icons/hoc10.ico",
        color: "#304a59",
        description:
          "Nền tảng sách giáo khoa điện tử Cánh Diều và bài tập tương tác.",
      },
    ],
  },
  {
    key: "hsk-prep",
    category: "exam",
    iconKey: "BookOpenCheck",
    lang: "zh",
    subItems: [
      {
        key: "mandarin-bean-hsk-test",
        label: "HSK Test - MandarinBean",
        path: "/resources/mandarin-bean-hsk-test",
        img: "/website-icons/mandarin-bean-hsk-test.png",
        description: "Free online HSK level mock tests and vocabulary lists.",
      },
      {
        key: "hsk-mock-test",
        label: "HSKMockTest.com",
        path: "/resources/hsk-mock-test",
        description:
          "Simulated HSK exam environment to practice timing and scoring.",
      },
    ],
  },
  {
    key: "zh-platform",
    category: "platform",
    iconKey: "LibraryBig",
    lang: "zh",
    subItems: [
      {
        key: "little-fox",
        label: "Little Fox",
        path: "/resources/little-fox",
        img: "/website-icons/little-fox.png",
        color: "#2E3192",
        description:
          "Enjoy learning Chinese and gain real skills! Little Fox Chinese uses animation for fun Chinese language education.",
      },
      {
        key: "mandarin-bean",
        label: "MandarinBean",
        path: "/resources/mandarin-bean",
        img: "/website-icons/mandarin-bean.png",
        description:
          "Comprehensive Chinese learning portal covering grammar, reading, and listening.",
      },
    ],
  },
  {
    key: "zh-listening",
    category: "listening",
    iconKey: "Headphones",
    lang: "zh",
    subItems: [
      {
        key: "mandarin-bean-all-lessons",
        label: "All Lessons - MandarinBean",
        path: "/resources/mandarin-bean-all-lessons",
        img: "/website-icons/mandarin-bean-all-lessons.png",
        description:
          "Graded listening audio lessons with pinyin and English translations.",
      },
      {
        key: "chinese-extensive-listening",
        label: "Chinese Extensive Listening (汉语泛听)",
        path: "/resources/chinese-extensive-listening",
        description:
          "Authentic audio practice for upper-intermediate Chinese learners.",
      },
    ],
  },
  {
    key: "zh-grammar",
    category: "grammar",
    iconKey: "Puzzle",
    lang: "zh",
    subItems: [
      {
        key: "chinese-grammar-wiki",
        label: "Chinese Grammar Wiki",
        path: "/resources/chinese-grammar-wiki",
        img: "/website-icons/chinese-grammar-wiki.ico",
        description:
          "The premier free reference guide for Mandarin grammar rules and sentence structures.",
      },
      {
        key: "mandarin-bean-grammar-points",
        label: "Grammar Points - MandarinBean",
        path: "/resources/mandarin-bean-grammar-points",
        img: "/website-icons/mandarin-bean-grammar-points.png",
        description:
          "Grammar points categorized by HSK levels with practical examples.",
      },
      {
        key: "mandarin-bean-grammar-test",
        label: "Grammar Test - MandarinBean",
        path: "/resources/mandarin-bean-grammar-test",
        img: "/website-icons/mandarin-bean-grammar-test.png",
        description:
          "Test your Mandarin grammar accuracy across different difficulty levels.",
      },
      {
        key: "dig-mandarin-free-grammar-lessons",
        label: "DigMandarin Grammar Lessons",
        path: "/resources/dig-mandarin-free-grammar-lessons",
        img: "/website-icons/dig-mandarin-free-grammar-lessons.png",
        description:
          "Easy-to-understand explanations of complex Mandarin sentence patterns.",
      },
    ],
  },
  {
    key: "zh-pronunciation",
    category: "pronunciation",
    iconKey: "MicVocal",
    lang: "zh",
    subItems: [
      {
        key: "ut-austin-pinyin-pronunciation-practice",
        label: "UT Austin – Pinyin Practice",
        path: "/resources/ut-austin-pinyin-pronunciation-practice",
        description:
          "Interactive audio Pinyin chart and tone discrimination drills.",
      },
    ],
  },
  {
    key: "zh-stroke-order",
    category: "writing",
    iconKey: "NotebookPen",
    lang: "zh",
    subItems: [
      {
        key: "stroke-order",
        label: "StrokeOrder.com",
        path: "/resources/stroke-order",
        img: "/website-icons/stroke-order.png",
        description:
          "Animated Chinese character stroke order diagrams and stroke count.",
      },
      {
        key: "arch-chinese",
        label: "ArchChinese",
        path: "/resources/arch-chinese",
        img: "/website-icons/arch-chinese.ico",
        description:
          "Premier learning system for Chinese character handwriting and stroke animation.",
      },
      {
        key: "hanzi-guide",
        label: "Hanzi Guide",
        path: "/resources/hanzi-guide",
        img: "/website-icons/hanzi-guide.ico",
        description:
          "Etymology and component breakdown of Chinese Hanzi characters.",
      },
      {
        key: "hanzi-stroke",
        label: "HanziStroke.com",
        path: "/resources/hanzi-stroke",
        img: "/website-icons/hanzi-stroke.webp",
        description:
          "Step-by-step character writing guides and printable practice sheets.",
      },
    ],
  },
  {
    key: "zh-dictionary",
    category: "dictionary",
    iconKey: "BookOpenText",
    lang: "zh",
    subItems: [
      {
        key: "mdbg-chinese-dictionary",
        label: "MDBG Chinese Dictionary",
        path: "/resources/mdbg-chinese-dictionary",
        color: "#4b66a3",
        description:
          "Popular online English-Chinese dictionary with Pinyin, audio, and character lookups.",
      },
      {
        key: "hanzii",
        label: "Hanzii",
        path: "/resources/hanzii",
        color: "#47619e",
        img: "/website-icons/hanzii.png",
        description:
          "Online Chinese dictionary for words, meanings, examples, writing, grammar, and free HSK & TOCFL practice tests.",
      },
    ],
  },
  {
    key: "zh-graded-reading",
    category: "reading",
    iconKey: "Newspaper",
    lang: "zh",
    subItems: [
      {
        key: "mandarin-bean-graded-reading",
        label: "MandarinBean Graded Reading",
        path: "/resources/mandarin-bean-graded-reading",
        img: "/website-icons/mandarin-bean-graded-reading.png",
        description: "Short Chinese stories categorized from HSK 1 to HSK 6.",
      },
      {
        key: "pandaist",
        label: "Pandaist",
        path: "/resources/pandaist",
        img: "/website-icons/pandaist.png",
        color: "#e381a2",
        description: "Master Chinese through immersive reading.",
      },
      {
        key: "hskatlas",
        label: "HSK Atlas",
        path: "/resources/hskatlas",
        color: "#18403b",
        description: "Learn Chinese through the HSK 3.0 level system.",
      },
      {
        key: "hskheadlines",
        label: "HSK Headlines",
        path: "/resources/hskheadlines",
        img: "/website-icons/hskheadlines.png",
        color: "#0c9bab",
        description: "Learn Mandarin through live news.",
      },
      {
        key: "readchinese",
        label: "Read Chinese",
        path: "/resources/readchinese",
        img: "/website-icons/readchinese.webp",
        color: "#e68483",
        description:
          "Daily Mandarin reading challenges, audio, and quizzes that keep beginners and intermediate learners progressing through stories curated for every HSK level.",
      },
      {
        key: "realhsk",
        label: "Real HSK",
        path: "/resources/realhsk",
        color: "#1d4f4b",
        description: "Read Chinese at the level that is right for you.",
      },
      {
        key: "chinesehskreading",
        label: "Chinese HSK Reading",
        path: "/resources/chinesehskreading",
        description:
          "Welcome to ChineseHSKreading.com, your go-to free resource for Mandarin reading practices! Please select your current Mandarin level below.",
      },
    ],
  },
  {
    key: "zh-self-study-vn",
    category: "platform",
    iconKey: "LaptopMinimal",
    lang: "zh",
    subItems: [
      {
        key: "tieng-trung-tai-nha",
        label: "Tiếng Trung Tại Nhà",
        path: "/resources/tieng-trung-tai-nha",
        color: "#870430",
        description:
          "Website tự học tiếng Trung giao diện tiếng Việt dễ hiểu cho người mới bắt đầu.",
      },
      {
        key: "tiengtrungthuonghai",
        label: "Trung tâm tiếng Trung Thượng Hải",
        path: "/resources/tiengtrungthuonghai",
        color: "#4aba7f",
        img: "/website-icons/tiengtrungthuonghai.ico",
        description:
          "Trung tâm tiếng Trung uy tín và chất lượng tại Mỹ Đình, Hà Nội. Chúng tôi tự hào đã giúp hàng nghìn học viên giao tiếp tiếng Trung thành thạo và thi đỗ HSK điểm cao",
      },
      {
        key: "tiengtrungpanda",
        label: "Tiếng Trung Panda",
        path: "/resources/tiengtrungpanda",
        img: "/website-icons/tiengtrungpanda.webp",
        color: "#D1FAE5",
        description:
          "Học tiếng Trung theo HSK miễn phí, không cần cài app.",
      },
    ],
  },
  {
    key: "ja-exam",
    category: "exam",
    iconKey: "BookOpenCheck",
    lang: "ja",
    subItems: [
      {
        key: "on-jlpt",
        label: "Ôn JLPT",
        path: "/resources/on-jlpt",
        description: "Đủ kiến thức tổng hợp các trình độ từ N5 tới N1.",
        color: "#145efc",
        img: "/website-icons/on-jlpt.ico",
      },
    ],
  },
  {
    key: "ja-platform",
    category: "platform",
    iconKey: "LibraryBig",
    lang: "ja",
    subItems: [
      {
        key: "mlc-japanese",
        label: "MLC Japanese",
        path: "/resources/mlc-japanese",
        description: "Giáo trình học tiếng Nhật bằng tiếng Nhật N5 - N1.",
      },
      {
        key: "corodomo",
        label: "Corodomo",
        path: "/resources/corodomo",
        description: "Biến mọi Video yêu thích thành bài học",
        color: "#00c972",
        img: "/website-icons/corodomo.ico",
      },
    ],
  },
  // {
  //   key: "ja-reading",
  //   category: "reading",
  //   iconKey: "BookOpenText",
  //   lang: "ja",
  //   subItems: [
  //   ],
  // },
  {
    key: "ja-grammar",
    category: "grammar",
    iconKey: "Puzzle",
    lang: "ja",
    subItems: [
      {
        key: "tufs-grammar-module",
        label: "Ôn tiếng Nhật của Trường Đại Học Ngoại Ngữ Tokyo",
        path: "/resources/tufs-grammar-module",
        description: "Tham khảo ngữ pháp bằng tiếng Nhật.",
        color: "#c7819a",
      },
    ],
  },
  {
    key: "ja-listening",
    category: "listening",
    iconKey: "Headphones",
    lang: "ja",
    subItems: [
      {
        key: "nhk-world-japan",
        label: "NHK World Japan",
        path: "/resources/nhk-world-japan",
        description:
          "Web của NHK. Bạn sẽ được hướng dẫn về nội dung đoạn video, sau đó luyện tập các mẫu câu quan trọng. Học xong 1 video là vận dụng được luôn mẫu câu đó vào đời sống.",
        img: "/website-icons/nhk-world-japan.png",
      },
    ],
  },
  {
    key: "ja-pronunciation",
    category: "pronunciation",
    iconKey: "MicVocal",
    lang: "ja",
    subItems: [
      {
        key: "ojad-search",
        label: "Từ Điển Các Thể Trong Tiếng Nhật",
        path: "/resources/ojad-search",
        description:
          "Web giúp luyện và kiểm tra phát âm, trọng âm, trường âm các từ vựng tiếng Nhật. Rất hữu ích để luyện phát âm chuẩn.",
        color: "#ffd06b",
      },
      {
        key: "ojad-phrasing",
        label: "Đọc Ngữ Điệu",
        path: "/resources/ojad-phrasing",
        description: "Web tra accent (cách đọc từ & câu tiếng Nhật).",
        color: "#ffd06b",
      },
    ],
  },
  {
    key: "ja-vocabulary",
    category: "vocabulary",
    iconKey: "NotebookPen",
    lang: "ja",
    subItems: [
      {
        key: "kanjieasy",
        label: "KanjiEasy",
        path: "/resources/kanjieasy",
        description: "Mindmap Kanji N5 - N3.",
        color: "#152238",
      },
    ],
  },
  {
    key: "ja-dictionary",
    category: "dictionary",
    iconKey: "LibraryBig",
    lang: "ja",
    subItems: [
      {
        key: "takoboto",
        label: "TAKOBOTO",
        path: "/resources/takoboto",
        description: "Tra cứu từ điển tiếng Nhật.",
        img: "/website-icons/takoboto.png",
        color: "#fa0000",
      },
      {
        key: "kanjipedia",
        label: "Từ Điển Kanji",
        path: "/resources/kanjipedia",
        description: "Web tra cứu kanji của Kanken.",
      },
    ],
  },
  {
    key: "ja-games",
    category: "games",
    iconKey: "Gamepad2",
    lang: "ja",
    subItems: [
      {
        key: "xe-tang-hoc-kanji",
        label: "Xe tăng bắn Kanji",
        path: "/resources/xe-tang-hoc-kanji",
        description:
          "Học tiếng Nhật qua game nhỏ vài phút, có tài liệu từ vựng theo chủ đề, thi đấu cùng đồng nghiệp và leo bảng xếp hạng.",
        color: "#c73e3a",
      },
      {
        key: "hansha-dojo",
        label: "Luyện phản xạ nói tiếng Nhật",
        path: "/resources/hansha-dojo",
        description:
          "Đề là câu tiếng Việt. Bạn nói thành tiếng câu tiếng Nhật tương ứng — không gõ gì cả — rồi mở đáp án và tự chấm. 253 mẫu ngữ pháp thông dụng nhất, luyện bằng 256 câu, từ N5 lên N1 — 十級 tới 名人.",
        color: "#c73e3a",
      },
      {
        key: "wakamono",
        label: "Hiểu tiếng lóng giới trẻ 若者言葉",
        path: "/resources/wakamono",
        description:
          "それな, 草, 推し, ワンチャン — thứ tiếng Nhật phủ kín YouTube, X và LINE mà giáo trình không bao giờ nhắc. 50 từ, kèm cảnh báo từ nào tuyệt đối đừng dùng với sếp.",
        color: "#c73e3a",
      },
    ],
  },
  // {
  //   key: "ja-kids",
  //   category: "kids",
  //   iconKey: "Baby",
  //   lang: "ja",
  //   subItems: [

  //   ],
  // },
  {
    key: "vi-platform",
    category: "platform",
    iconKey: "LibraryBig",
    lang: "vi",
    subItems: [
      {
        key: "vietnamese-pod101",
        label: "VietnamesePod101",
        path: "/resources/vietnamese-pod101",
        description:
          "Bài học tiếng Việt theo cấp độ từ mới bắt đầu tới nâng cao, kèm audio và bảng chữ cái.",
        color: "#0ea5e9",
      },
      {
        key: "tieng-viet-123",
        label: "Tiếng Việt 123",
        path: "/resources/tieng-viet-123",
        description:
          "Giáo trình tiếng Việt cho người nước ngoài, bám sát khung năng lực VNS 1–6.",
        color: "#22c55e",
      },
    ],
  },
  {
    key: "vi-pronunciation",
    category: "pronunciation",
    iconKey: "MicVocal",
    lang: "vi",
    subItems: [
      {
        key: "forvo-vi",
        label: "Forvo Tiếng Việt",
        path: "/resources/forvo-vi",
        description:
          "Nghe người bản xứ phát âm từ vựng tiếng Việt theo từng vùng miền, luyện thanh điệu chuẩn.",
        color: "#f59e0b",
      },
    ],
  },
  {
    key: "vi-dictionary",
    category: "dictionary",
    iconKey: "LibraryBig",
    lang: "vi",
    subItems: [
      {
        key: "vdict",
        label: "Vdict",
        path: "/resources/vdict",
        description: "Từ điển Việt – Anh – Trung – Nhật, tra cứu nhanh có phát âm.",
        color: "#2563eb",
      },
      {
        key: "vtudien",
        label: "Từ điển Tiếng Việt",
        path: "/resources/vtudien",
        description: "Từ điển giải thích tiếng Việt chuẩn, phù hợp người học nâng cao vốn từ.",
        color: "#145efc",
      },
    ],
  },
  {
    key: "vi-grammar",
    category: "grammar",
    iconKey: "Puzzle",
    lang: "vi",
    subItems: [
      {
        key: "seahorse-viet",
        label: "Seahorse Viet",
        path: "/resources/seahorse-viet",
        description:
          "Giải thích ngữ pháp tiếng Việt bằng tiếng Anh, có ví dụ và bài tập cho người mới học.",
        color: "#c7819a",
      },
    ],
  },
  {
    key: "vi-listening",
    category: "listening",
    iconKey: "Headphones",
    lang: "vi",
    subItems: [
      {
        key: "vov5",
        label: "VOV5 - Đài Tiếng nói Việt Nam",
        path: "/resources/vov5",
        description:
          "Tin tức và phóng sự tiếng Việt có audio từ VOV5, luyện nghe với tốc độ tự nhiên theo chủ đề.",
        color: "#0f766e",
      },
    ],
  },
  {
    key: "vi-news",
    category: "news",
    iconKey: "Newspaper",
    lang: "vi",
    subItems: [
      {
        key: "vnexpress",
        label: "VnExpress",
        path: "/resources/vnexpress",
        description:
          "Báo điện tử tiếng Việt nhiều chuyên mục, phù hợp luyện đọc hiểu và mở rộng từ vựng.",
        color: "#ef4444",
      },
      {
        key: "tuoi-tre",
        label: "Tuổi Trẻ",
        path: "/resources/tuoi-tre",
        description: "Tin tức, đời sống và văn hóa Việt Nam cho người học đọc hiểu hằng ngày.",
        color: "#dc2626",
      },
    ],
  },
]

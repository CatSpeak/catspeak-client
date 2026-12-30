/**
 * "Câu của ngày" trên Home (prototype: DAYP trong 127-goi-y-hom-nay.js): câu và cách đọc theo ngôn ngữ đang học.
 * Nghĩa nằm trong i18n (`home.phrases.<lang>`) theo đúng thứ tự, vì phụ thuộc ngôn ngữ giao diện.
 */
export const DAILY_PHRASES = Object.freeze({
  zh: [
    ["今天天气真好。", "Jīntiān tiānqì zhēn hǎo."],
    ["你吃饭了吗？", "Nǐ chī fàn le ma?"],
    ["慢慢来，别着急。", "Mànmàn lái, bié zháojí."],
    ["我正在学习汉语。", "Wǒ zhèngzài xuéxí Hànyǔ."],
    ["麻烦你了。", "Máfan nǐ le."],
    ["加油！", "Jiāyóu!"],
    ["请再说一遍。", "Qǐng zài shuō yí biàn."],
    ["没问题。", "Méi wèntí."],
    ["我听不懂，你能说慢一点儿吗？", "Wǒ tīng bu dǒng, nǐ néng shuō màn yìdiǎnr ma?"],
    ["周末你打算做什么？", "Zhōumò nǐ dǎsuan zuò shénme?"],
    ["好久不见！", "Hǎojiǔ bú jiàn!"],
    ["这个用中文怎么说？", "Zhège yòng Zhōngwén zěnme shuō?"],
    ["祝你一切顺利。", "Zhù nǐ yíqiè shùnlì."],
    ["新年快乐，万事如意！", "Xīnnián kuàilè, wànshì rúyì!"],
  ],
  ja: [
    ["今日はいい天気ですね。", "Kyō wa ii tenki desu ne."],
    ["お疲れさまです。", "Otsukaresama desu."],
    ["よろしくお願いします。", "Yoroshiku onegai shimasu."],
    ["日本語を勉強しています。", "Nihongo o benkyō shite imasu."],
    ["もう一度お願いします。", "Mō ichido onegai shimasu."],
    ["ゆっくり話してください。", "Yukkuri hanashite kudasai."],
    ["大丈夫です。", "Daijōbu desu."],
    ["がんばってください！", "Ganbatte kudasai!"],
    ["これは日本語で何と言いますか。", "Kore wa Nihongo de nan to iimasu ka."],
    ["週末は何をしますか。", "Shūmatsu wa nani o shimasu ka."],
    ["お久しぶりです。", "Ohisashiburi desu."],
    ["失礼します。", "Shitsurei shimasu."],
    ["いただきます。", "Itadakimasu."],
    ["あけましておめでとうございます。", "Akemashite omedetō gozaimasu."],
  ],
  en: [
    ["It's a beautiful day today.", ""],
    ["Could you say that again, please?", ""],
    ["Take your time.", ""],
    ["I'm learning English.", ""],
    ["What are you up to this weekend?", ""],
    ["Long time no see!", ""],
    ["How do you say this in English?", ""],
    ["Good luck with everything.", ""],
    ["No worries.", ""],
    ["Could you speak a bit more slowly?", ""],
  ],
})

/** Số thứ tự của ngày (dayIdx): đổi mỗi ngày, giống nhau cả ngày. */
export const dayIndex = (dateKey, length) => {
  const [y, m, d] = dateKey.split("-").map(Number)
  return Math.floor(Date.UTC(y, m - 1, d) / 864e5) % length
}

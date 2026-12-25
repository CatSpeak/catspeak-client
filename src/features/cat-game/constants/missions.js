/**
 * Nhiệm vụ thực tế (prototype: MIS trong 017-nhiem-vu-anh.data.js, MIS_ZH và MIS_JA trong 126-nhiem-vu-trung-nhat.js;
 * nội dung prototype tự viết). Mỗi nhiệm vụ có 4 bước: học cụm từ (`phrases`, `readings` là phiên âm), nghe
 * (`listen`: đáp án đúng là `o[a]`), đóng vai (`turns`: câu trả lời đúng luôn là `replies[0]`, trang tự xáo), rồi chấm điểm.
 * Tên nhiệm vụ theo ngôn ngữ giao diện nằm trong i18n (`missions.names.<id>`); `title` là tên bằng ngôn ngữ học.
 */
export const MISSIONS = Object.freeze({
  en: [
    {
      id: "coffee",
      level: "A1",
      title: "Coffee shop",
      phrases: ["Can I have a latte, please?", "For here or to go?", "How much is it?"],
      listen: { say: "That will be four dollars, please.", q: "Bao nhiêu tiền?", o: ["$4", "$14", "$40"], a: 0 },
      turns: [
        { say: "Hi! What can I get for you?", replies: ["Can I have a latte, please?", "I am a latte.", "Goodbye!"] },
        { say: "Sure. For here or to go?", replies: ["To go, please.", "Yes, I go.", "Here is my bag."] },
        { say: "That is four dollars.", replies: ["Here you are.", "No, thank you.", "I am four."] },
      ],
    },
    {
      id: "shopping",
      level: "A1",
      title: "Shopping",
      phrases: ["How much is this shirt?", "Do you have a smaller size?", "I will take it."],
      listen: { say: "It is on sale for twenty dollars.", q: "Áo giá bao nhiêu?", o: ["$20", "$12", "$2"], a: 0 },
      turns: [
        { say: "Can I help you?", replies: ["Yes, I am looking for a T-shirt.", "I am fine.", "See you."] },
        { say: "What size do you need?", replies: ["Medium, please.", "Blue, please.", "Yesterday."] },
        { say: "It is twenty dollars.", replies: ["Great, I will take it.", "I am twenty.", "No, it is a shirt."] },
      ],
    },
    {
      id: "hotel",
      level: "A2",
      title: "Hotel",
      phrases: ["I have a reservation under Nguyen.", "What time is check-out?", "Could I have an extra towel?"],
      listen: {
        say: "Breakfast is served from seven to ten.",
        q: "Bữa sáng phục vụ khi nào?",
        o: ["7–10 giờ", "7–11 giờ", "10–12 giờ"],
        a: 0,
      },
      turns: [
        {
          say: "Good evening. How can I help you?",
          replies: ["I have a reservation under Nguyen.", "I want a reservation of eat.", "Good night."],
        },
        { say: "For how many nights?", replies: ["Three nights, please.", "Three people.", "At three."] },
        {
          say: "Here is your key. Room 305.",
          replies: ["Thank you. What time is check-out?", "Key is room.", "No key."],
        },
      ],
    },
    {
      id: "airport",
      level: "A2",
      title: "Airport",
      phrases: ["Here is my passport.", "Is this the gate for Tokyo?", "I would like a window seat."],
      listen: {
        say: "Flight VN300 is now boarding at gate twelve.",
        q: "Cổng lên máy bay số mấy?",
        o: ["Cổng 12", "Cổng 20", "Cổng 2"],
        a: 0,
      },
      turns: [
        { say: "May I see your passport, please?", replies: ["Here you are.", "I see.", "It is my passport."] },
        { say: "Window or aisle seat?", replies: ["Window, please.", "Yes, please.", "A seat."] },
        { say: "Any bags to check in?", replies: ["Just one suitcase.", "I check.", "No passport."] },
      ],
    },
    {
      id: "work",
      level: "B1",
      title: "Work",
      phrases: [
        "Could we reschedule the meeting?",
        "I will send you the report by Friday.",
        "Let me check and get back to you.",
      ],
      listen: {
        say: "The client wants the proposal by Thursday morning.",
        q: "Hạn gửi đề xuất?",
        o: ["Sáng thứ Năm", "Chiều thứ Ba", "Thứ Sáu"],
        a: 0,
      },
      turns: [
        {
          say: "Are you free for a call at three?",
          replies: ["Could we make it four instead?", "I am free a call.", "Three is a number."],
        },
        {
          say: "Have you finished the report?",
          replies: ["Almost. I will send it by Friday.", "Yes, I finish tomorrow yesterday.", "Report is paper."],
        },
        {
          say: "Great, thanks for the update.",
          replies: ["You are welcome. Let me know if you need anything.", "Update is good.", "Thanks you too much."],
        },
      ],
    },
    {
      id: "emergency",
      level: "B1",
      title: "Emergency",
      phrases: ["Please call an ambulance!", "I need a doctor.", "Where is the nearest hospital?"],
      listen: {
        say: "Stay calm. The ambulance will arrive in ten minutes.",
        q: "Xe cấp cứu đến sau bao lâu?",
        o: ["10 phút", "2 phút", "30 phút"],
        a: 0,
      },
      turns: [
        {
          say: "Emergency services. What is your emergency?",
          replies: ["My friend fell and hurt his leg.", "I am emergency.", "Hello, how are you?"],
        },
        { say: "Where are you?", replies: ["At 12 Green Street, near the park.", "I am fine.", "Yesterday."] },
        { say: "Is he breathing?", replies: ["Yes, he is breathing but in pain.", "He is street.", "No, thank you."] },
      ],
    },
  ],
  zh: [
    {
      id: "coffee",
      level: "A1",
      title: "咖啡店",
      phrases: ["我要一杯拿铁。", "在这儿喝还是带走？", "一共多少钱？"],
      readings: ["Wǒ yào yì bēi nátiě.", "Zài zhèr hē háishi dàizǒu?", "Yígòng duōshao qián?"],
      listen: { say: "一共二十八块。", q: "Tổng cộng bao nhiêu tiền?", o: ["28 tệ", "18 tệ", "82 tệ"], a: 0 },
      turns: [
        { say: "你好！你想喝点儿什么？", replies: ["我要一杯拿铁，谢谢。", "我是拿铁。", "再见！"] },
        { say: "在这儿喝还是带走？", replies: ["带走，谢谢。", "我在这儿是你。", "我喝茶了昨天。"] },
        { say: "一共二十八块。", replies: ["好的，可以扫码吗？", "我二十八岁。", "不客气。"] },
      ],
    },
    {
      id: "shopping",
      level: "A1",
      title: "买东西",
      phrases: ["这件衣服多少钱？", "有小一点儿的吗？", "可以便宜一点儿吗？"],
      readings: ["Zhè jiàn yīfu duōshao qián?", "Yǒu xiǎo yìdiǎnr de ma?", "Kěyǐ piányi yìdiǎnr ma?"],
      listen: {
        say: "这件衬衫打八折，一百二十块。",
        q: "Áo sơ mi giá bao nhiêu sau giảm giá?",
        o: ["120 tệ", "80 tệ", "200 tệ"],
        a: 0,
      },
      turns: [
        { say: "欢迎光临！您想买什么？", replies: ["我想看看这件衬衫。", "我很好，谢谢。", "明天见。"] },
        { say: "您穿多大号的？", replies: ["中号的。", "蓝色的。", "昨天。"] },
        { say: "一百二十块。", replies: ["可以便宜一点儿吗？", "我一百二十块。", "衬衫是衣服。"] },
      ],
    },
    {
      id: "hotel",
      level: "A2",
      title: "酒店",
      phrases: ["我预订了一个房间，我姓阮。", "几点退房？", "能再给我一条毛巾吗？"],
      readings: ["Wǒ yùdìngle yí gè fángjiān, wǒ xìng Ruǎn.", "Jǐ diǎn tuìfáng?", "Néng zài gěi wǒ yì tiáo máojīn ma?"],
      listen: {
        say: "早餐时间是早上七点到十点，在二楼餐厅。",
        q: "Bữa sáng phục vụ lúc nào?",
        o: ["7–10 giờ", "7–11 giờ", "10–12 giờ"],
        a: 0,
      },
      turns: [
        { say: "晚上好，请问有什么可以帮您？", replies: ["我预订了一个房间，我姓阮。", "我要预订吃饭的。", "晚安。"] },
        { say: "您住几个晚上？", replies: ["住三个晚上。", "三个人。", "三点。"] },
        { say: "这是您的房卡，三零五房间。", replies: ["谢谢。请问几点退房？", "房卡是房间。", "我没有房卡。"] },
      ],
    },
    {
      id: "airport",
      level: "A2",
      title: "机场",
      phrases: ["这是我的护照。", "去上海的登机口在哪儿？", "我想要靠窗的座位。"],
      readings: ["Zhè shì wǒ de hùzhào.", "Qù Shànghǎi de dēngjīkǒu zài nǎr?", "Wǒ xiǎng yào kào chuāng de zuòwèi."],
      listen: {
        say: "飞往上海的MU五四二航班现在在十二号登机口登机。",
        q: "Lên máy bay ở cửa số mấy?",
        o: ["Cửa 12", "Cửa 20", "Cửa 2"],
        a: 0,
      },
      turns: [
        { say: "请出示您的护照。", replies: ["好的，给您。", "我看见了。", "护照是我。"] },
        { say: "您要靠窗还是靠过道的座位？", replies: ["靠窗的，谢谢。", "是的，谢谢。", "一个座位。"] },
        { say: "有行李要托运吗？", replies: ["有一个箱子。", "我托运了你。", "没有护照。"] },
      ],
    },
    {
      id: "work",
      level: "B1",
      title: "工作",
      phrases: ["我们能把会议改到明天吗？", "我周五之前把报告发给您。", "我确认一下再回复您。"],
      readings: [
        "Wǒmen néng bǎ huìyì gǎidào míngtiān ma?",
        "Wǒ zhōuwǔ zhīqián bǎ bàogào fā gěi nín.",
        "Wǒ quèrèn yíxià zài huífù nín.",
      ],
      listen: {
        say: "客户希望我们星期四上午之前把方案发过去。",
        q: "Hạn gửi phương án?",
        o: ["Trước sáng thứ Năm", "Chiều thứ Ba", "Thứ Sáu"],
        a: 0,
      },
      turns: [
        {
          say: "下午三点你有空开个电话会吗？",
          replies: ["四点可以吗？三点我有别的会。", "我有空电话。", "三是一个数字。"],
        },
        { say: "报告写完了吗？", replies: ["快了，我周五之前发给您。", "写完了明天昨天。", "报告是纸。"] },
        { say: "客户对价格有点儿意见。", replies: ["我确认一下再回复您。", "价格很意见。", "客户是我。"] },
      ],
    },
    {
      id: "emergency",
      level: "B1",
      title: "紧急情况",
      phrases: ["请帮我叫救护车！", "我的钱包被偷了。", "最近的医院在哪儿？"],
      readings: ["Qǐng bāng wǒ jiào jiùhùchē!", "Wǒ de qiánbāo bèi tōu le.", "Zuìjìn de yīyuàn zài nǎr?"],
      listen: {
        say: "在中国，报警请拨打一一零，叫救护车请拨打一二零。",
        q: "Gọi xe cấp cứu ở Trung Quốc bấm số nào?",
        o: ["120", "110", "119"],
        a: 0,
      },
      turns: [
        { say: "你好，这里是派出所，有什么事？", replies: ["我的钱包被偷了。", "我很好，谢谢。", "我想买钱包。"] },
        { say: "什么时候丢的？", replies: ["大概半个小时以前，在地铁上。", "明天下午。", "钱包是黑色的时候。"] },
        { say: "请留一下你的电话号码。", replies: ["好的，我的号码是一三八……", "我没有时间。", "电话很好。"] },
      ],
    },
  ],
  ja: [
    {
      id: "coffee",
      level: "A1",
      title: "カフェ",
      phrases: ["ラテをひとつください。", "店内でお召し上がりですか。", "いくらですか。"],
      readings: ["Rate o hitotsu kudasai.", "Tennai de omeshiagari desu ka.", "Ikura desu ka."],
      listen: {
        say: "お会計は四百八十円です。",
        q: "Tổng cộng bao nhiêu tiền?",
        o: ["480 yên", "840 yên", "408 yên"],
        a: 0,
      },
      turns: [
        {
          say: "いらっしゃいませ。ご注文はお決まりですか。",
          replies: ["ラテをひとつください。", "わたしはラテです。", "さようなら。"],
        },
        {
          say: "店内でお召し上がりですか。",
          replies: ["持ち帰りでお願いします。", "はい、わたしは店です。", "きのう飲みました。"],
        },
        {
          say: "四百八十円です。",
          replies: ["カードで払えますか。", "わたしは四百八十歳です。", "どういたしまして。"],
        },
      ],
    },
    {
      id: "shopping",
      level: "A1",
      title: "買い物",
      phrases: ["このシャツはいくらですか。", "もう少し小さいサイズはありますか。", "これにします。"],
      readings: ["Kono shatsu wa ikura desu ka.", "Mō sukoshi chiisai saizu wa arimasu ka.", "Kore ni shimasu."],
      listen: {
        say: "こちらは今セール中で、二千円です。",
        q: "Áo giá bao nhiêu?",
        o: ["2.000 yên", "12.000 yên", "200 yên"],
        a: 0,
      },
      turns: [
        { say: "いらっしゃいませ。何かお探しですか。", replies: ["Tシャツを探しています。", "元気です。", "またね。"] },
        { say: "サイズはいかがですか。", replies: ["Mでお願いします。", "青でお願いします。", "きのうです。"] },
        { say: "二千円です。", replies: ["じゃあ、これにします。", "わたしは二千円です。", "いいえ、シャツです。"] },
      ],
    },
    {
      id: "hotel",
      level: "A2",
      title: "ホテル",
      phrases: ["グエンで予約しています。", "チェックアウトは何時ですか。", "タオルをもう一枚いただけますか。"],
      readings: ["Guen de yoyaku shite imasu.", "Chekkuauto wa nanji desu ka.", "Taoru o mō ichimai itadakemasu ka."],
      listen: {
        say: "朝食は七時から十時まで、二階のレストランでございます。",
        q: "Bữa sáng phục vụ khi nào?",
        o: ["7–10 giờ", "7–11 giờ", "10–12 giờ"],
        a: 0,
      },
      turns: [
        {
          say: "こんばんは。ご用件をどうぞ。",
          replies: ["グエンで予約しています。", "食べる予約がほしいです。", "おやすみなさい。"],
        },
        { say: "何泊のご予定ですか。", replies: ["三泊です。", "三人です。", "三時です。"] },
        {
          say: "こちらがお部屋の鍵です。三〇五号室です。",
          replies: ["ありがとうございます。チェックアウトは何時ですか。", "鍵は部屋です。", "鍵がありません。"],
        },
      ],
    },
    {
      id: "airport",
      level: "A2",
      title: "空港",
      phrases: ["パスポートです。", "東京行きの搭乗口はここですか。", "窓側の席をお願いします。"],
      readings: ["Pasupōto desu.", "Tōkyō iki no tōjōguchi wa koko desu ka.", "Madogawa no seki o onegai shimasu."],
      listen: {
        say: "東京行き三百便は、ただいま十二番搭乗口にてご搭乗いただけます。",
        q: "Lên máy bay ở cửa số mấy?",
        o: ["Cửa 12", "Cửa 20", "Cửa 2"],
        a: 0,
      },
      turns: [
        { say: "パスポートを拝見します。", replies: ["はい、どうぞ。", "見えます。", "パスポートはわたしです。"] },
        {
          say: "窓側と通路側、どちらがよろしいですか。",
          replies: ["窓側でお願いします。", "はい、お願いします。", "席です。"],
        },
        {
          say: "お預けになる荷物はありますか。",
          replies: ["スーツケースが一つあります。", "わたしを預けます。", "パスポートがありません。"],
        },
      ],
    },
    {
      id: "work",
      level: "B1",
      title: "仕事",
      phrases: [
        "会議を明日に変更してもよろしいでしょうか。",
        "金曜日までに報告書をお送りします。",
        "確認してから折り返しご連絡します。",
      ],
      readings: [
        "Kaigi o ashita ni henkō shite mo yoroshii deshō ka.",
        "Kin'yōbi made ni hōkokusho o ookuri shimasu.",
        "Kakunin shite kara orikaeshi gorenraku shimasu.",
      ],
      listen: {
        say: "お客様は木曜日の午前中までに企画書がほしいそうです。",
        q: "Hạn gửi bản kế hoạch?",
        o: ["Sáng thứ Năm", "Chiều thứ Ba", "Thứ Sáu"],
        a: 0,
      },
      turns: [
        {
          say: "三時から少しお電話できますか。",
          replies: ["申し訳ありません、四時でもよろしいでしょうか。", "三時は電話です。", "わたしは暇な電話です。"],
        },
        {
          say: "報告書はできましたか。",
          replies: ["もう少しです。金曜日までにお送りします。", "はい、明日きのう終わりました。", "報告書は紙です。"],
        },
        {
          say: "お客様から価格についてご意見がありました。",
          replies: ["確認してから折り返しご連絡します。", "価格は意見です。", "お客様はわたしです。"],
        },
      ],
    },
    {
      id: "emergency",
      level: "B1",
      title: "緊急",
      phrases: ["救急車を呼んでください！", "財布を盗まれました。", "一番近い病院はどこですか。"],
      readings: ["Kyūkyūsha o yonde kudasai!", "Saifu o nusumaremashita.", "Ichiban chikai byōin wa doko desu ka."],
      listen: {
        say: "日本では、警察は百十番、救急車と消防は百十九番です。",
        q: "Gọi xe cấp cứu ở Nhật bấm số nào?",
        o: ["119", "110", "120"],
        a: 0,
      },
      turns: [
        {
          say: "はい、交番です。どうされましたか。",
          replies: ["財布を盗まれました。", "元気です、ありがとう。", "財布を買いたいです。"],
        },
        {
          say: "いつごろなくしましたか。",
          replies: ["三十分ぐらい前、電車の中です。", "明日の午後です。", "黒い財布のときです。"],
        },
        {
          say: "連絡先の電話番号を教えてください。",
          replies: ["はい、〇九〇の……です。", "時間がありません。", "電話はいいです。"],
        },
      ],
    },
  ],
})

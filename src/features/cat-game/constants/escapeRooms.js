/**
 * Minigame 7 (prototype: ES_ROOMS, ES_Q trong 093-thoat-phong.js). Câu đố do prototype tự viết, không lấy từ đề thi.
 * Tên phòng, lời dẫn và tên đồ vật nằm trong i18n (`minigame.escape.rooms.<id>`).
 * Mỗi phòng có 4 câu, theo thứ tự đồ vật:
 * - `read`: đọc `text`, trả lời `q`;
 * - `cloze`: điền vào `___` của `s`;
 * - `listen`: nghe `say`, trả lời `q`;
 * - `order`: xếp các mảnh `w` thành câu, thêm dấu `end`.
 * Với `o`, đáp án đúng là `o[a]`. `vi` là bản dịch, `h` là mẹo ngữ pháp. `sp`: các mảnh tiếng Nhật được nối bằng dấu cách.
 */
export const ESCAPE_ROOMS = Object.freeze([
  { id: "lib", level: "A1", minutes: 6, objects: ["📕", "🕰️", "📜", "🧩"] },
  { id: "lab", level: "A2", minutes: 7, objects: ["🧪", "📻", "📋", "🔐"] },
  { id: "train", level: "B1", minutes: 8, objects: ["🎫", "📢", "🧳", "✉️"] },
])

export const ESCAPE_PUZZLES = Object.freeze({
  en: {
    lib: [
      {
        t: "cloze",
        s: "My cat ___ under the table every afternoon.",
        o: ["sleeps", "sleep", "sleeping", "slept at"],
        a: 0,
        vi: "Con mèo của tôi ngủ dưới gầm bàn mỗi chiều.",
        h: "Chủ ngữ số ít, thì hiện tại đơn.",
      },
      {
        t: "listen",
        say: "The library closes at seven o'clock.",
        q: "What time does the library close?",
        o: ["7:00", "11:00", "1:00", "5:00"],
        a: 0,
        vi: "Thư viện đóng cửa lúc bảy giờ.",
      },
      {
        t: "read",
        text: "Dear reader, the secret book is not on the top shelf. Look on the bottom shelf, next to the blue dictionary.",
        q: "Where is the secret book?",
        o: ["On the bottom shelf", "On the top shelf", "Under the blue dictionary", "On the desk"],
        a: 0,
        vi: "Bạn đọc thân mến, cuốn sách bí mật không ở kệ trên cùng. Hãy tìm ở kệ dưới cùng, cạnh cuốn từ điển màu xanh.",
      },
      { t: "order", w: ["Where", "is", "the", "old", "key"], end: "?", vi: "Chiếc chìa khóa cũ ở đâu?" },
    ],
    lab: [
      {
        t: "read",
        text: "Step 1: Put on your gloves. Step 2: Mix the green liquid with water. Step 3: Never touch the red bottle.",
        q: "What must you NOT do?",
        o: ["Touch the red bottle", "Put on gloves", "Mix the green liquid", "Use water"],
        a: 0,
        vi: "Bước 1: Đeo găng tay. Bước 2: Trộn chất lỏng màu xanh với nước. Bước 3: Tuyệt đối không chạm vào chai màu đỏ.",
      },
      {
        t: "listen",
        say: "Professor Miu left the lab at half past three because she had a meeting.",
        q: "Why did Professor Miu leave?",
        o: ["She had a meeting", "She was ill", "She was hungry", "She lost her key"],
        a: 0,
        vi: "Giáo sư Miu rời phòng thí nghiệm lúc ba rưỡi vì bà có cuộc họp.",
      },
      {
        t: "cloze",
        s: "If you ___ the blue button, the door will open.",
        o: ["press", "pressed", "will press", "pressing"],
        a: 0,
        vi: "Nếu bạn nhấn nút xanh, cửa sẽ mở.",
        h: "Câu điều kiện loại 1: If + hiện tại đơn.",
      },
      { t: "order", w: ["You", "have", "to", "find", "the", "code"], end: ".", vi: "Bạn phải tìm ra mật mã." },
    ],
    train: [
      {
        t: "read",
        text: "Night Express · Car 6 · Seat 14B. The dining car is open until 10 p.m. Passengers must keep their ticket until they arrive.",
        q: "What should passengers do with their ticket?",
        o: [
          "Keep it until they arrive",
          "Give it to the driver at once",
          "Leave it in the dining car",
          "Throw it away at 10 p.m.",
        ],
        a: 0,
        vi: "Tàu tốc hành đêm · Toa 6 · Ghế 14B. Toa ăn mở đến 10 giờ tối. Hành khách phải giữ vé cho đến khi tới nơi.",
      },
      {
        t: "listen",
        say: "Attention please. Because of heavy snow, the train will arrive forty minutes late.",
        q: "Why will the train be late?",
        o: ["Because of heavy snow", "Because of a broken engine", "Because of a strike", "Because a passenger is ill"],
        a: 0,
        vi: "Xin chú ý. Do tuyết rơi dày, tàu sẽ đến muộn bốn mươi phút.",
      },
      {
        t: "cloze",
        s: "I wish I ___ my umbrella with me.",
        o: ["had brought", "bring", "have brought", "will bring"],
        a: 0,
        vi: "Ước gì tôi đã mang theo ô.",
        h: "“Wish” về quá khứ dùng quá khứ hoàn thành.",
      },
      {
        t: "order",
        w: ["The", "letter", "was", "written", "by", "the", "conductor"],
        end: ".",
        vi: "Lá thư được viết bởi người soát vé.",
      },
    ],
  },
  zh: {
    lib: [
      {
        t: "cloze",
        s: "我的猫每天下午在桌子下面___觉。",
        o: ["睡", "吃", "看", "喝"],
        a: 0,
        vi: "Mèo của tôi mỗi chiều ngủ dưới gầm bàn.",
        h: "睡觉 = ngủ.",
      },
      {
        t: "listen",
        say: "图书馆晚上七点关门。",
        q: "图书馆几点关门？",
        o: ["7:00", "1:00", "4:00", "10:00"],
        a: 0,
        vi: "Thư viện đóng cửa lúc bảy giờ tối.",
      },
      {
        t: "read",
        text: "秘密的书不在上面的书架上，在下面的书架上，在蓝色词典的旁边。",
        q: "秘密的书在哪儿？",
        o: ["在下面，蓝色词典旁边", "在上面的书架上", "在桌子上", "在红色词典里"],
        a: 0,
        vi: "Cuốn sách bí mật không ở kệ trên, mà ở kệ dưới, cạnh cuốn từ điển màu xanh.",
      },
      { t: "order", w: ["那把", "旧", "钥匙", "在", "哪儿"], end: "？", vi: "Chiếc chìa khóa cũ đó ở đâu?" },
    ],
    lab: [
      {
        t: "read",
        text: "第一步：戴上手套。第二步：把绿色的水和清水混在一起。第三步：千万别碰红色的瓶子。",
        q: "不能做什么？",
        o: ["碰红色的瓶子", "戴手套", "用清水", "混绿色的水"],
        a: 0,
        vi: "Bước 1: đeo găng tay. Bước 2: trộn nước màu xanh với nước sạch. Bước 3: tuyệt đối không chạm vào chai màu đỏ.",
      },
      {
        t: "listen",
        say: "苗教授三点半离开了实验室，因为她要开会。",
        q: "苗教授为什么离开？",
        o: ["她要开会", "她生病了", "她饿了", "她丢了钥匙"],
        a: 0,
        vi: "Giáo sư Miêu rời phòng thí nghiệm lúc ba rưỡi vì bà phải đi họp.",
      },
      {
        t: "cloze",
        s: "如果你按蓝色的按钮，门___会打开。",
        o: ["就", "才", "都", "也"],
        a: 0,
        vi: "Nếu bạn nhấn nút xanh thì cửa sẽ mở.",
        h: "如果……就…… = nếu… thì….",
      },
      { t: "order", w: ["你", "得", "找到", "密码"], end: "。", vi: "Bạn phải tìm ra mật mã." },
    ],
    train: [
      {
        t: "read",
        text: "夜间快车 · 6号车厢 · 14B座。餐车营业到晚上十点。到站以前请保管好车票。",
        q: "乘客应该怎么处理车票？",
        o: ["到站以前保管好", "马上交给司机", "放在餐车里", "十点以后扔掉"],
        a: 0,
        vi: "Tàu nhanh đêm · Toa 6 · Ghế 14B. Toa ăn mở đến 10 giờ tối. Vui lòng giữ vé cẩn thận đến khi tới ga.",
      },
      {
        t: "listen",
        say: "各位旅客请注意，由于大雪，列车将晚点四十分钟。",
        q: "火车为什么会晚点？",
        o: ["因为下大雪", "因为发动机坏了", "因为司机生病", "因为乘客太多"],
        a: 0,
        vi: "Quý khách chú ý, do tuyết lớn, tàu sẽ trễ bốn mươi phút.",
      },
      {
        t: "cloze",
        s: "___下大雪，火车还是准时到了。",
        o: ["虽然", "因为", "如果", "所以"],
        a: 0,
        vi: "Mặc dù tuyết rơi lớn, tàu vẫn đến đúng giờ.",
        h: "虽然……还是…… = tuy… nhưng vẫn….",
      },
      { t: "order", w: ["这封信", "是", "列车员", "写", "的"], end: "。", vi: "Lá thư này là do người soát vé viết." },
    ],
  },
  ja: {
    lib: [
      {
        t: "cloze",
        s: "わたしの ねこは まいにち つくえの したで ___。",
        o: ["ねます", "たべます", "のみます", "よみます"],
        a: 0,
        vi: "Mèo của tôi ngày nào cũng ngủ dưới gầm bàn.",
        h: "ねます = ngủ.",
      },
      {
        t: "listen",
        say: "としょかんは しちじに しまります。",
        q: "としょかんは なんじに しまりますか。",
        o: ["7:00", "4:00", "9:00", "1:00"],
        a: 0,
        vi: "Thư viện đóng cửa lúc bảy giờ.",
      },
      {
        t: "read",
        text: "ひみつの ほんは うえの たなに ありません。したの たなの、あおい じしょの となりに あります。",
        q: "ひみつの ほんは どこに ありますか。",
        o: ["したの たなの、あおい じしょの となり", "うえの たな", "つくえの うえ", "あかい じしょの なか"],
        a: 0,
        vi: "Cuốn sách bí mật không ở kệ trên. Nó ở kệ dưới, cạnh cuốn từ điển màu xanh.",
      },
      {
        t: "order",
        w: ["ふるい", "かぎは", "どこに", "ありますか"],
        end: "。",
        sp: true,
        vi: "Chiếc chìa khóa cũ ở đâu?",
      },
    ],
    lab: [
      {
        t: "read",
        text: "1. てぶくろを つけて ください。 2. みどりの みずと おみずを まぜて ください。 3. あかい びんには ぜったいに さわらないで ください。",
        q: "なにを しては いけませんか。",
        o: ["あかい びんに さわる", "てぶくろを つける", "みずを まぜる", "みどりの みずを みる"],
        a: 0,
        vi: "1. Hãy đeo găng tay. 2. Hãy trộn nước màu xanh với nước. 3. Tuyệt đối không chạm vào chai màu đỏ.",
      },
      {
        t: "listen",
        say: "ミウ きょうじゅは かいぎが あったので、さんじはんに けんきゅうしつを でました。",
        q: "ミウ きょうじゅは どうして でましたか。",
        o: ["かいぎが あったから", "びょうきだったから", "おなかが すいたから", "かぎを なくしたから"],
        a: 0,
        vi: "Giáo sư Miu rời phòng thí nghiệm lúc ba rưỡi vì có cuộc họp.",
      },
      {
        t: "cloze",
        s: "あおい ボタンを ___と、ドアが あきます。",
        o: ["おす", "おした", "おして", "おさない"],
        a: 0,
        vi: "Hễ nhấn nút xanh là cửa mở.",
        h: "Động từ thể từ điển + と = hễ… thì….",
      },
      {
        t: "order",
        w: ["はやく", "あんごうを", "みつけなければ", "なりません"],
        end: "。",
        sp: true,
        vi: "Phải mau tìm ra mật mã.",
      },
    ],
    train: [
      {
        t: "read",
        text: "やこう とっきゅう・6ごうしゃ・14B。しょくどうしゃは よる 10じまでです。とうちゃくまで きっぷを なくさないで ください。",
        q: "きっぷは どう しなければ なりませんか。",
        o: ["とうちゃくまで なくさない", "すぐ うんてんしゅに わたす", "しょくどうしゃに おく", "10じに すてる"],
        a: 0,
        vi: "Tàu tốc hành đêm · toa 6 · ghế 14B. Toa ăn mở đến 10 giờ tối. Đừng làm mất vé cho đến khi tới nơi.",
      },
      {
        t: "listen",
        say: "おしらせします。おおゆきの ため、でんしゃは よんじゅっぷん おくれて とうちゃくします。",
        q: "でんしゃは どうして おくれますか。",
        o: [
          "おおゆきの ため",
          "エンジンが こわれた ため",
          "うんてんしゅが びょうきの ため",
          "じょうきゃくが おおい ため",
        ],
        a: 0,
        vi: "Xin thông báo. Do tuyết lớn, tàu sẽ đến trễ bốn mươi phút.",
      },
      {
        t: "cloze",
        s: "あめが ふって いる ___、きょうは でかけません。",
        o: ["ので", "のに", "けど", "まで"],
        a: 0,
        vi: "Vì trời đang mưa nên hôm nay tôi không ra ngoài.",
        h: "ので = vì… nên….",
      },
      {
        t: "order",
        w: ["この てがみは", "しゃしょうが", "かいた", "ものです"],
        end: "。",
        sp: true,
        vi: "Lá thư này là do người soát vé viết.",
      },
    ],
  },
})

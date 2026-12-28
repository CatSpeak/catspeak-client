// File sinh tự động bởi catspeak-game/tools/convert-prototype-data.cjs. Không sửa tay.
// Nguồn: nội dung tự soạn của prototype Cat Speak (catspeak-3-phan/src/phan-1-hoc).
// curriculum: mỗi cấp 20 chuỗi unit "từ|đọc|nghĩa;…@ngữ pháp|giải thích|câu {đúng/sai/sai}=nghĩa|…" (CUR).
// topics: 12 chủ đề, chuỗi "từ|đọc|nghĩa;…" (TOPW) · scenarios: tình huống Nói với AI (SCN) · fallbackReplies: câu hỏi kịch bản mẫu của Miu (FBQ).
// writingSets: bộ chữ để luyện viết (WSET) · exams: đề thi thử mô phỏng (XMS), giữ nguyên khoá của prototype.

export default {
  curriculum: {
    A1: [
      "hello|xin chào;goodbye|tạm biệt;good morning|chào buổi sáng;thank you|cảm ơn;please|làm ơn;sorry|xin lỗi@Động từ to be: am / is / are|I đi với am, he/she/it đi với is, you/we/they đi với are.|I {am/is/are} happy to see you.=Tôi rất vui được gặp bạn.|They {are/is/am} my new friends.=Họ là những người bạn mới của tôi.",
      "name|tên;age|tuổi;student|học sinh;teacher|giáo viên;country|đất nước;city|thành phố@Tính từ sở hữu: my / your / his / her|Đặt trước danh từ để nói vật thuộc về ai.|{My/I/Me} name is Linh.=Tên tôi là Linh.|What is {your/you/yours} name?=Tên bạn là gì?",
      "one|một;two|hai;three|ba;ten|mười;twenty|hai mươi;hundred|trăm@Danh từ số nhiều thêm -s|Từ hai trở lên, danh từ thường thêm -s.|I have two {cats/cat/a cat}.=Tôi có hai con mèo.|There are ten {books/book/a book} on the desk.=Có mười quyển sách trên bàn.",
      "mother|mẹ;father|bố;sister|chị/em gái;brother|anh/em trai;grandmother|bà;baby|em bé@have / has|I/you/we/they dùng have; he/she/it dùng has.|I {have/has/having} one brother.=Tôi có một anh trai.|She {has/have/haves} two sisters.=Cô ấy có hai chị gái.",
      "red|màu đỏ;blue|màu xanh dương;green|màu xanh lá;yellow|màu vàng;black|màu đen;white|màu trắng@Tính từ đứng trước danh từ|Tiếng Anh đặt tính từ trước danh từ: a red car.|I like the {red car/car red/red cars car}.=Tôi thích chiếc xe màu đỏ.|She has a {blue bag/bag blue/blues bag}.=Cô ấy có một cái túi màu xanh.",
      "rice|cơm;bread|bánh mì;egg|trứng;apple|quả táo;fish|cá;chicken|thịt gà@Mạo từ a / an|Dùng an trước nguyên âm (a, e, i, o, u), a trước phụ âm.|I eat {an/a/the} apple every day.=Tôi ăn một quả táo mỗi ngày.|She wants {a/an/two} sandwich.=Cô ấy muốn một cái bánh kẹp.",
      "water|nước;milk|sữa;tea|trà;coffee|cà phê;juice|nước ép;cup|cái cốc@Câu hỏi Do you like...?|Hỏi sở thích bằng Do + you + like + danh từ?|{Do/Does/Are} you like milk?=Bạn có thích sữa không?|Yes, I {do/does/am}.=Có, tôi thích.",
      "time|thời gian;clock|đồng hồ;hour|giờ;minute|phút;morning|buổi sáng;night|buổi tối@What time is it? It's...|Hỏi giờ bằng What time is it?, trả lời It's + giờ.|What time {is/are/do} it?=Mấy giờ rồi?|It's seven {o'clock/clock/hours}.=Bây giờ là bảy giờ.",
      "Monday|thứ Hai;Tuesday|thứ Ba;Friday|thứ Sáu;Sunday|Chủ nhật;week|tuần;today|hôm nay@Giới từ on + ngày|Dùng on trước thứ trong tuần.|I go swimming {on/in/at} Monday.=Tôi đi bơi vào thứ Hai.|We have English {on/in/at} Friday.=Chúng tôi học tiếng Anh vào thứ Sáu.",
      "pen|bút bi;pencil|bút chì;book|quyển sách;ruler|thước kẻ;eraser|cục tẩy;bag|cặp sách@this / that|this chỉ vật ở gần, that chỉ vật ở xa.|{This/These/Those} is my pencil.=Đây là bút chì của tôi.|{That/Those/These} is your bag over there.=Kia là cặp của bạn ở đằng kia.",
      "desk|bàn học;chair|ghế;board|bảng;door|cửa ra vào;window|cửa sổ;classroom|lớp học@Câu mệnh lệnh|Dùng động từ nguyên mẫu ở đầu câu để yêu cầu.|Please {open/opens/opening} your book.=Hãy mở sách ra.|{Close/Closes/Closing} the door, please.=Làm ơn đóng cửa lại.",
      "dog|con chó;cat|con mèo;bird|con chim;rabbit|con thỏ;horse|con ngựa;elephant|con voi@can (khả năng)|can + động từ nguyên mẫu để nói ai đó có thể làm gì.|A bird can {fly/flies/flying}.=Con chim có thể bay.|Fish {can't/doesn't/isn't} walk.=Cá không thể đi bộ.",
      "head|đầu;eye|mắt;ear|tai;hand|bàn tay;leg|chân;mouth|miệng@There is / There are|There is + số ít, There are + số nhiều.|There {are/is/am} two eyes on my face.=Có hai con mắt trên khuôn mặt tôi.|There {is/are/be} one mouth.=Có một cái miệng.",
      "shirt|áo sơ mi;dress|váy liền;shoes|giày;hat|mũ;jacket|áo khoác;socks|tất@Hiện tại tiếp diễn: am/is/are + V-ing|Nói việc đang diễn ra ngay lúc này.|I am {wearing/wear/wears} a blue shirt.=Tôi đang mặc áo sơ mi xanh.|She is {putting/put/puts} on her hat.=Cô ấy đang đội mũ.",
      "sunny|nắng;rainy|mưa;hot|nóng;cold|lạnh;windy|có gió;cloud|đám mây@It is + tính từ thời tiết|Dùng chủ ngữ giả It để nói về thời tiết.|{It/He/This} is sunny today.=Hôm nay trời nắng.|It is very {cold/cool down/colds} in winter.=Mùa đông trời rất lạnh.",
      "house|ngôi nhà;kitchen|nhà bếp;bedroom|phòng ngủ;bathroom|phòng tắm;bed|giường;table|cái bàn@Giới từ chỉ vị trí in / on / under|in: bên trong, on: bên trên, under: bên dưới.|The cat is {under/at/of} the bed.=Con mèo ở dưới gầm giường.|The cup is {on/at/to} the table.=Cái cốc ở trên bàn.",
      "shop|cửa hàng;money|tiền;price|giá;buy|mua;cheap|rẻ;expensive|đắt@How much is / are...?|Hỏi giá: is cho số ít, are cho số nhiều.|How much {is/are/do} this hat?=Cái mũ này giá bao nhiêu?|How much {are/is/does} these shoes?=Đôi giày này giá bao nhiêu?",
      "car|ô tô;bus|xe buýt;bike|xe đạp;train|tàu hỏa;plane|máy bay;taxi|xe taxi@by + phương tiện|Dùng by + phương tiện, không có mạo từ.|I go to school {by/on/with} bus.=Tôi đi học bằng xe buýt.|She travels {by/in/at} train.=Cô ấy đi du lịch bằng tàu hỏa.",
      "music|âm nhạc;football|bóng đá;game|trò chơi;dance|nhảy;draw|vẽ;read|đọc@like + V-ing|Sau like dùng động từ thêm -ing để nói sở thích.|I like {reading/read/reads} books.=Tôi thích đọc sách.|He likes {playing/play/plays} football.=Anh ấy thích chơi bóng đá.",
      "wake up|thức dậy;wash|rửa;breakfast|bữa sáng;school|trường học;homework|bài tập về nhà;sleep|ngủ@Hiện tại đơn ngôi thứ ba thêm -s|He/she/it + động từ thêm -s hoặc -es.|She {gets/get/getting} up at six.=Cô ấy dậy lúc sáu giờ.|My brother {watches/watch/watching} TV after dinner.=Anh tôi xem TV sau bữa tối.",
    ],
    A2: [
      "always|luôn luôn;usually|thường xuyên;sometimes|thỉnh thoảng;never|không bao giờ;early|sớm;late|muộn@Trạng từ tần suất|Đứng trước động từ thường và sau động từ to be.|I {usually get/get usually/usually gets} up early.=Tôi thường dậy sớm.|She is {never/ever/always not} late for work.=Cô ấy không bao giờ đi làm muộn.",
      "menu|thực đơn;waiter|bồi bàn;order|gọi món;bill|hóa đơn;dessert|món tráng miệng;delicious|ngon@would like|would like + danh từ/to V để gọi món lịch sự.|I {would like/would likes/like would} a bowl of soup.=Tôi muốn một bát súp.|Would you like {to see/see/seeing} the menu?=Bạn có muốn xem thực đơn không?",
      "sale|giảm giá;discount|chiết khấu;size|kích cỡ;try on|mặc thử;receipt|hóa đơn mua hàng;cash|tiền mặt@So sánh hơn -er / more|Tính từ ngắn thêm -er, tính từ dài dùng more + than.|This shirt is {cheaper/more cheap/cheapest} than that one.=Áo này rẻ hơn áo kia.|The red bag is {more expensive/expensiver/most expensive} than the black one.=Túi đỏ đắt hơn túi đen.",
      "left|bên trái;right|bên phải;straight|thẳng;corner|góc đường;bridge|cây cầu;map|bản đồ@Chỉ đường: turn / go / take|Dùng câu mệnh lệnh để chỉ đường.|{Turn/Turning/Turns} left at the corner.=Rẽ trái ở góc đường.|Go {straight/straightly/straights} and cross the bridge.=Đi thẳng rồi qua cầu.",
      "trip|chuyến đi;passport|hộ chiếu;ticket|vé;luggage|hành lý;airport|sân bay;tourist|khách du lịch@Quá khứ đơn có quy tắc -ed|Động từ có quy tắc thêm -ed để nói việc đã xong.|We {visited/visit/visiting} Paris last year.=Chúng tôi đã thăm Paris năm ngoái.|They {traveled/travel/travels} by plane.=Họ đã đi bằng máy bay.",
      "room|phòng;key|chìa khóa;reception|lễ tân;book|đặt chỗ;floor|tầng;stay|lưu trú@Quá khứ đơn bất quy tắc|Nhiều động từ có dạng quá khứ riêng: go-went, take-took.|I {took/taked/take} the key from reception.=Tôi đã lấy chìa khóa ở lễ tân.|We {stayed/stay/stayd} there for three nights.=Chúng tôi đã ở đó ba đêm.",
      "headache|đau đầu;fever|sốt;medicine|thuốc;doctor|bác sĩ;rest|nghỉ ngơi;cough|ho@should / shouldn't (lời khuyên)|should + V nguyên mẫu để khuyên ai đó.|You {should/should to/shoulds} see a doctor.=Bạn nên đi khám bác sĩ.|You {shouldn't/don't should/not should} go out with a fever.=Bạn không nên ra ngoài khi đang sốt.",
      "team|đội;match|trận đấu;win|thắng;lose|thua;score|ghi điểm;coach|huấn luyện viên@So sánh nhất the -est / the most|Dùng the + tính từ -est hoặc the most + tính từ dài.|He is {the fastest/the most fast/faster} player in the team.=Anh ấy là cầu thủ nhanh nhất đội.|This is {the most exciting/the excitingest/more exciting} match.=Đây là trận đấu hấp dẫn nhất.",
      "job|công việc;nurse|y tá;engineer|kỹ sư;farmer|nông dân;office|văn phòng;salary|lương@Câu hỏi What do you do?|Hỏi nghề nghiệp bằng What do/does + S + do?|What {does/do/is} your father do?=Bố bạn làm nghề gì?|She {works/work/working} as a nurse.=Cô ấy làm y tá.",
      "subject|môn học;exam|kỳ thi;history|lịch sử;science|khoa học;uniform|đồng phục;break|giờ giải lao@have to (bắt buộc)|have to / has to + V để nói việc bắt buộc phải làm.|We {have to/has to/have} wear a uniform.=Chúng tôi phải mặc đồng phục.|He {has to/have to/must to} study for the exam.=Cậu ấy phải ôn thi.",
      "friendly|thân thiện;funny|hài hước;kind|tốt bụng;share|chia sẻ;meet|gặp gỡ;together|cùng nhau@Đại từ tân ngữ me / him / her / them|Đặt sau động từ hoặc giới từ.|My friends always help {me/I/my}.=Bạn bè luôn giúp tôi.|I often play games with {them/they/their}.=Tôi hay chơi game với họ.",
      "holiday|kỳ nghỉ;beach|bãi biển;island|hòn đảo;camping|cắm trại;souvenir|quà lưu niệm;photo|bức ảnh@Câu hỏi quá khứ Did...?|Did + S + V nguyên mẫu để hỏi về quá khứ.|{Did/Do/Was} you go to the beach?=Bạn đã đi biển chưa?|Did she {buy/bought/buys} any souvenirs?=Cô ấy có mua quà lưu niệm không?",
      "festival|lễ hội;celebrate|ăn mừng;lantern|đèn lồng;fireworks|pháo hoa;gift|món quà;costume|trang phục@There was / There were|Quá khứ của there is / there are.|There {were/was/are} many lanterns in the street.=Có rất nhiều đèn lồng trên phố.|There {was/were/is} a big party last night.=Tối qua có một bữa tiệc lớn.",
      "street|con phố;market|chợ;museum|bảo tàng;park|công viên;crowded|đông đúc;noisy|ồn ào@some / any|some dùng trong câu khẳng định, any trong phủ định và câu hỏi.|There are {some/any/a} parks in my city.=Có vài công viên ở thành phố tôi.|Are there {any/some/a} museums here?=Ở đây có bảo tàng nào không?",
      "mountain|núi;river|sông;forest|rừng;lake|hồ;flower|bông hoa;tree|cây@Thì tương lai gần be going to|be going to + V để nói kế hoạch đã định.|We are {going to/go to/going} climb the mountain.=Chúng tôi sẽ leo núi.|It is {going to rain/going rain/go to rain} soon.=Trời sắp mưa rồi.",
      "phone|điện thoại;message|tin nhắn;call|gọi điện;text|nhắn tin;battery|pin;number|số điện thoại@Quá khứ tiếp diễn was/were + V-ing|Nói việc đang diễn ra tại một thời điểm trong quá khứ.|I {was calling/called/am calling} you when the battery died.=Tôi đang gọi bạn thì hết pin.|They {were texting/was texting/texted} all evening.=Họ nhắn tin suốt buổi tối.",
      "movie|bộ phim;song|bài hát;singer|ca sĩ;actor|diễn viên;concert|buổi hòa nhạc;ticket office|quầy vé@Hiện tại hoàn thành với ever|Have you ever + V3? hỏi về trải nghiệm.|Have you ever {seen/saw/see} this movie?=Bạn đã từng xem phim này chưa?|I have never {been/went/go} to a concert.=Tôi chưa từng đi xem hòa nhạc.",
      "cook|nấu ăn;boil|luộc;fry|chiên;cut|cắt;salt|muối;recipe|công thức@Từ nối trình tự first / then / finally|Dùng để kể các bước theo thứ tự.|{First/Firstly then/At first then}, cut the onion.=Đầu tiên, thái hành.|{Then/Than/That}, fry it in hot oil.=Sau đó, chiên trong dầu nóng.",
      "relax|thư giãn;visit|thăm;picnic|dã ngoại;cinema|rạp chiếu phim;shopping|mua sắm;sleep in|ngủ nướng@because / so|because nêu nguyên nhân, so nêu kết quả.|I stayed home {because/so/but} it was raining.=Tôi ở nhà vì trời mưa.|I was tired, {so/because/or} I slept in.=Tôi mệt nên ngủ nướng.",
      "plan|kế hoạch;future|tương lai;dream|ước mơ;university|đại học;abroad|nước ngoài;career|sự nghiệp@will (dự đoán, quyết định)|will + V nguyên mẫu để dự đoán tương lai.|I think I {will study/will studies/studying} abroad.=Tôi nghĩ tôi sẽ đi du học.|She {will be/will is/be will} a great doctor.=Cô ấy sẽ là một bác sĩ giỏi.",
    ],
    B1: [
      "meeting|cuộc họp;deadline|hạn chót;colleague|đồng nghiệp;report|báo cáo;manager|quản lý;schedule|lịch trình@Hiện tại hoàn thành với for / since|for + khoảng thời gian, since + mốc thời gian.|I have worked here {since/for/from} 2020.=Tôi làm việc ở đây từ năm 2020.|She has been our manager {for/since/during} three years.=Cô ấy làm quản lý của chúng tôi được ba năm.",
      "interview|phỏng vấn;candidate|ứng viên;experience|kinh nghiệm;skill|kỹ năng;apply|ứng tuyển;strength|điểm mạnh@Câu điều kiện loại 1|If + hiện tại đơn, will + V: điều có thể xảy ra.|If you prepare well, you {will pass/pass will/would pass} the interview.=Nếu bạn chuẩn bị kỹ, bạn sẽ qua vòng phỏng vấn.|If I {get/will get/got} the job, I will move to Hanoi.=Nếu có được công việc, tôi sẽ chuyển ra Hà Nội.",
      "knowledge|kiến thức;degree|bằng cấp;scholarship|học bổng;lecture|bài giảng;semester|học kỳ;graduate|tốt nghiệp@used to (thói quen quá khứ)|used to + V: việc từng làm trước đây nhưng giờ không còn.|I {used to/use to/was used to} study late at night.=Tôi đã từng học khuya.|Did you {use to/used to/using to} wear a uniform?=Bạn từng mặc đồng phục phải không?",
      "device|thiết bị;software|phần mềm;update|cập nhật;download|tải xuống;password|mật khẩu;screen|màn hình@Bị động thì hiện tại|am/is/are + V3: nhấn vào hành động hơn người làm.|The software {is updated/updates/is updating} every month.=Phần mềm được cập nhật mỗi tháng.|These phones {are made/make/are making} in Vietnam.=Những chiếc điện thoại này được sản xuất ở Việt Nam.",
      "post|bài đăng;follower|người theo dõi;comment|bình luận;share|chia sẻ;profile|trang cá nhân;privacy|quyền riêng tư@Mệnh đề quan hệ who / which|who thay cho người, which thay cho vật.|She is the influencer {who/which/whose} posts cooking videos.=Cô ấy là người có ảnh hưởng chuyên đăng video nấu ăn.|This is the post {which/who/where} got a million likes.=Đây là bài đăng được một triệu lượt thích.",
      "pollution|ô nhiễm;recycle|tái chế;plastic|nhựa;waste|rác thải;protect|bảo vệ;climate|khí hậu@Câu điều kiện loại 2|If + quá khứ đơn, would + V: điều không có thật ở hiện tại.|If everyone recycled, there {would be/will be/is} less waste.=Nếu ai cũng tái chế, sẽ ít rác hơn.|If I {were/am/will be} the mayor, I would ban plastic bags.=Nếu tôi là thị trưởng, tôi sẽ cấm túi nilon.",
      "diet|chế độ ăn;exercise|tập thể dục;habit|thói quen;stress|căng thẳng;balance|cân bằng;vegetable|rau củ@V-ing hay to V sau động từ|enjoy/avoid + V-ing; decide/want + to V.|I enjoy {jogging/to jog/jog} in the morning.=Tôi thích chạy bộ vào buổi sáng.|She decided {to eat/eating/eat} more vegetables.=Cô ấy quyết định ăn nhiều rau hơn.",
      "abroad|nước ngoài;visa|thị thực;currency|tiền tệ;culture shock|sốc văn hóa;local|người địa phương;journey|hành trình@might / may (khả năng)|might/may + V: có thể sẽ xảy ra, không chắc chắn.|We {might/might to/mights} visit Japan next year.=Chúng tôi có thể sẽ đi Nhật năm sau.|You {may need/may needs/may to need} a visa.=Bạn có thể cần thị thực.",
      "custom|phong tục;tradition|truyền thống;respect|tôn trọng;ceremony|nghi lễ;polite|lịch sự;belief|niềm tin@Câu tường thuật|Lùi thì khi thuật lại lời người khác.|She said she {was/is/will be} interested in local customs.=Cô ấy nói cô quan tâm đến phong tục địa phương.|He told me that bowing {was/is being/were} polite there.=Anh ấy bảo tôi cúi chào là lịch sự ở đó.",
      "news|tin tức;channel|kênh;headline|tiêu đề;journalist|nhà báo;audience|khán giả;broadcast|phát sóng@Hiện tại hoàn thành tiếp diễn|have/has been + V-ing: việc kéo dài từ quá khứ đến giờ.|I {have been watching/have watching/am watched} the news for an hour.=Tôi đã xem tin tức suốt một giờ.|She {has been working/have been work/has worked been} as a journalist since 2019.=Cô ấy làm nhà báo từ năm 2019.",
      "delivery|giao hàng;cart|giỏ hàng;review|đánh giá;refund|hoàn tiền;order|đơn hàng;payment|thanh toán@too / enough|too + adj: quá mức; adj + enough: đủ.|The delivery was {too slow/slow too/enough slow}.=Giao hàng quá chậm.|The box isn't {big enough/enough big/too big enough} for the shoes.=Cái hộp không đủ lớn cho đôi giày.",
      "traffic jam|tắc đường;subway|tàu điện ngầm;rush hour|giờ cao điểm;commute|đi lại hằng ngày;pedestrian|người đi bộ;fare|giá vé@Quá khứ hoàn thành had + V3|Việc xảy ra trước một việc khác trong quá khứ.|When I arrived, the train {had left/left/has left}.=Khi tôi đến, tàu đã rời đi.|She {had never taken/never took/has never took} the subway before.=Trước đó cô ấy chưa từng đi tàu điện ngầm.",
      "rent|tiền thuê;landlord|chủ nhà;tenant|người thuê;contract|hợp đồng;deposit|tiền cọc;furnished|có sẵn nội thất@Câu hỏi đuôi|Câu khẳng định đi với đuôi phủ định và ngược lại.|The rent is high, {isn't it/is it/doesn't it}?=Tiền thuê cao, đúng không?|You signed the contract, {didn't you/did you/haven't you}?=Bạn đã ký hợp đồng rồi, phải không?",
      "relationship|mối quan hệ;trust|tin tưởng;argue|cãi nhau;support|ủng hộ;partner|người yêu/đối tác;apologize|xin lỗi@so / such|so + adj; such + (a) + adj + noun.|She is {so/such/such a} kind to everyone.=Cô ấy thật tốt với mọi người.|They are {such good/so good/such a good} friends.=Họ là những người bạn rất tốt.",
      "anxious|lo lắng;proud|tự hào;disappointed|thất vọng;grateful|biết ơn;lonely|cô đơn;excited|háo hức@although / despite|although + mệnh đề; despite + danh từ/V-ing.|{Although/Despite/However} I was tired, I felt proud.=Dù mệt, tôi vẫn thấy tự hào.|{Despite/Although/Even} the rain, we were excited.=Bất chấp trời mưa, chúng tôi vẫn háo hức.",
      "tournament|giải đấu;champion|nhà vô địch;referee|trọng tài;opponent|đối thủ;medal|huy chương;fan|người hâm mộ@So sánh ngang bằng as...as|as + adj + as: bằng nhau; not as...as: không bằng.|Our team is {as strong as/as stronger as/so strong than} theirs.=Đội chúng ta mạnh ngang đội họ.|This final is not {as exciting as/as excited than/so exciting like} last year's.=Trận chung kết này không hấp dẫn bằng năm ngoái.",
      "spicy|cay;dish|món ăn;ingredient|nguyên liệu;flavor|hương vị;specialty|đặc sản;street food|đồ ăn đường phố@Bị động thì quá khứ|was/were + V3.|This dish {was invented/invented/was invent} in Hue.=Món này được sáng tạo ở Huế.|The noodles {were made/was made/made} by hand.=Mì được làm bằng tay.",
      "volunteer|tình nguyện viên;charity|từ thiện;donate|quyên góp;community|cộng đồng;organize|tổ chức;help out|giúp đỡ@Tương lai tiếp diễn will be + V-ing|Việc sẽ đang diễn ra tại một thời điểm tương lai.|This time tomorrow I {will be helping/will help be/am helping will} at the shelter.=Giờ này ngày mai tôi sẽ đang giúp ở trại.|They {will be organizing/will organizing/be will organize} the event all weekend.=Họ sẽ đang tổ chức sự kiện cả cuối tuần.",
      "memory|kỷ niệm;childhood|thời thơ ấu;remember|nhớ;nostalgic|hoài niệm;moment|khoảnh khắc;forget|quên@Câu hỏi gián tiếp|Can you tell me + từ để hỏi + S + V (không đảo ngữ).|Do you remember where {we met/did we meet/met we}?=Bạn có nhớ chúng ta gặp nhau ở đâu không?|Can you tell me when {the photo was taken/was the photo taken/taken the photo}?=Bạn có thể cho tôi biết bức ảnh chụp khi nào không?",
      "goal|mục tiêu;achieve|đạt được;ambition|hoài bão;effort|nỗ lực;succeed|thành công;challenge|thử thách@wish + quá khứ đơn|Ước điều trái với hiện tại.|I wish I {had/have/will have} more time for my dreams.=Ước gì tôi có nhiều thời gian hơn cho ước mơ.|She wishes she {could/can/will} speak three languages.=Cô ấy ước mình nói được ba thứ tiếng.",
    ],
    B2: [
      "revenue|doanh thu;profit|lợi nhuận;investor|nhà đầu tư;strategy|chiến lược;competitor|đối thủ cạnh tranh;launch|ra mắt@Câu điều kiện loại 3|If + had V3, would have V3: giả định trái với quá khứ.|If we had launched earlier, we {would have earned/would earn/had earned} more revenue.=Nếu ra mắt sớm hơn, chúng ta đã có nhiều doanh thu hơn.|If the investor {had trusted/trusted/would trust} us, the deal would have closed.=Nếu nhà đầu tư tin chúng ta, thương vụ đã thành.",
      "inflation|lạm phát;recession|suy thoái;growth|tăng trưởng;interest rate|lãi suất;unemployment|thất nghiệp;demand|nhu cầu@Câu điều kiện hỗn hợp|If + had V3, would + V: quá khứ ảnh hưởng hiện tại.|If the bank had cut interest rates, the economy {would be/would have/will be} stronger now.=Nếu ngân hàng đã giảm lãi suất, kinh tế giờ đã mạnh hơn.|If demand {had risen/rose/rises}, unemployment would be lower today.=Nếu nhu cầu đã tăng, thất nghiệp hôm nay sẽ thấp hơn.",
      "experiment|thí nghiệm;hypothesis|giả thuyết;evidence|bằng chứng;laboratory|phòng thí nghiệm;discovery|khám phá;theory|lý thuyết@Bị động với động từ khuyết thiếu|modal + be + V3.|The results {must be checked/must checked/must be check} twice.=Kết quả phải được kiểm tra hai lần.|This theory {can be tested/can tested/can be testing} in the laboratory.=Lý thuyết này có thể được kiểm chứng trong phòng thí nghiệm.",
      "patient|bệnh nhân;treatment|điều trị;surgery|phẫu thuật;symptom|triệu chứng;vaccine|vắc xin;diagnose|chẩn đoán@Mệnh đề phân từ|Rút gọn mệnh đề bằng V-ing (chủ động) hoặc V3 (bị động).|{Feeling/Felt/Feel} unwell, the patient called a doctor.=Cảm thấy không khỏe, bệnh nhân gọi bác sĩ.|{Diagnosed/Diagnosing/Diagnose} early, the disease is easy to treat.=Được chẩn đoán sớm, bệnh dễ chữa.",
      "inequality|bất bình đẳng;poverty|nghèo đói;welfare|phúc lợi;citizen|công dân;minority|thiểu số;policy|chính sách@If only / wish + quá khứ hoàn thành|Hối tiếc về quá khứ.|If only the government {had introduced/introduced/has introduced} this policy sooner.=Giá như chính phủ đưa ra chính sách này sớm hơn.|I wish we {had listened/listened/have listened} to minority voices.=Ước gì chúng ta đã lắng nghe tiếng nói thiểu số.",
      "court|tòa án;lawyer|luật sư;evidence|chứng cứ;guilty|có tội;sentence|bản án;witness|nhân chứng@Đảo ngữ với Never / Rarely|Never/Rarely + trợ động từ + S + V.|Never {have I seen/I have seen/have seen I} such strong evidence.=Chưa bao giờ tôi thấy chứng cứ mạnh như vậy.|Rarely {does a witness/a witness does/do a witness} change their story.=Hiếm khi nhân chứng thay đổi lời khai.",
      "exhibition|triển lãm;sculpture|điêu khắc;portrait|chân dung;gallery|phòng tranh;masterpiece|kiệt tác;abstract|trừu tượng@must have / can't have + V3|Suy đoán chắc chắn về quá khứ.|This portrait {must have taken/must took/must have take} years to paint.=Bức chân dung này hẳn mất nhiều năm để vẽ.|He {can't have painted/can't painted/mustn't have painted} it alone.=Anh ấy không thể tự vẽ một mình được.",
      "novel|tiểu thuyết;author|tác giả;character|nhân vật;plot|cốt truyện;poetry|thơ ca;chapter|chương@Thể nhờ bảo have something done|have + vật + V3: nhờ người khác làm.|The author {had the novel translated/had translated the novel/translated had the novel} into French.=Tác giả đã cho dịch cuốn tiểu thuyết sang tiếng Pháp.|We are {having the book printed/having printed the book/having the book print} next month.=Tháng sau chúng tôi cho in cuốn sách.",
      "behaviour|hành vi;motivation|động lực;personality|tính cách;perception|nhận thức;habit|thói quen;confidence|sự tự tin@Câu chẻ It is... that|Nhấn mạnh một thành phần trong câu.|It is motivation {that/what/which it} drives success.=Chính động lực mới thúc đẩy thành công.|It was her confidence {that/what/when} impressed me.=Chính sự tự tin của cô ấy làm tôi ấn tượng.",
      "slogan|khẩu hiệu;brand|thương hiệu;target|nhắm tới;campaign|chiến dịch;consumer|người tiêu dùng;persuade|thuyết phục@Động từ tường thuật|recommend V-ing, persuade sb to V, deny V-ing.|The ad persuaded consumers {to buy/buying/buy} the product.=Quảng cáo thuyết phục khách mua sản phẩm.|The company denied {using/to use/use} fake reviews.=Công ty phủ nhận việc dùng đánh giá giả.",
      "trade|thương mại;export|xuất khẩu;import|nhập khẩu;multinational|đa quốc gia;border|biên giới;tariff|thuế quan@Tương lai hoàn thành will have + V3|Việc sẽ hoàn tất trước một thời điểm tương lai.|By 2030, exports {will have doubled/will double have/have doubled}.=Đến năm 2030, xuất khẩu sẽ tăng gấp đôi.|By next year, the company {will have opened/will opened/will have open} ten offices abroad.=Đến năm sau, công ty sẽ mở được mười văn phòng ở nước ngoài.",
      "skyscraper|nhà chọc trời;suburb|ngoại ô;infrastructure|cơ sở hạ tầng;population|dân số;housing|nhà ở;migration|di cư@Mệnh đề quan hệ không xác định|Có dấu phẩy, thêm thông tin, không dùng that.|Hanoi, {which/that/what} has eight million people, is growing fast.=Hà Nội, nơi có tám triệu dân, đang phát triển nhanh.|My uncle, {who/that/which} moved to the suburbs, loves it there.=Chú tôi, người đã chuyển ra ngoại ô, rất thích ở đó.",
      "emission|khí thải;drought|hạn hán;flood|lũ lụt;carbon|carbon;sea level|mực nước biển;renewable|tái tạo@unless / provided that|unless = if not; provided that = với điều kiện.|Sea levels will rise {unless/if/provided} we cut emissions.=Mực nước biển sẽ dâng trừ khi chúng ta giảm khí thải.|We can succeed {provided that/unless/despite} everyone acts.=Chúng ta có thể thành công miễn là mọi người hành động.",
      "solar|năng lượng mặt trời;wind turbine|tua bin gió;fuel|nhiên liệu;electricity|điện;consumption|sự tiêu thụ;efficient|hiệu quả@so that / in order to|Chỉ mục đích.|We installed solar panels {so that/in order/so for} we could save money.=Chúng tôi lắp pin mặt trời để tiết kiệm tiền.|They switched off lights {in order to/so that/for to} reduce consumption.=Họ tắt đèn để giảm tiêu thụ.",
      "tuition|học phí;thesis|luận văn;campus|khuôn viên;professor|giáo sư;major|chuyên ngành;enrol|nhập học@Bị động khách quan It is said that|It is said/believed that... dùng để nêu ý kiến chung.|It {is said/says/is saying} that tuition will rise again.=Người ta nói học phí sẽ lại tăng.|{It is believed/It believes/It is believing} that the professor will retire.=Người ta tin rằng giáo sư sẽ nghỉ hưu.",
      "recruit|tuyển dụng;freelance|tự do;promotion|thăng chức;shortage|thiếu hụt;workforce|lực lượng lao động;flexible|linh hoạt@be used to / get used to + V-ing|Đã quen / dần quen với việc gì.|I am used to {working/work/worked} flexible hours.=Tôi đã quen làm giờ linh hoạt.|She is getting used to {being/be/been} a freelancer.=Cô ấy đang dần quen làm việc tự do.",
      "surveillance|giám sát;algorithm|thuật toán;data|dữ liệu;consent|sự đồng ý;bias|thiên kiến;hacker|tin tặc@should have + V3 (trách móc, hối tiếc)|Điều lẽ ra nên làm nhưng đã không làm.|They {should have asked/should asked/should have ask} for our consent.=Lẽ ra họ nên xin sự đồng ý của chúng ta.|The company {shouldn't have shared/shouldn't shared/should have not share} our data.=Công ty lẽ ra không nên chia sẻ dữ liệu của chúng ta.",
      "ecotourism|du lịch sinh thái;footprint|dấu chân/ảnh hưởng;wildlife|động vật hoang dã;preserve|bảo tồn;overcrowded|quá tải;heritage|di sản@whereas / while (đối lập)|Nối hai mệnh đề trái ngược.|Some tourists respect nature, {whereas/because/so} others leave rubbish.=Một số du khách tôn trọng thiên nhiên, trong khi số khác xả rác.|{While/During/Despite} the beach is overcrowded, the island is quiet.=Trong khi bãi biển quá tải, hòn đảo lại yên tĩnh.",
      "press|báo chí;editor|biên tập viên;source|nguồn tin;bias|thiên vị;coverage|việc đưa tin;fake news|tin giả@Cụm động từ|Động từ + giới từ/trạng từ mang nghĩa mới.|The editor {turned down/turned off/turned up} the story.=Biên tập viên đã từ chối bài báo.|Journalists must {look into/look after/look up to} every source.=Nhà báo phải điều tra mọi nguồn tin.",
      "argument|lập luận;counterargument|phản biện;claim|luận điểm;convincing|thuyết phục;debate|tranh luận;stance|lập trường@Từ nối moreover / however / therefore|Bổ sung, đối lập, kết luận.|The claim is weak; {moreover/however/therefore although}, it lacks evidence.=Luận điểm yếu; hơn nữa, nó thiếu bằng chứng.|The argument is convincing; {however/moreover/because}, it ignores costs.=Lập luận thuyết phục; tuy nhiên, nó bỏ qua chi phí.",
    ],
    C1: [
      "compromise|thỏa hiệp;leverage|lợi thế;concession|nhượng bộ;deadlock|bế tắc;mutual|chung, hai bên;terms|điều khoản@Đảo ngữ Should you...|Should + S + V = If + S + should: lịch sự, trang trọng.|{Should you/You should/If should you} need further concessions, let us know.=Nếu ngài cần thêm nhượng bộ, hãy cho chúng tôi biết.|{Should the talks/The talks should/Should talks the} reach a deadlock, we will pause.=Nếu đàm phán rơi vào bế tắc, chúng ta sẽ tạm dừng.",
      "vision|tầm nhìn;delegate|ủy quyền;inspire|truyền cảm hứng;accountable|chịu trách nhiệm;integrity|chính trực;empower|trao quyền@Thức giả định suggest that S + V nguyên mẫu|Sau suggest/insist/recommend that, động từ ở dạng nguyên mẫu.|I suggest that she {delegate/delegates/delegated} more tasks.=Tôi đề nghị cô ấy ủy quyền nhiều việc hơn.|The board insisted that he {be/is/was} accountable.=Hội đồng yêu cầu ông ấy phải chịu trách nhiệm.",
      "start-up|công ty khởi nghiệp;venture capital|vốn mạo hiểm;pitch|bài thuyết trình gọi vốn;scale|mở rộng quy mô;founder|nhà sáng lập;prototype|nguyên mẫu@It's high time + quá khứ đơn|Đã đến lúc phải làm gì (hơi muộn).|It's high time we {scaled/scale/will scale} up the business.=Đã đến lúc chúng ta mở rộng kinh doanh.|It's high time the founder {found/finds/finding} investors.=Đã đến lúc nhà sáng lập tìm nhà đầu tư.",
      "asset|tài sản;liability|nợ phải trả;portfolio|danh mục đầu tư;dividend|cổ tức;volatile|biến động;fiscal|tài khóa@Danh từ hóa|Chuyển động từ/tính từ thành danh từ cho văn phong trang trọng.|The {growth/grow/grew} of the portfolio was impressive.=Sự tăng trưởng của danh mục rất ấn tượng.|Market {volatility/volatile/volatilize} worries investors.=Sự biến động thị trường khiến nhà đầu tư lo ngại.",
      "methodology|phương pháp luận;peer review|bình duyệt;citation|trích dẫn;findings|kết quả nghiên cứu;sample|mẫu;abstract|tóm tắt@Ngôn ngữ rào đón|Dùng it would appear that, tends to để nói thận trọng.|It would {appear/appears/appeared} that the sample was too small.=Có vẻ như mẫu quá nhỏ.|The findings {tend to/tend/tends to} support the hypothesis.=Kết quả có xu hướng ủng hộ giả thuyết.",
      "ethics|đạo đức học;existence|sự tồn tại;reasoning|lập luận;free will|ý chí tự do;moral|thuộc đạo đức;paradox|nghịch lý@Trợ động từ nhấn mạnh do / does / did|Đặt do/does/did trước động từ để nhấn mạnh.|I {do believe/believe do/does believe} in free will.=Tôi thực sự tin vào ý chí tự do.|She {did study/studied did/did studied} ethics at Oxford.=Cô ấy quả thật đã học đạo đức học ở Oxford.",
      "empire|đế chế;dynasty|triều đại;revolution|cách mạng;colony|thuộc địa;treaty|hiệp ước;archive|văn khố@Mệnh đề phân từ hoàn thành Having + V3|Hành động xảy ra trước hành động chính.|{Having signed/Having sign/Have signed} the treaty, the empire withdrew.=Sau khi ký hiệp ước, đế chế rút quân.|{Having studied/Having study/Has studied} the archives, she rewrote the chapter.=Sau khi nghiên cứu văn khố, cô ấy viết lại chương sách.",
      "dialect|phương ngữ;syntax|cú pháp;semantics|ngữ nghĩa;bilingual|song ngữ;phonetics|ngữ âm học;idiom|thành ngữ@would rather + S + quá khứ đơn|Muốn người khác làm gì (lịch sự).|I'd rather you {spoke/speak/spoken} in the local dialect.=Tôi muốn bạn nói bằng phương ngữ địa phương hơn.|She'd rather we {didn't translate/don't translate/not translated} the idiom.=Cô ấy muốn chúng ta không dịch câu thành ngữ.",
      "diagnosis|chẩn đoán;genome|bộ gen;therapy|liệu pháp;clinical trial|thử nghiệm lâm sàng;side effect|tác dụng phụ;immune|miễn dịch@as if / as though|Như thể (giả định).|He talks as if he {were/is/be} a surgeon.=Anh ấy nói như thể mình là bác sĩ phẫu thuật.|She felt as though the therapy {had worked/has worked/works} overnight.=Cô cảm thấy như thể liệu pháp có tác dụng chỉ sau một đêm.",
      "automation|tự động hóa;neural network|mạng nơ-ron;dataset|bộ dữ liệu;transparency|minh bạch;deploy|triển khai;accuracy|độ chính xác@No sooner... than|Vừa mới... thì đã (đảo ngữ).|No sooner {had the model been/the model had been/had been the model} deployed than errors appeared.=Mô hình vừa được triển khai thì lỗi xuất hiện.|No sooner had we cleaned the dataset {than/when/then} new bugs came up.=Vừa làm sạch dữ liệu xong thì lỗi mới lại xuất hiện.",
      "embassy|đại sứ quán;ambassador|đại sứ;sanction|lệnh trừng phạt;alliance|liên minh;summit|hội nghị thượng đỉnh;bilateral|song phương@Not only... but also (đảo ngữ)|Not only + trợ động từ + S + V, but S also V.|Not only {did the summit/the summit did/did summit} succeed, but it also built trust.=Hội nghị không những thành công mà còn tạo dựng lòng tin.|Not only {is the alliance/the alliance is/are the alliance} strong, but it is also growing.=Liên minh không chỉ mạnh mà còn đang lớn mạnh.",
      "dignity|phẩm giá;freedom|tự do;equality|bình đẳng;discrimination|phân biệt đối xử;refugee|người tị nạn;advocate|người vận động@needn't have + V3|Đã làm nhưng hóa ra không cần.|We {needn't have worried/needn't worried/didn't need have worried}; the law protects refugees.=Lẽ ra chúng ta không cần lo; luật bảo vệ người tị nạn.|You {needn't have brought/needn't brought/needn't have bring} the documents.=Bạn không cần phải mang giấy tờ đâu.",
      "heritage|di sản;diversity|đa dạng;stereotype|định kiến;integration|hội nhập;identity|bản sắc;tolerance|sự khoan dung@whatever / however / whoever|Dù gì / dù thế nào / bất kỳ ai.|{However/Whatever/Whenever} different we are, we share values.=Dù khác biệt thế nào, chúng ta vẫn chung giá trị.|{Whatever/However/Wherever} your background, you are welcome.=Dù xuất thân thế nào, bạn đều được chào đón.",
      "audience|khán giả;slide|trang chiếu;engage|thu hút;rehearse|diễn tập;handout|tài liệu phát tay;pause|ngừng nghỉ@Đảo trật tự nhấn mạnh (fronting)|Đưa thành phần lên đầu câu để nhấn mạnh.|{What matters most/Most matters what/What most matters it} is engaging the audience.=Điều quan trọng nhất là thu hút khán giả.|{Difficult though it was/Though difficult it was/It difficult was}, the talk went well.=Dù khó khăn, bài nói vẫn diễn ra tốt.",
      "thesis statement|câu luận đề;coherent|mạch lạc;paragraph|đoạn văn;rebuttal|phản bác;conclusion|kết luận;evidence|dẫn chứng@Tỉnh lược và thay thế so / neither|so do I = tôi cũng vậy; neither do I = tôi cũng không.|She values coherence, and so {do/am/does} I.=Cô ấy coi trọng sự mạch lạc, tôi cũng vậy.|He didn't like the conclusion, and neither {did/do/didn't} I.=Anh ấy không thích phần kết, tôi cũng không.",
      "break the ice|phá vỡ sự ngại ngùng;a piece of cake|dễ như ăn bánh;once in a blue moon|hiếm khi;cost an arm and a leg|đắt cắt cổ;under the weather|không khỏe;on the fence|lưỡng lự@Thành ngữ cố định|Thành ngữ giữ nguyên dạng, không thay từ.|The exam was a piece of {cake/bread/pie cake}.=Bài thi dễ như ăn bánh.|I'm feeling a bit under the {weather/rain/sky} today.=Hôm nay tôi thấy hơi mệt.",
      "burnout|kiệt sức;resilience|sức bật;therapy|trị liệu;mindfulness|chánh niệm;wellbeing|sức khỏe tổng thể;cope|đương đầu@Bị động tường thuật is thought to have + V3|Diễn đạt điều người ta nghĩ về quá khứ.|Burnout {is thought to have/thinks to have/is thought having} caused the resignation.=Người ta cho rằng kiệt sức đã gây ra việc từ chức.|Mindfulness {is said to reduce/says to reduce/is said reducing} stress.=Chánh niệm được cho là giảm căng thẳng.",
      "facade|mặt tiền;blueprint|bản thiết kế;sustainable|bền vững;column|cột;skyline|đường chân trời;renovate|cải tạo@were to (giả định trang trọng)|If + S + were to + V: điều khó xảy ra.|If the city {were to/was to be/were} renovate the old district, tourism would rise.=Nếu thành phố cải tạo khu phố cổ, du lịch sẽ tăng.|{Were they to/They were to/If were they} change the blueprint, costs would soar.=Nếu họ thay đổi bản thiết kế, chi phí sẽ tăng vọt.",
      "director|đạo diễn;screenplay|kịch bản phim;cinematography|quay phim;premiere|công chiếu;sequel|phần tiếp theo;critic|nhà phê bình@Much as (nhượng bộ)|Much as + S + V = dù rất...|{Much as/As much/Much though} I admire the director, the sequel disappointed me.=Dù rất ngưỡng mộ đạo diễn, phần tiếp theo làm tôi thất vọng.|Much as critics {praised/praise it/praising} the cinematography, the plot was weak.=Dù giới phê bình khen phần quay phim, cốt truyện vẫn yếu.",
      "sustainability|tính bền vững;circular economy|kinh tế tuần hoàn;biodiversity|đa dạng sinh học;offset|bù đắp;stakeholder|bên liên quan;long-term|dài hạn@Từ nối diễn ngôn that said / on balance|Chuyển ý tinh tế trong lập luận.|The plan is costly. {That said/That saying/Saying that it}, it is long-term.=Kế hoạch tốn kém. Dù vậy, nó mang tính dài hạn.|{On balance/In balance/At balance}, stakeholders support it.=Xét tổng thể, các bên liên quan ủng hộ nó.",
    ],
    C2: [
      "rhetoric|thuật hùng biện;eloquent|hùng hồn;persuasion|sự thuyết phục;anecdote|giai thoại;oratory|thuật diễn thuyết;emphasis|sự nhấn mạnh@Câu giả chẻ What... is|What + mệnh đề + is: nhấn mạnh ý chính.|{What/That/Which} we need is honest rhetoric.=Điều chúng ta cần là lối hùng biện chân thành.|What struck me {was/were/did} her eloquence.=Điều làm tôi ấn tượng là sự hùng hồn của cô ấy.",
      "allegory|phúng dụ;narrator|người kể chuyện;motif|mô típ;irony|sự trớ trêu;canon|kinh điển;protagonist|nhân vật chính@Đảo ngữ Little did...|Little did + S + V: hoàn toàn không hề.|Little {did the protagonist know/the protagonist knew/knew the protagonist} the truth.=Nhân vật chính hoàn toàn không biết sự thật.|Little {did readers/readers did/do readers had} suspect the narrator.=Độc giả hoàn toàn không nghi ngờ người kể chuyện.",
      "ideology|hệ tư tưởng;populism|chủ nghĩa dân túy;rhetorical|mang tính tu từ;mandate|nhiệm vụ được ủy thác;polarization|phân cực;legitimacy|tính chính danh@Were it not for...|Were it not for + N = nếu không có.|{Were it not for/If it were not/Was it not for} the mandate, the reform would fail.=Nếu không có sự ủy thác, cải cách sẽ thất bại.|{Had it not been for/Had not it been for/If had not been for} polarization, the vote would have passed.=Nếu không vì phân cực, cuộc bỏ phiếu đã thông qua.",
      "monetary policy|chính sách tiền tệ;stagflation|đình lạm;deficit|thâm hụt;liquidity|thanh khoản;stimulus|kích thích kinh tế;austerity|thắt lưng buộc bụng@Be that as it may|Dù sao đi nữa (trang trọng).|The deficit is high. Be that as it {may/might/will}, stimulus is needed.=Thâm hụt cao. Dù vậy, vẫn cần kích thích kinh tế.|{Be that as it may/That be as it may/As be it may}, austerity has costs.=Dù sao đi nữa, thắt lưng buộc bụng có cái giá của nó.",
      "jurisdiction|thẩm quyền xét xử;precedent|án lệ;plaintiff|nguyên đơn;statute|đạo luật;liability|trách nhiệm pháp lý;clause|điều khoản@notwithstanding|Bất chấp (giới từ trang trọng, có thể đứng sau danh từ).|{Notwithstanding/Notwithstand/Although} the precedent, the court ruled differently.=Bất chấp án lệ, tòa đã phán quyết khác.|The clause, the objections {notwithstanding/notwithstand/despiting}, remains valid.=Điều khoản, bất chấp các phản đối, vẫn có hiệu lực.",
      "aesthetic|thẩm mỹ;sublime|siêu phàm;ornate|cầu kỳ;minimalism|chủ nghĩa tối giản;harmony|sự hài hòa;taste|gu thẩm mỹ@lest (để khỏi)|lest + S + (should) V: để tránh điều gì.|Speak softly lest you {disturb/disturbs/disturbed} the harmony.=Hãy nói khẽ để khỏi phá vỡ sự hài hòa.|She simplified the design lest it {appear/appears/appeared} ornate.=Cô đơn giản hóa thiết kế để nó khỏi trông cầu kỳ.",
      "epistemology|nhận thức luận;empirical|thực nghiệm;skepticism|chủ nghĩa hoài nghi;justification|sự biện minh;intuition|trực giác;axiom|tiên đề@albeit|albeit + tính từ/trạng từ = mặc dù.|The theory is elegant, {albeit/although it/albeit that} unproven.=Lý thuyết thanh lịch, dù chưa được chứng minh.|He accepted the axiom, albeit {reluctantly/reluctant/reluctance}.=Ông chấp nhận tiên đề, dù miễn cưỡng.",
      "stratification|phân tầng;norm|chuẩn mực;institution|thiết chế;mobility|tính di động xã hội;cohesion|sự gắn kết;marginalized|bị gạt ra lề@insofar as|Trong chừng mực mà.|The data is reliable {insofar as/in so far that/as far so} the sample is representative.=Dữ liệu đáng tin trong chừng mực mẫu mang tính đại diện.|Institutions matter insofar as they {shape/shapes/shaping} norms.=Thiết chế quan trọng ở chỗ chúng định hình chuẩn mực.",
      "hereby|bằng văn bản này;pursuant to|căn cứ theo;henceforth|kể từ nay;aforementioned|đã nêu trên;whereby|theo đó;notify|thông báo@Văn phong trang trọng hành chính|Dùng hereby, pursuant to trong văn bản pháp lý.|We {hereby/herein/hereof} notify you of the change.=Bằng văn bản này, chúng tôi thông báo thay đổi.|{Pursuant to/Pursuing to/Pursuant of} the contract, fees apply henceforth.=Căn cứ hợp đồng, phí sẽ áp dụng kể từ nay.",
      "satire|văn châm biếm;wit|sự dí dỏm;sarcasm|lời mỉa mai;parody|nhại;understatement|nói giảm;deadpan|tỉnh bơ@Nói giảm not un-...|Phủ định kép để nói giảm tinh tế.|The joke was not {unfunny/funny/unfunnily}.=Câu đùa cũng không đến nỗi tệ.|His deadpan style is not {unlike/like/dislike} classic satire.=Phong cách tỉnh bơ của anh ấy khá giống văn châm biếm kinh điển.",
      "byline|dòng tác giả;scoop|tin độc quyền;op-ed|bài xã luận;allegedly|được cho là;correspondent|phóng viên thường trú;retraction|đính chính@so + adj + as to + V|Đến mức mà.|The scoop was so explosive as {to shock/shocking/shock} the nation.=Tin độc quyền gây chấn động đến mức làm cả nước sửng sốt.|The error was so minor as {to need/needing/needed} no retraction.=Lỗi nhỏ đến mức không cần đính chính.",
      "rendering|bản dịch;fidelity|sự trung thành;nuance|sắc thái;equivalent|tương đương;untranslatable|không thể dịch;localize|bản địa hóa@Such is... that|Such is + N + that: mạnh đến mức.|Such {is/are/was it} the nuance that no equivalent exists.=Sắc thái tinh tế đến mức không có từ tương đương.|Such was her fidelity to the text {that/as/which} readers forgot it was a rendering.=Bản dịch trung thành đến mức người đọc quên đó là bản dịch.",
      "cognition|nhận thức;neuron|nơ-ron;plasticity|tính dẻo;synapse|khớp thần kinh;consciousness|ý thức;cortex|vỏ não@The + so sánh hơn, the + so sánh hơn|Càng... càng...|The more we practise, the {stronger/strongest/more strong} our synapses become.=Càng luyện tập, khớp thần kinh càng mạnh.|{The more/More/The most} the brain learns, the more plastic it stays.=Não càng học càng giữ được tính dẻo.",
      "cosmos|vũ trụ;galaxy|thiên hà;gravity|lực hấp dẫn;singularity|điểm kỳ dị;dark matter|vật chất tối;orbit|quỹ đạo@to the extent that|Đến mức / trong chừng mực.|Gravity bends light to the extent {that/which/as} stars appear displaced.=Lực hấp dẫn bẻ cong ánh sáng đến mức các ngôi sao trông như bị dịch chuyển.|We understand dark matter only to the extent {that/what/whether} we can measure it.=Ta chỉ hiểu vật chất tối trong chừng mực đo được nó.",
      "cloning|nhân bản;consent|sự đồng thuận;embryo|phôi;eugenics|thuyết ưu sinh;dilemma|tình thế khó xử;moratorium|lệnh tạm hoãn@On no account (đảo ngữ)|On no account + trợ động từ + S + V: tuyệt đối không.|On no account {should embryos/embryos should/should be embryos} be sold.=Tuyệt đối không được mua bán phôi.|On no account {will we/we will/will be} ignore consent.=Chúng tôi tuyệt đối không bỏ qua sự đồng thuận.",
      "mainstream|đại chúng;meme|meme;fandom|cộng đồng người hâm mộ;viral|lan truyền;subculture|tiểu văn hóa;zeitgeist|tinh thần thời đại@It is not until... that|Mãi đến khi... thì mới.|It was not until the meme went viral {that/when/then} brands noticed.=Mãi đến khi meme lan truyền, các thương hiệu mới để ý.|It wasn't until the 1990s {that/what/which} fandoms moved online.=Mãi đến thập niên 1990 cộng đồng fan mới lên mạng.",
      "ancestral|thuộc tổ tiên;ritual|nghi thức;modernity|tính hiện đại;craft|nghề thủ công;erode|xói mòn;revive|hồi sinh@come what may|Dù có chuyện gì xảy ra.|Come what {may/might/will}, we will keep the ritual alive.=Dù có chuyện gì, chúng tôi vẫn giữ gìn nghi thức.|The village revives its craft every year, {come what may/what may come/come may what}.=Làng hồi sinh nghề thủ công mỗi năm, bất kể điều gì.",
      "selfhood|bản ngã;belonging|cảm giác thuộc về;diaspora|cộng đồng hải ngoại;hybrid|lai;authenticity|tính chân thực;assimilate|đồng hóa@nothing if not|Cực kỳ, vô cùng.|The diaspora is nothing if not {resilient/resilience/resiliently}.=Cộng đồng hải ngoại vô cùng kiên cường.|Her identity is nothing {if not/but if/unless not} hybrid.=Bản sắc của cô ấy hết sức lai ghép.",
      "posthuman|hậu nhân loại;longevity|tuổi thọ;colonize|chiếm định cư;existential|mang tính sống còn;foresight|tầm nhìn xa;utopia|xã hội lý tưởng@Were S to + V (đảo ngữ giả định)|Were + S + to V = If + S + were to V.|{Were humanity to/Humanity were to/Was humanity to} colonize Mars, ethics would change.=Nếu nhân loại định cư sao Hỏa, đạo đức sẽ thay đổi.|{Were we to/We were to/Were to we} achieve longevity, society would transform.=Nếu đạt được trường thọ, xã hội sẽ biến đổi.",
      "articulate|diễn đạt mạch lạc;nuanced|tinh tế;idiomatic|tự nhiên như người bản xứ;register|văn phong;fluency|sự lưu loát;command|sự thông thạo@Tổng ôn: by and large / all things considered|Cụm từ tổng kết của người thông thạo.|{By and large/By large/Large by and}, her register is flawless.=Nhìn chung, văn phong của cô ấy hoàn hảo.|{All things considered/All considered things/Considering all thing}, your fluency is remarkable.=Xét mọi mặt, độ lưu loát của bạn thật đáng nể.",
    ],
  },
  topics: {
    numbers: "one|một;two|hai;three|ba;four|bốn;five|năm;ten|mười;twenty|hai mươi;hundred|một trăm",
    family:
      "mother|mẹ;father|bố;sister|chị/em gái;brother|anh/em trai;grandmother|bà;grandfather|ông;son|con trai;daughter|con gái",
    colors:
      "red|màu đỏ;blue|màu xanh dương;green|màu xanh lá;yellow|màu vàng;black|màu đen;white|màu trắng;pink|màu hồng;orange|màu cam",
    animals:
      "cat|con mèo;dog|con chó;bird|con chim;fish|con cá;rabbit|con thỏ;horse|con ngựa;elephant|con voi;monkey|con khỉ",
    weather: "sunny|nắng;rainy|mưa;windy|có gió;cloudy|nhiều mây;snow|tuyết;hot|nóng;cold|lạnh;storm|bão",
    body: "head|đầu;eye|mắt;ear|tai;nose|mũi;mouth|miệng;hand|bàn tay;leg|chân;heart|tim",
    clothes:
      "shirt|áo sơ mi;dress|váy liền;shoes|giày;hat|mũ;jacket|áo khoác;skirt|chân váy;socks|tất;trousers|quần dài",
    house:
      "kitchen|nhà bếp;bedroom|phòng ngủ;bathroom|phòng tắm;door|cửa ra vào;window|cửa sổ;table|cái bàn;chair|cái ghế;bed|cái giường",
    school:
      "teacher|giáo viên;student|học sinh;book|quyển sách;pen|cây bút;classroom|lớp học;homework|bài tập về nhà;exam|kỳ thi;library|thư viện",
    jobs: "doctor|bác sĩ;nurse|y tá;engineer|kỹ sư;cook|đầu bếp;driver|tài xế;farmer|nông dân;singer|ca sĩ;police officer|cảnh sát",
    hobbies:
      "reading|đọc sách;swimming|bơi lội;cooking|nấu ăn;dancing|nhảy múa;painting|vẽ tranh;singing|ca hát;travelling|du lịch;gaming|chơi game",
    time: "morning|buổi sáng;afternoon|buổi chiều;evening|buổi tối;today|hôm nay;tomorrow|ngày mai;yesterday|hôm qua;week|tuần;year|năm",
  },
  scenarios: [
    {
      id: "free",
      name: "Trò chuyện tự do",
      desc: "Nói về cuộc sống hằng ngày",
      greet: "Hi! I'm Miu. How are you today?",
      greetVi: "Chào bạn! Mình là Miu. Hôm nay bạn thế nào?",
    },
    {
      id: "intro",
      name: "Giới thiệu bản thân",
      desc: "Tên, công việc, sở thích, gia đình",
      greet: "Nice to meet you! Can you tell me about yourself?",
      greetVi: "Rất vui được gặp bạn! Bạn giới thiệu về mình nhé?",
    },
    {
      id: "food",
      name: "Gọi món ở nhà hàng",
      desc: "Bạn là khách, Miu là phục vụ",
      greet: "Welcome! Are you ready to order?",
      greetVi: "Xin chào quý khách! Bạn gọi món chưa?",
    },
    {
      id: "travel",
      name: "Du lịch & hỏi đường",
      desc: "Hỏi đường, mua vé, khách sạn",
      greet: "Hello! Where would you like to go today?",
      greetVi: "Xin chào! Hôm nay bạn muốn đi đâu?",
    },
    {
      id: "job",
      name: "Phỏng vấn xin việc",
      desc: "Trả lời câu hỏi nhà tuyển dụng",
      greet: "Thanks for coming. Why do you want this job?",
      greetVi: "Cảm ơn bạn đã đến. Vì sao bạn muốn làm công việc này?",
    },
    {
      id: "exam",
      name: "IELTS Speaking Part 1",
      desc: "Giám khảo hỏi từng câu ngắn",
      greet: "Let's talk about your hometown. Where are you from?",
      greetVi: "Hãy nói về quê bạn. Bạn đến từ đâu?",
    },
  ],
  fallbackReplies: [
    "That's interesting! Can you tell me more?",
    "Why do you like it?",
    "What did you do yesterday?",
    "What are your plans for the weekend?",
    "Great answer! What else would you like to talk about?",
  ],
  writingSets: [],
  exams: [
    {
      id: "ielts",
      badge: "IELTS",
      n: "IELTS Academic",
      sub: "Thi trên máy tính",
      lvl: "B2",
      look: "cbt",
      col: "#b5121b",
      lang: "en",
      real: "Đề thật: Listening 40 câu (~30 phút) · Reading 40 câu / 60 phút · Writing 2 bài / 60 phút · Speaking 11–14 phút",
      rules: [
        "Audio phần Listening chỉ phát một lần, không tạm dừng",
        "Có thể bấm số câu ở thanh dưới để chuyển câu và đánh dấu ⚑ để xem lại",
        "Hết giờ hệ thống tự nộp phần thi",
        "Không trừ điểm câu sai: hãy trả lời tất cả",
        "Chính tả phải đúng ở câu điền từ",
      ],
      secs: [
        {
          id: "L",
          n: "Listening",
          sc: "L",
          type: "listen",
          after: 60,
          ins: "Bạn sẽ nghe 4 đoạn ghi âm và trả lời câu hỏi. Mỗi đoạn chỉ phát một lần. Bạn có thời gian đọc câu hỏi trước mỗi phần.",
          parts: [
            {
              n: "Part 1",
              bn: "Listen and answer questions {a}–{b}.",
              dir: "Part 1. You will hear a telephone conversation between a receptionist and a man who wants to join a sports centre. First, you have some time to look at questions {a} to {b}.",
              prev: 8,
              blocks: [
                {
                  ins: "Questions {a}–{b}\nComplete the form below.\nWrite ONE WORD AND/OR A NUMBER for each answer.",
                  tpl: "RIVERSIDE SPORTS CENTRE\nNew member form\n\nName: Daniel [[0]]\nAddress: 14 [[1]] Road, Kingsley\nPhone: 07700 [[2]]\nMembership type: [[3]] (weekdays only)\nMain interest: [[4]] classes",
                  au: [
                    ["W", "Good morning, Riverside Sports Centre. How can I help you?"],
                    ["M", "Hi, I'd like to join the centre, please."],
                    ["W", "Of course. I'll fill in the form for you. Can I have your name?"],
                    ["M", "Yes, it's Daniel Whitford."],
                    ["W", "Could you spell your surname?"],
                    ["M", "W, H, I, T, F, O, R, D."],
                    ["W", "Thank you. And your address?"],
                    ["M", "Fourteen Lancaster Road, in Kingsley."],
                    ["W", "Is that L, A, N, C, A, S, T, E, R?"],
                    ["M", "That's right."],
                    ["W", "And a phone number?"],
                    [
                      "M",
                      "It's oh seven seven oh oh, nine five eight, two one three. Oh sorry, the last part is two three one.",
                    ],
                    [
                      "W",
                      "Nine five eight, two three one. Got it. Now, we have three types of membership: Gold, Silver and Off-Peak. Gold includes everything at any time.",
                    ],
                    ["M", "I work from home, so I can come during the day. What about Off-Peak?"],
                    ["W", "Off-Peak lets you use everything from Monday to Friday, nine till four."],
                    ["M", "That sounds perfect. I'll take that."],
                    ["W", "Great. And what are you most interested in?"],
                    ["M", "I used to swim a lot, but now I would really like to try the yoga classes."],
                    ["W", "Lovely, I'll put yoga."],
                  ],
                  qs: [
                    {
                      t: "gap",
                      a: ["whitford"],
                    },
                    {
                      t: "gap",
                      a: ["lancaster"],
                    },
                    {
                      t: "gap",
                      a: ["958231", "958 231"],
                    },
                    {
                      t: "gap",
                      a: ["off-peak", "off peak", "offpeak"],
                    },
                    {
                      t: "gap",
                      a: ["yoga"],
                    },
                  ],
                },
              ],
            },
            {
              n: "Part 2",
              bn: "Listen and answer questions {a}–{b}.",
              dir: "Part 2. You will hear a guide talking to visitors at a city museum. First, you have some time to look at questions {a} to {b}.",
              prev: 8,
              blocks: [
                {
                  ins: "Questions {a}–{b}\nLabel the plan below.\nWrite the correct letter, A–H, next to questions {a}–{b}.",
                  svg: "museum",
                  ol: ["A", "B", "C", "D", "E", "F", "G", "H"],
                  opts: ["A", "B", "C", "D", "E", "F", "G", "H"],
                  au: [
                    [
                      "N",
                      "Welcome to the City Museum. We're standing in the main entrance hall, at the bottom of your plan. As you walk in, the room immediately on your left is the cloakroom, where you can leave your coats and bags. The room on your right is the gift shop, so you can pick up souvenirs on your way out. Straight ahead of you, in the large room in the centre of the building, is our most popular exhibition, the Dinosaur Hall. On the left side of the building is the children's area, and on the right side you'll find our temporary exhibition. The café is at the far end of the building, in the top left-hand corner, with a lovely view of the garden. If you need the lift, it's right next to the café, at the top in the middle. And the toilets are in the top right-hand corner.",
                    ],
                  ],
                  qs: [
                    {
                      t: "sel",
                      q: "Café",
                      a: 5,
                    },
                    {
                      t: "sel",
                      q: "Gift shop",
                      a: 1,
                    },
                    {
                      t: "sel",
                      q: "Dinosaur Hall",
                      a: 3,
                    },
                    {
                      t: "sel",
                      q: "Lift",
                      a: 6,
                    },
                  ],
                },
              ],
            },
            {
              n: "Part 3",
              bn: "Listen and answer questions {a}–{b}.",
              dir: "Part 3. You will hear two students, Anna and Tom, discussing a research project. First, you have some time to look at questions {a} to {b}.",
              prev: 8,
              blocks: [
                {
                  ins: "Questions {a}–{b}\nChoose the correct letter, A, B or C.",
                  au: [
                    ["W", "Tom, have you decided on the topic for our research project yet?"],
                    ["M", "I was thinking about food waste in the university canteen. What do you think?"],
                    ["W", "I like it. But we can't just count the food people throw away. That would take weeks."],
                    ["M", "True. Maybe we should do a questionnaire instead, and ask students why they leave food."],
                    ["W", "Good idea. And we could interview the canteen manager as well, to get the other side."],
                    ["M", "Yes. When's the deadline again? I thought it was the end of May."],
                    ["W", "No, the tutor moved it forward. It is now the twentieth of April."],
                    ["M", "Oh, that's earlier than I expected. Then we should send out the questionnaire next week."],
                    ["W", "Agreed. Which part will you do?"],
                    ["M", "I'm better with numbers, so I'll analyse the data. Could you write the introduction?"],
                    ["W", "Sure, I'll write the introduction and the literature review."],
                  ],
                  qs: [
                    {
                      t: "mc",
                      q: "What topic have the students chosen?",
                      o: ["recycling on campus", "food waste in the canteen", "healthy eating habits"],
                      a: 1,
                      x: 'Tom: "food waste in the university canteen".',
                    },
                    {
                      t: "mc",
                      q: "How will they collect most of their data?",
                      o: ["by weighing the waste", "by observing students", "through a questionnaire"],
                      a: 2,
                      x: "Đếm rác mất nhiều tuần → chuyển sang questionnaire.",
                    },
                    {
                      t: "mc",
                      q: "When is the project due?",
                      o: ["20 April", "30 April", "31 May"],
                      a: 0,
                      x: '"the tutor moved it forward… the twentieth of April". "End of May" là bẫy.',
                    },
                    {
                      t: "mc",
                      q: "What will Tom be responsible for?",
                      o: ["the introduction", "analysing the data", "interviewing the manager"],
                      a: 1,
                      x: '"I\'ll analyse the data".',
                    },
                  ],
                },
              ],
            },
            {
              n: "Part 4",
              bn: "Listen and answer questions {a}–{b}.",
              dir: "Part 4. You will hear part of a lecture about urban beekeeping. First, you have some time to look at questions {a} to {b}.",
              prev: 8,
              blocks: [
                {
                  ins: "Questions {a}–{b}\nComplete the notes below.\nWrite ONE WORD ONLY for each answer.",
                  tpl: "URBAN BEEKEEPING\n• Bees find a greater variety of [[0]] in city parks and gardens.\n• Cities are warmer, so bees stay active for longer each year.\n• Most city hives are kept on [[1]].\n• Keeping too many hives close together can spread [[2]].\n• Cities should plant more [[3]], which provide a lot of food.",
                  au: [
                    [
                      "N",
                      "Good morning. Today I'm going to talk about urban beekeeping, which has grown rapidly in many cities over the past decade. Surprisingly, bees often do better in cities than in the countryside. One reason is that city parks and gardens offer a wide variety of flowers, whereas modern farms often grow just one crop. Another is temperature: cities are usually a few degrees warmer, so bees can stay active for longer each year. However, there are problems. The biggest one is space. In crowded cities, most hives are placed on roofs, which can be windy and difficult to reach. There is also the risk of disease spreading when too many hives are kept close together. Experts therefore recommend that new beekeepers take a course before they start, and that cities plant more trees, because a single tree can provide as much food as a whole field of flowers.",
                    ],
                  ],
                  qs: [
                    {
                      t: "gap",
                      a: ["flowers"],
                    },
                    {
                      t: "gap",
                      a: ["roofs", "roof"],
                    },
                    {
                      t: "gap",
                      a: ["disease", "diseases"],
                    },
                    {
                      t: "gap",
                      a: ["trees"],
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          id: "R",
          n: "Reading",
          sc: "R",
          type: "read",
          time: 1200,
          ins: 'Có 2 bài đọc (đề thật có 3). Bài đọc ở bên trái, câu hỏi ở bên phải. Trên điện thoại, chuyển giữa "Bài đọc" và "Câu hỏi".',
          parts: [
            {
              n: "Part 1",
              bn: "Read the text and answer questions {a}–{b}.",
              passage: {
                t: "The Rise of the Bicycle",
                p: [
                  "The first bicycle-like machine appeared in Germany in 1817. Invented by Karl von Drais, it had two wheels but no pedals; riders pushed themselves along with their feet. Although it attracted attention, it was expensive and was soon banned from pavements in several cities because it was considered dangerous to pedestrians.",
                  'Pedals were added in France in the 1860s, attached directly to the front wheel. To travel faster, manufacturers made the front wheel larger and larger, which led to the famous "high-wheeler" of the 1870s. These machines were fast but difficult to get on, and falls were common.',
                  'The real breakthrough came in 1885, when John Kemp Starley produced the "safety bicycle" in England. It had two wheels of equal size and a chain that drove the back wheel. Combined with the air-filled tyre, developed a few years later, the safety bicycle was comfortable and easy to ride, and sales rose dramatically.',
                  "The bicycle had important social effects. It gave ordinary people cheap and independent transport, and it was especially significant for women, many of whom began to wear more practical clothing in order to ride. Some historians even argue that the bicycle helped to change attitudes towards women's freedom.",
                  "Today, bicycles are being rediscovered as a solution to urban problems. Many cities are building separate cycle lanes, and bike-sharing schemes now operate in hundreds of cities around the world.",
                ],
              },
              blocks: [
                {
                  ins: "Questions {a}–{b}\nDo the following statements agree with the information given in the text?\nTRUE if the statement agrees with the information\nFALSE if the statement contradicts the information\nNOT GIVEN if there is no information on this",
                  qs: [
                    {
                      t: "tfng",
                      q: "The machine invented by Karl von Drais had pedals.",
                      a: 1,
                      x: '"it had two wheels but no pedals".',
                    },
                    {
                      t: "tfng",
                      q: "Drais's machine was not allowed on pavements in some cities.",
                      a: 0,
                      x: '"banned from pavements in several cities".',
                    },
                    {
                      t: "tfng",
                      q: "The high-wheeler was popular mainly with older riders.",
                      a: 2,
                      x: "Bài không nói ai thích dùng high-wheeler.",
                    },
                    {
                      t: "tfng",
                      q: "Starley's safety bicycle had wheels of the same size.",
                      a: 0,
                      x: '"two wheels of equal size".',
                    },
                    {
                      t: "tfng",
                      q: "The air-filled tyre was invented before the safety bicycle.",
                      a: 1,
                      x: 'Lốp hơi "developed a few years later" (sau 1885).',
                    },
                  ],
                },
                {
                  ins: "Questions {a}–{b}\nComplete the sentences below.\nChoose NO MORE THAN TWO WORDS from the text for each answer.",
                  tpl: "Many women started wearing more [[0]] clothing so that they could cycle.\nMany cities are now building separate [[1]] for cyclists.",
                  qs: [
                    {
                      t: "gap",
                      a: ["practical"],
                    },
                    {
                      t: "gap",
                      a: ["cycle lanes"],
                    },
                  ],
                },
              ],
            },
            {
              n: "Part 2",
              bn: "Read the text and answer questions {a}–{b}.",
              passage: {
                t: "Why We Sleep",
                lab: 1,
                p: [
                  "Humans spend about a third of their lives asleep, yet for centuries scientists could not explain why. Sleep was often seen simply as a period of rest, when the body and brain switched off.",
                  "This view changed in the 1950s, when researchers using new equipment discovered that the brain is highly active during certain stages of sleep. In particular, they identified rapid eye movement (REM) sleep, during which most dreaming occurs.",
                  "Since then, many studies have shown a close link between sleep and memory. In one experiment, students who slept after learning a list of words remembered significantly more of them the next day than students who stayed awake. It seems that during sleep the brain replays and strengthens new information.",
                  "Lack of sleep, on the other hand, has serious consequences. Even one night without sleep can reduce concentration and slow reaction times to the level of someone who has drunk alcohol. Over longer periods, poor sleep is associated with heart disease, weight gain and depression.",
                  "Despite this evidence, average sleep time has fallen in many countries. Experts blame long working hours and, increasingly, the use of phones and tablets late at night, as the light from screens can delay the release of sleep hormones. They recommend switching off devices at least an hour before bed.",
                ],
              },
              blocks: [
                {
                  ins: "Questions {a}–{b}\nThe text has five paragraphs, A–E.\nChoose the correct heading for paragraphs B–E from the list of headings below.\nExample: Paragraph A — vii",
                  optsT: "List of Headings",
                  ol: ["i", "ii", "iii", "iv", "v", "vi", "vii"],
                  opts: [
                    "The dangers of not sleeping enough",
                    "A discovery about brain activity",
                    "Modern habits that reduce sleep",
                    "How sleep helps us learn",
                    "The history of dream research",
                    "Ways to fall asleep faster",
                    "An old belief about sleep",
                  ],
                  qs: [
                    {
                      t: "sel",
                      q: "Paragraph B",
                      a: 1,
                    },
                    {
                      t: "sel",
                      q: "Paragraph C",
                      a: 3,
                    },
                    {
                      t: "sel",
                      q: "Paragraph D",
                      a: 0,
                    },
                    {
                      t: "sel",
                      q: "Paragraph E",
                      a: 2,
                    },
                  ],
                },
                {
                  ins: "Questions {a}–{b}\nChoose the correct letter, A, B, C or D.",
                  qs: [
                    {
                      t: "mc",
                      q: "In the experiment described in paragraph C, the students who slept after learning",
                      o: [
                        "forgot the words more quickly.",
                        "remembered more of the words.",
                        "learned the words faster.",
                        "dreamed about the words.",
                      ],
                      a: 1,
                      x: '"remembered significantly more of them".',
                    },
                    {
                      t: "mc",
                      q: "Why do experts recommend turning off devices before bed?",
                      o: [
                        "Screens use too much electricity.",
                        "Phone calls wake people up.",
                        "Screen light can delay sleep hormones.",
                        "People work too late.",
                      ],
                      a: 2,
                      x: '"light from screens can delay the release of sleep hormones".',
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          id: "W",
          n: "Writing",
          sc: "W",
          type: "write",
          time: 3600,
          ins: "2 bài viết, tổng 60 phút (đúng như đề thật). Nên dành khoảng 20 phút cho Task 1 và 40 phút cho Task 2. AI giám khảo chấm theo 4 tiêu chí sau khi nộp.",
          parts: [
            {
              n: "Task 1",
              bn: "You should spend about 20 minutes on this task. Write at least 150 words.",
              w: {
                min: 150,
                chart: {
                  t: "Households with internet access (%)",
                  y: ["2000", "2010", "2020"],
                  s: [
                    ["Japan", [34, 78, 93]],
                    ["Brazil", [10, 27, 71]],
                    ["Vietnam", [3, 17, 70]],
                  ],
                },
                p: "The chart below shows the percentage of households with internet access in three countries in 2000, 2010 and 2020 (illustrative data).\n\nSummarise the information by selecting and reporting the main features, and make comparisons where relevant.",
                model:
                  "The bar chart compares the proportion of homes with internet access in Japan, Brazil and Vietnam at three points between 2000 and 2020.\n\nOverall, access rose sharply in all three countries, and although Japan led throughout, the gap between the countries narrowed considerably by 2020.\n\nIn 2000, about a third of Japanese households (34%) were online, whereas the figures for Brazil and Vietnam were only 10% and 3% respectively. Over the following decade, Japan more than doubled its share to 78%, while Brazil and Vietnam grew more slowly, reaching 27% and 17%.\n\nThe most dramatic changes came between 2010 and 2020. Vietnam's figure quadrupled to 70%, and Brazil's rose to a similar level of 71%. Japan, by contrast, increased by a more modest 15 percentage points, reaching 93%, the highest rate in the chart.\n\nIn short, while internet access was once concentrated in the more developed economy, the two developing countries had almost caught up by the end of the period.",
              },
            },
            {
              n: "Task 2",
              bn: "You should spend about 40 minutes on this task. Write at least 250 words.",
              w: {
                min: 250,
                p: "Write about the following topic:\n\nIn many cities, more and more people are choosing to work from home rather than in an office.\n\nDo the advantages of this trend outweigh the disadvantages?\n\nGive reasons for your answer and include any relevant examples from your own knowledge or experience.",
                model:
                  "Over the past few years, working from home has changed from a rare privilege into a normal arrangement for millions of employees. Although this trend has some drawbacks, I believe its benefits are greater.\n\nThe most obvious advantage is time. Commuting in large cities can take two hours a day, and removing it gives workers more time for rest, family and exercise. This often leads to better health and higher productivity. In addition, companies can save a great deal of money on office space and electricity, while cities benefit from fewer cars on the road and cleaner air.\n\nHowever, remote work is not without problems. Many people feel isolated when they rarely meet colleagues in person, and young employees in particular may miss the informal learning that happens in an office. There is also a risk that the boundary between work and private life disappears, so that people answer emails late into the night.\n\nIn my view, these disadvantages can largely be managed. Companies can organise regular team days in the office so that staff build relationships, and they can set clear rules about working hours. Employees, for their part, can create a separate workspace at home and switch off devices at a fixed time. By contrast, the advantages, such as time saved and reduced pollution, are difficult to achieve in any other way.\n\nIn conclusion, although working from home can cause loneliness and longer hours, these problems have practical solutions, and I therefore believe that the advantages of the trend outweigh its disadvantages.",
              },
            },
          ],
        },
        {
          id: "S",
          n: "Speaking",
          sc: "S",
          type: "speak",
          ins: "Giám khảo hỏi bằng giọng nói. Trả lời bằng micro (nếu thiết bị cho phép) hoặc gõ câu trả lời. Part 2 có 1 phút chuẩn bị và tối đa 2 phút nói.",
          sp: [
            {
              part: 1,
              t: "Good afternoon. My name is Miu and I'll be your examiner. Let's talk about where you live. Do you live in a house or an apartment?",
            },
            {
              part: 1,
              t: "What do you like most about the area where you live?",
            },
            {
              part: 1,
              t: "Now let's talk about mornings. Are you a morning person?",
            },
            {
              part: 1,
              t: "What do you usually have for breakfast?",
            },
            {
              part: 2,
              t: "Now I'm going to give you a topic and I'd like you to talk about it for one to two minutes. Before you talk, you'll have one minute to think about what you're going to say. You can make some notes if you wish.",
              cue: {
                h: "Describe a skill you would like to learn.",
                b: [
                  "what the skill is",
                  "why you want to learn it",
                  "how you would learn it",
                  "and explain how this skill would help you in the future.",
                ],
              },
            },
            {
              part: 3,
              t: "We've been talking about a skill you'd like to learn. Now I'd like to ask you some more general questions. Which skills do you think are most important for young people today?",
            },
            {
              part: 3,
              t: "Is it better to learn a new skill from a teacher or by yourself online?",
            },
            {
              part: 3,
              t: "Do you think schools should teach more practical skills? Why or why not?",
            },
          ],
        },
      ],
    },
    {
      id: "toeic",
      badge: "TOEIC",
      n: "TOEIC Listening & Reading",
      sub: "Đề giấy + phiếu tô đáp án",
      lvl: "B1",
      look: "paper",
      sheet: "toeic",
      col: "#0a5bd8",
      lang: "en",
      numCont: 1,
      real: "Đề thật: 200 câu / 120 phút (Listening 100 câu ~45 phút · Reading 100 câu / 75 phút)",
      rules: [
        "Phần Listening phát liên tục từ Part 1 đến Part 4, không dừng, không nghe lại",
        "Câu trả lời của Part 1–2 không in trong đề: chỉ nghe",
        "Tô đáp án vào phiếu trả lời (Answer Sheet)",
        "Reading: tự quản lý thời gian, có thể làm theo thứ tự tùy ý",
      ],
      secs: [
        {
          id: "LC",
          n: "Listening",
          sc: "L",
          type: "listen",
          after: 0,
          ins: "4 phần: Photographs, Question–Response, Conversations, Talks. Audio phát liên tục.",
          parts: [
            {
              n: "Part 1",
              h: "PART 1 · Photographs",
              dir: "Listening test. Part 1. In this part, you will see a picture in your test book and hear four statements about it. Choose the statement that best describes the picture. The statements are spoken only once and are not printed in your test book.",
              ins: "Directions: Look at the picture. You will hear four statements. Choose the one that best describes the picture and mark (A), (B), (C) or (D) on your answer sheet. The statements are not printed.",
              blocks: [
                {
                  qs: [
                    {
                      t: "spk",
                      svg: "office",
                      o: [
                        "She's typing on a laptop.",
                        "She's opening a window.",
                        "She's watering a plant.",
                        "She's putting on a jacket.",
                      ],
                      a: 0,
                    },
                    {
                      t: "spk",
                      svg: "bikes",
                      o: [
                        "A man is riding a bicycle.",
                        "Some bicycles are parked in a row.",
                        "The street is being repaired.",
                        "Bicycles are being loaded onto a truck.",
                      ],
                      a: 1,
                    },
                  ],
                },
              ],
            },
            {
              n: "Part 2",
              h: "PART 2 · Question–Response",
              dir: "Part 2. In this part, you will hear a question or statement and three responses. Choose the best response. They are spoken only once and are not printed in your test book.",
              ins: "Directions: You will hear a question or statement and three responses. Mark the best response (A), (B) or (C) on your answer sheet.",
              blocks: [
                {
                  qs: [
                    {
                      t: "spk",
                      au: [["W", "Where should I put these boxes?"]],
                      o: ["In the storage room, please.", "Yes, I bought them yesterday.", "About ten kilograms."],
                      a: 0,
                    },
                    {
                      t: "spk",
                      au: [["M", "Who's leading the training session tomorrow?"]],
                      o: ["At nine o'clock.", "Ms. Patel from Human Resources.", "In conference room B."],
                      a: 1,
                    },
                    {
                      t: "spk",
                      au: [["W", "Why was the flight delayed?"]],
                      o: ["Because of the bad weather.", "Gate twelve.", "It's a two-hour flight."],
                      a: 0,
                    },
                    {
                      t: "spk",
                      au: [["M", "Would you like me to email you the report, or will you pick it up?"]],
                      o: ["Please email it to me.", "Yes, it was a good report.", "He picked a new office."],
                      a: 0,
                    },
                  ],
                },
              ],
            },
            {
              n: "Part 3",
              h: "PART 3 · Conversations",
              dir: "Part 3. In this part, you will hear a conversation between two people. You will be asked three questions about what the speakers say. The questions and answer choices are printed in your test book.",
              ins: "Directions: You will hear a conversation. Answer the three questions printed below and mark your answers on the answer sheet.",
              blocks: [
                {
                  ask: 1,
                  au: [
                    [
                      "W",
                      "Hi, I'm calling about the apartment on Maple Street that's advertised online. Is it still available?",
                    ],
                    [
                      "M",
                      "Yes, it is. It's a two-bedroom unit on the third floor, and it's available from the first of next month.",
                    ],
                    ["W", "Great. Does the rent include parking? I'll be driving to work."],
                    ["M", "Parking is an extra forty dollars a month, but there's a space right behind the building."],
                    ["W", "That's fine. Could I come and see it this Saturday?"],
                    ["M", "Sure. I'll meet you there at ten. Just ring the bell at the front entrance."],
                  ],
                  qs: [
                    {
                      t: "mc",
                      q: "What is the purpose of the call?",
                      o: [
                        "To report a problem",
                        "To ask about an apartment",
                        "To pay the rent",
                        "To cancel an appointment",
                      ],
                      a: 1,
                    },
                    {
                      t: "mc",
                      q: "What does the woman ask about?",
                      o: ["Pets", "Public transport", "Parking", "Furniture"],
                      a: 2,
                    },
                    {
                      t: "mc",
                      q: "What will the speakers do on Saturday?",
                      o: ["Sign a contract", "Move furniture", "Meet at the building", "Call a real estate agent"],
                      a: 2,
                    },
                  ],
                },
              ],
            },
            {
              n: "Part 4",
              h: "PART 4 · Talks",
              dir: "Part 4. In this part, you will hear a talk given by a single speaker. You will be asked three questions about what the speaker says. The questions and answer choices are printed in your test book.",
              ins: "Directions: You will hear a short talk. Answer the three questions printed below.",
              blocks: [
                {
                  ask: 1,
                  au: [
                    [
                      "N",
                      "Good afternoon, shoppers. This is an announcement for customers at Greenfield Supermarket. Our store will be closing early today, at six p.m., so that our staff can install new checkout machines. We will reopen at the usual time tomorrow morning, eight a.m. To thank you for your patience, all customers will receive ten percent off fresh fruit and vegetables tomorrow. Thank you for shopping with us.",
                    ],
                  ],
                  qs: [
                    {
                      t: "mc",
                      q: "Where is the announcement being made?",
                      o: ["At a bank", "At a supermarket", "At an airport", "At a restaurant"],
                      a: 1,
                    },
                    {
                      t: "mc",
                      q: "Why will the store close early?",
                      o: [
                        "For a staff meeting",
                        "For a public holiday",
                        "To install new machines",
                        "Because of a power cut",
                      ],
                      a: 2,
                    },
                    {
                      t: "mc",
                      q: "What will customers receive tomorrow?",
                      o: ["A free shopping bag", "A discount on fresh produce", "A gift card", "Free parking"],
                      a: 1,
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          id: "RC",
          n: "Reading",
          sc: "R",
          type: "read",
          time: 660,
          ins: "Part 5: hoàn thành câu · Part 6: hoàn thành đoạn văn · Part 7: đọc hiểu.",
          parts: [
            {
              n: "Part 5",
              h: "PART 5 · Incomplete Sentences",
              ins: "Directions: A word or phrase is missing in each sentence. Select the best answer to complete the sentence.",
              blocks: [
                {
                  qs: [
                    {
                      t: "mc",
                      q: "All employees must ------- their ID badges at all times.",
                      o: ["wear", "wearing", "wore", "to wear"],
                      a: 0,
                      x: "Sau must + V nguyên mẫu.",
                    },
                    {
                      t: "mc",
                      q: "The new software is ------- easier to use than the old version.",
                      o: ["much", "very", "more", "many"],
                      a: 0,
                      x: "much + so sánh hơn (easier).",
                    },
                    {
                      t: "mc",
                      q: "Please submit your expense report ------- Friday.",
                      o: ["by", "until", "since", "during"],
                      a: 0,
                      x: "by + thời hạn (hạn chót).",
                    },
                    {
                      t: "mc",
                      q: "Mr. Chen was promoted because of his ------- to the company.",
                      o: ["dedicate", "dedicated", "dedication", "dedicating"],
                      a: 2,
                      x: "Sau tính từ sở hữu his cần danh từ.",
                    },
                    {
                      t: "mc",
                      q: "Neither the manager ------- her assistant was available for comment.",
                      o: ["nor", "or", "and", "but"],
                      a: 0,
                      x: "Neither … nor.",
                    },
                  ],
                },
              ],
            },
            {
              n: "Part 6",
              h: "PART 6 · Text Completion",
              ins: "Directions: Read the text. A word, phrase or sentence is missing in parts of the text. Select the best answer to complete the text.",
              blocks: [
                {
                  ctx: "To: All staff\nFrom: Facilities Department\nSubject: Elevator maintenance\n\nPlease be aware that the elevators in the east wing will be out of service ---(18)--- Monday, March 3, to Wednesday, March 5. During this time, staff are asked to use the elevators in the west wing ---(19)--- the stairs. ---(20)--- We apologize for any inconvenience this may ---(21)---.",
                  ctxNum: 1,
                  qs: [
                    {
                      t: "mc",
                      q: "",
                      o: ["from", "at", "on", "in"],
                      a: 0,
                      x: "from … to …",
                    },
                    {
                      t: "mc",
                      q: "",
                      o: ["but", "or", "so", "yet"],
                      a: 1,
                      x: "dùng thang máy cánh tây HOẶC cầu thang.",
                    },
                    {
                      t: "mc",
                      q: "",
                      o: [
                        "The new cafeteria menu is attached.",
                        "Visitors with mobility needs can request assistance at the front desk.",
                        "The meeting has been cancelled.",
                        "Please return your keys by Friday.",
                      ],
                      a: 1,
                      x: "Câu nối ý về người khó di chuyển khi thang máy hỏng.",
                    },
                    {
                      t: "mc",
                      q: "",
                      o: ["cause", "causes", "causing", "caused"],
                      a: 0,
                      x: "may + V nguyên mẫu.",
                    },
                  ],
                },
              ],
            },
            {
              n: "Part 7",
              h: "PART 7 · Reading Comprehension",
              ins: "Directions: Read the texts. Each text is followed by several questions. Select the best answer for each question.",
              blocks: [
                {
                  ctx: "SUNRISE BAKERY — NOW HIRING!\n\nWe are looking for a part-time sales assistant to work weekends (Saturday and Sunday, 7 a.m.–1 p.m.). No experience is necessary; full training will be provided. Applicants must be friendly and able to work in a fast-paced environment.\n\nStaff receive a free lunch and a 20% discount on all products.\n\nTo apply, send your résumé to jobs@sunrisebakery.example by April 15.",
                  ctxH: "Questions {a}–{b} refer to the following advertisement.",
                  qs: [
                    {
                      t: "mc",
                      q: "What is being advertised?",
                      o: ["A cooking class", "A job opening", "A new bakery location", "A product sale"],
                      a: 1,
                    },
                    {
                      t: "mc",
                      q: "What is NOT mentioned as a benefit?",
                      o: ["A free lunch", "Training", "A discount", "Paid vacation"],
                      a: 3,
                    },
                    {
                      t: "mc",
                      q: "By when should applications be sent?",
                      o: ["April 1", "April 15", "This weekend", "7 a.m. on Saturday"],
                      a: 1,
                    },
                  ],
                },
                {
                  ctx: "Dear Ms. Rivera,\n\nThank you for your order (#4471) of 30 office chairs. Unfortunately, the model you selected, the ErgoPlus 200, is temporarily out of stock. We expect new stock on May 10.\n\nAlternatively, we can offer you the ErgoPlus 300, a newer model, at the same price, and deliver it within three days. Please let us know your preference by replying to this e-mail.\n\nSincerely,\nMark Olsen\nCustomer Service, Officeline Supplies",
                  ctxH: "Questions {a}–{b} refer to the following e-mail.",
                  qs: [
                    {
                      t: "mc",
                      q: "Why did Mr. Olsen write the e-mail?",
                      o: [
                        "To confirm a delivery date",
                        "To report that an item is unavailable",
                        "To request a payment",
                        "To advertise a sale",
                      ],
                      a: 1,
                    },
                    {
                      t: "mc",
                      q: "What does Mr. Olsen offer?",
                      o: [
                        "A full refund",
                        "Free delivery for a year",
                        "A newer model at no extra cost",
                        "A 10% discount",
                      ],
                      a: 2,
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
}

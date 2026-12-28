/**
 * Luật của Shop, ví CatXu và sự kiện (prototype: vStore, SH_EV trong 111-cua-hang.js; PRC trong 091-bang-gia.js;
 * TET trong 120-tet.js). Giá là giá prototype ghi "đồng bộ với Admin Panel"; khi có BE thì lấy từ API.
 * Không có: gói Plus, bảng giá, rương xem quảng cáo, mã khuyến mãi (cần BE thanh toán / quảng cáo).
 */
export const SHOP_RULES = Object.freeze({
  /** Băng giữ chuỗi: 50 cá, trang bị tối đa 2. Mỗi ngày bỏ lỡ dùng 1 băng. */
  freeze: Object.freeze({ price: 50, max: 2 }),
  /** Rương theo giờ học: học một bài trong khung giờ thì mở được rương, nhận 10–25 cá. */
  chests: Object.freeze({
    am: Object.freeze({ from: 6, to: 12, color: "#ff8a5c" }),
    pm: Object.freeze({ from: 18, to: 24, color: "#5b7cfa" }),
    min: 10,
    max: 25,
  }),
  /** Hồi Tim bằng cá: 5 cá một Tim, hồi đầy tối đa 20 cá. Tim cũng tự hồi đầy khi sang ngày mới. */
  hearts: Object.freeze({ one: 5, full: 20 }),
  /** Đổi CatXu lấy cá, một chiều. `limit`: số lượt mỗi ngày (0 = không giới hạn). */
  packs: Object.freeze([
    Object.freeze({ id: "fish10", fish: 10, price: 2000, limit: 0 }),
    Object.freeze({ id: "fish50", fish: 50, price: 9000, limit: 0 }),
    Object.freeze({ id: "fish120", fish: 120, price: 20000, limit: 3 }),
  ]),
})

/** Sự kiện Tết Đinh Mùi 2027: tranh ghép 9 mảnh trong Shop, bao lì xì mỗi ngày học, hiệu ứng ở Home. */
export const TET_EVENT = Object.freeze({
  day: "2027-02-06",
  end: "2027-02-20",
  pieces: 9,
  piece: 30,
  pack5: 120,
  lixi: Object.freeze([8, 10, 12, 15, 20, 26]),
})

/** Mục tiêu mỗi ngày (CFG.goalXp): số phút → XP cần đạt. */
export const DAILY_GOALS = Object.freeze({ 5: 20, 10: 40, 20: 80 })
/** Số phút mặc định: 40 XP, mức quickstart của server đặt cho hồ sơ mới. */
export const DEFAULT_DAILY_MINUTES = 10

import React, { useState } from "react";
import { ShieldCheck, ArrowRight, Loader2, AlertTriangle } from "lucide-react";
import { computeSplitTender, resolveWalletPromoLots } from "../../utils/billingMath";
import {
  formatPresentmentAmount,
  getDefaultCurrencyForProvider,
  isPresentmentCurrencyStale,
} from "../../utils/fxFormatting";

const LOCALE_TAGS = {
  vi: "vi-VN",
  en: "en-US",
  ja: "ja-JP",
  zh: "zh-CN",
};

const getLocalizedInterval = (interval, lang) => {
  const isMonthly = String(interval || "")
    .toLowerCase()
    .includes("month");
  if (lang === "vi") {
    return isMonthly ? "1 tháng" : "1 năm";
  } else if (lang === "zh") {
    return isMonthly ? "1 个月" : "1 年";
  } else if (lang === "ja") {
    return isMonthly ? "1か月" : "1年";
  } else {
    return isMonthly ? "1 month" : "1 year";
  }
};

const hexToRgbA = (hex, alpha = 0.15) => {
  if (!hex || typeof hex !== "string") return `rgba(255, 255, 255, ${alpha})`;
  let c = hex.replace("#", "");
  if (c.length === 3) {
    c = c
      .split("")
      .map((x) => x + x)
      .join("");
  }
  if (c.length !== 6) return `rgba(255, 255, 255, ${alpha})`;
  const r = parseInt(c.substring(0, 2), 16);
  const g = parseInt(c.substring(2, 4), 16);
  const b = parseInt(c.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const PaymentSummaryBox = ({
  t,
  language = "vi",
  plan = {},
  wallet = null,
  useWallet = false,
  selectedProvider = "PayOS",
  selectedCurrency,
  fxRates = [],
  isProcessing,
  onSubmit,
  children,
}) => {
  const [agreed, setAgreed] = useState(false);

  const locale = LOCALE_TAGS[language] || LOCALE_TAGS.vi;
  const formatVnd = (amount) =>
    `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.max(0, Math.round(Number(amount || 0))))}₫`;

  const cardColor = plan.brandColor || "#7C3AED";
  const orderVnd = Math.max(0, Number(plan.price || 0));
  const walletFrozen = wallet?.isFrozen === true;
  const applyWallet = Boolean(useWallet) && !walletFrozen;
  const promoLots = resolveWalletPromoLots(wallet);
  const paidVnd = Math.max(0, Number(wallet?.paidBalanceVnd || 0));
  const splitTender = computeSplitTender(orderVnd, promoLots, paidVnd, applyWallet, false);
  const walletUsedTotal = splitTender.promoUsedVnd + splitTender.paidUsedVnd;

  const gatewayT = t?.billing?.gatewaySelector || {};
  const walletT = t?.billing?.wallet || {};
  const payosT = t?.billing?.payos || {};

  const isPaypal = String(selectedProvider || "").trim().toLowerCase() === "paypal";
  const effectiveCurrency = isPaypal
    ? selectedCurrency || getDefaultCurrencyForProvider("PayPal", language)
    : "VND";
  const rateList = Array.isArray(fxRates) ? fxRates : [];
  const fxEntry = isPaypal
    ? rateList.find(
        (rate) =>
          typeof rate?.currency === "string" &&
          rate.currency.trim().toUpperCase() === effectiveCurrency.toUpperCase(),
      )
    : null;
  const rateToVnd = Number(fxEntry?.rateToVnd);
  const hasFxRate = Boolean(fxEntry) && Number.isFinite(rateToVnd) && rateToVnd > 0;
  const estimatedPresentment =
    isPaypal && splitTender.gatewayDueVnd > 0 && hasFxRate
      ? formatPresentmentAmount(splitTender.gatewayDueVnd, effectiveCurrency, rateToVnd, language)
      : null;
  const isPaypalFxStale =
    splitTender.gatewayDueVnd > 0 &&
    isPaypal &&
    isPresentmentCurrencyStale(rateList, effectiveCurrency);

  const formattedPrice = formatVnd(orderVnd);
  const formattedTotal = formatVnd(splitTender.gatewayDueVnd);

  const fxSnapshotText = hasFxRate
    ? (
        gatewayT.fxSnapshotLabel ||
        "Tỷ giá tham khảo ({{source}}): 1 {{currency}} ≈ {{rate}}₫"
      )
        .replace("{{source}}", String(fxEntry?.source || "—"))
        .replace("{{currency}}", effectiveCurrency)
        .replace("{{rate}}", rateToVnd.toLocaleString(locale))
    : null;

  return (
    <div className="bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-3xl p-6 shadow-sm sticky top-24 space-y-6">
      <h2 className="text-xl font-bold text-gray-900 dark:text-white">
        {t.billing?.checkout?.paymentDetails || "Thông tin thanh toán"}
      </h2>

      {children}

      {/* Package Banner */}
      <div
        className="rounded-r-xl rounded-l-xs p-4 flex items-center justify-between border-l-[5px] shadow-2xs"
        style={{
          backgroundColor: hexToRgbA(cardColor, 0.08),
          borderLeftColor: cardColor,
          color: cardColor,
        }}
      >
        <span className="font-bold text-base tracking-wide">{plan.name}</span>
        <span
          className="text-xs font-bold px-2.5 py-1 rounded-md border"
          style={{
            backgroundColor: hexToRgbA(cardColor, 0.12),
            borderColor: hexToRgbA(cardColor, 0.25),
            color: cardColor,
          }}
        >
          {getLocalizedInterval(plan.interval, language)}
        </span>
      </div>

      {/* Price Calculation Table */}
      <div className="space-y-3 pt-2">
        <div className="flex justify-between items-center text-sm font-medium text-gray-500 dark:text-neutral-400">
          <span>{t.billing?.checkout?.price || "Giá"}</span>
          <span className="text-gray-900 dark:text-white">{formattedPrice}</span>
        </div>

        <div className="flex justify-between items-center text-sm font-medium text-gray-500 dark:text-neutral-400">
          <span>{t.billing?.checkout?.vat || "VAT (0%)"}</span>
          <span className="text-gray-900 dark:text-white">0₫</span>
        </div>

        {applyWallet && orderVnd > 0 && (
          <div
            data-testid="split-tender-breakdown"
            className="space-y-1.5 rounded-xl bg-[#F8F9FA] p-3 text-xs dark:bg-[#222222]"
          >
            <div className="flex justify-between items-center font-medium text-emerald-700 dark:text-emerald-300">
              <span>{payosT.promoWallet || "Trừ ví khuyến mãi"}</span>
              <span data-testid="split-promo-used">-{formatVnd(splitTender.promoUsedVnd)}</span>
            </div>
            <div className="flex justify-between items-center font-medium text-emerald-700 dark:text-emerald-300">
              <span>{payosT.paidWallet || "Trừ ví trả trước"}</span>
              <span data-testid="split-paid-used">-{formatVnd(splitTender.paidUsedVnd)}</span>
            </div>
            {walletUsedTotal > 0 && (
              <div className="flex justify-between items-center border-t border-border/60 pt-1.5 font-semibold text-gray-700 dark:border-[#3F3F3F] dark:text-neutral-200">
                <span>{walletT.gatewayDue || "Thanh toán qua cổng đã chọn"}</span>
                <span data-testid="split-gateway-due">{formattedTotal}</span>
              </div>
            )}
          </div>
        )}

        <hr className="border-border dark:border-[#3F3F3F] my-2" />

        <div className="flex justify-between items-baseline">
          <span className="text-sm font-bold text-gray-900 dark:text-white">
            {applyWallet && orderVnd > 0
              ? walletT.gatewayDue || t.billing?.checkout?.total || "Tổng thanh toán"
              : t.billing?.checkout?.total || "Tổng thanh toán"}
          </span>
          <span
            data-testid="summary-total-vnd"
            className="text-xl font-extrabold text-[#BE0015] dark:text-red-400"
          >
            {formattedTotal}
          </span>
        </div>

        {isPaypal && splitTender.gatewayDueVnd > 0 && (
          <div
            data-testid="paypal-fx-estimate"
            className="mt-2 space-y-1 rounded-xl border border-border bg-[#FAFAFA] p-3 text-xs dark:border-[#3F3F3F] dark:bg-[#222222]"
          >
            {estimatedPresentment && (
              <p className="font-bold text-gray-900 dark:text-white">
                {(gatewayT.estimatedTotal || "Ước tính: {{amount}}").replace(
                  "{{amount}}",
                  estimatedPresentment,
                )}
              </p>
            )}
            {fxSnapshotText && (
              <p className="text-gray-600 dark:text-neutral-300">{fxSnapshotText}</p>
            )}
            <p className="text-gray-500 dark:text-neutral-400">
              {gatewayT.fxLockedNotice ||
                "Tỷ giá được khóa khi tạo đơn thanh toán PayPal."}
            </p>
          </div>
        )}

        {isPaypalFxStale && (
          <div
            role="alert"
            data-testid="paypal-stale-fx-banner"
            className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-300"
          >
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {gatewayT.fxStaleNotice ||
                "Tỷ giá tham khảo đã cũ nên PayPal tạm thời không khả dụng. PayOS và MoMo (VND) vẫn hoạt động bình thường."}
            </span>
          </div>
        )}
      </div>

      {/* Terms & Privacy Agreement */}
      <div className="flex items-start gap-2.5 pt-4">
        <input
          type="checkbox"
          id="agree-checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="w-4 h-4 rounded border-gray-300 dark:border-neutral-500 text-[#BE0015] focus:ring-[#BE0015] shrink-0 mt-[1px] cursor-pointer"
        />
        <label
          htmlFor="agree-checkbox"
          className="text-xs text-gray-500 dark:text-neutral-400 leading-normal select-none cursor-pointer"
        >
          {language === "vi" ? (
            <>
              Tôi đồng ý với{" "}
              <a
                href="/policy"
                target="_blank"
                rel="noreferrer"
                className="text-[#BE0015] dark:text-red-400 font-semibold hover:underline"
              >
                {t.billing?.checkout?.termsOfService || "Điều khoản dịch vụ"}
              </a>{" "}
              và{" "}
              <a
                href="/policy"
                target="_blank"
                rel="noreferrer"
                className="text-[#BE0015] dark:text-red-400 font-semibold hover:underline"
              >
                {t.billing?.checkout?.privacyPolicy || "Chính sách bảo mật"}
              </a>
            </>
          ) : language === "zh" ? (
            <>
              我同意{" "}
              <a
                href="/policy"
                target="_blank"
                rel="noreferrer"
                className="text-[#BE0015] dark:text-red-400 font-semibold hover:underline"
              >
                {t.billing?.checkout?.termsOfService || "服务条款"}
              </a>{" "}
              和{" "}
              <a
                href="/policy"
                target="_blank"
                rel="noreferrer"
                className="text-[#BE0015] dark:text-red-400 font-semibold hover:underline"
              >
                {t.billing?.checkout?.privacyPolicy || "隐私政策"}
              </a>
            </>
          ) : language === "ja" ? (
            <>
              <a
                href="/policy"
                target="_blank"
                rel="noreferrer"
                className="text-[#BE0015] dark:text-red-400 font-semibold hover:underline"
              >
                {t.billing?.checkout?.termsOfService || "利用規約"}
              </a>{" "}
              および{" "}
              <a
                href="/policy"
                target="_blank"
                rel="noreferrer"
                className="text-[#BE0015] dark:text-red-400 font-semibold hover:underline"
              >
                {t.billing?.checkout?.privacyPolicy || "プライバシーポリシー"}
              </a>
              に同意します
            </>
          ) : (
            <>
              I agree to the{" "}
              <a
                href="/policy"
                target="_blank"
                rel="noreferrer"
                className="text-[#BE0015] dark:text-red-400 font-semibold hover:underline"
              >
                {t.billing?.checkout?.termsOfService || "Terms of Service"}
              </a>{" "}
              and{" "}
              <a
                href="/policy"
                target="_blank"
                rel="noreferrer"
                className="text-[#BE0015] dark:text-red-400 font-semibold hover:underline"
              >
                {t.billing?.checkout?.privacyPolicy || "Privacy Policy"}
              </a>
            </>
          )}
        </label>
      </div>

      {/* Checkout Submit Button */}
      <div>
        <button
          type="button"
          onClick={onSubmit}
          disabled={!agreed || isProcessing || isPaypalFxStale}
          className={`w-full min-h-[44px] py-3.5 px-6 rounded-2xl font-bold text-sm transition-all duration-150 flex items-center justify-center gap-2 active:scale-[0.99] ${
            !agreed || isProcessing || isPaypalFxStale
              ? "bg-[#7A7574] text-white cursor-not-allowed"
              : "bg-[#BE0015] hover:bg-[#980013] text-white shadow-md shadow-gray-200 dark:shadow-none cursor-pointer"
          }`}
        >
          {isProcessing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {t.billing?.pricing?.processing || "Đang xử lý..."}
            </>
          ) : (
            <>
              {t.billing?.checkout?.submit || "Thanh toán"}
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        {/* Security Shield Subtext */}
        <div className="flex items-center justify-center gap-1.5 mt-4 text-xs text-gray-400 font-medium">
          <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>
            {t.billing?.checkout?.secure ||
              "Thông tin của bạn được bảo mật tuyệt đối"}
          </span>
        </div>
      </div>
    </div>
  );
};

export default PaymentSummaryBox;

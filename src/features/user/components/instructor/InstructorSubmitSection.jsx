import React, { useState } from "react";
import PillButton from "@/shared/components/ui/buttons/PillButton";
import { Checkbox } from "@/shared/components/ui/inputs";
import PolicyModal from "@/features/auth/components/popups/PolicyModal";
import { SETTINGS_CARD_CLASS } from "@/shared/constants/settingsTokens";

const InstructorSubmitSection = ({
  agreed,
  onAgreeChange,
  onSubmit,
  isSubmitting = false,
  disabled = false,
  submitLabel,
  updatingLabel,
  buttonText,
  t,
  errors = {},
}) => {
  const ins = t.profile?.instructor || {};
  const isDisabled = isSubmitting || disabled;
  const [selectedPolicy, setSelectedPolicy] = useState(null);
  const policyLabel = ins.platformPolicy || "Quy định nền tảng";
  const agreementTextClass = errors.agreed
    ? "text-red-500"
    : "text-gray-700 dark:text-gray-200";

  const handleToggleAgreed = () => {
    if (!isDisabled) onAgreeChange(!agreed);
  };

  return (
    <>
      <div
        className={`${SETTINGS_CARD_CLASS} flex flex-col sm:flex-row sm:items-center justify-between gap-6 p-4 mb-4 min-h-[69px]`}
      >
        {/* Terms */}
        <div
          id="field-agreed"
          className={`flex items-start gap-3 flex-1 ${isDisabled ? "cursor-not-allowed opacity-60" : ""}`}
        >
          <Checkbox
            id="instructor-agree-terms"
            checked={agreed}
            onChange={(e) => !isDisabled && onAgreeChange(e.target.checked)}
            disabled={isDisabled}
            aria-labelledby="instructor-agree-terms-label"
            className="mt-0.5 shrink-0"
          />
          <div className="flex flex-wrap items-center gap-x-1 text-sm leading-relaxed">
            <label
              id="instructor-agree-terms-label"
              htmlFor="instructor-agree-terms"
              onClick={handleToggleAgreed}
              className={`select-none transition-colors ${isDisabled ? "cursor-not-allowed" : "cursor-pointer"} ${agreementTextClass}`}
            >
              {ins.certifyPrefix ||
                "Tôi xác nhận rằng thông tin cung cấp là chính xác. Tôi đồng ý tuân thủ"}
            </label>
            <span className="inline-flex items-baseline">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setSelectedPolicy(policyLabel);
                }}
                className="inline text-sm leading-relaxed text-[#990011] dark:text-[#FF6B78] hover:underline font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/20 rounded min-h-[44px] sm:min-h-0"
              >
                {policyLabel}
              </button>
              <span className={`select-none ${agreementTextClass}`} aria-hidden="true">
                .
              </span>
            </span>
          </div>
        </div>

        {/* Submit Button */}
        <PillButton
          onClick={onSubmit}
          disabled={isDisabled}
          loading={isSubmitting}
          loadingText={updatingLabel || ins.updating || ins.submitting || "Đang gửi..."}
          className="min-h-[44px] min-w-[180px] w-full sm:w-auto h-12 rounded-full shadow-md hover:shadow-lg transition-all hover:-translate-y-0.5 shrink-0 [&>div]:h-full [&>div]:text-base [&>div]:px-8"
        >
          {buttonText || submitLabel || ins.submit}
        </PillButton>
      </div>

      <PolicyModal
        open={!!selectedPolicy}
        onClose={() => setSelectedPolicy(null)}
        title={selectedPolicy}
        policyKey="regulations"
      />
    </>
  );
};

export default InstructorSubmitSection;

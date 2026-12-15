import { PillButton } from "@/shared/components/ui/buttons"
import LoadingSpinner from "@/shared/components/ui/indicators/LoadingSpinner"

export default function CheckoutAction({ onCheckout, isProcessing, isFreeClass, tc }) {
  return (
    <PillButton
      fullWidth
      onClick={() => onCheckout?.(false)}
      disabled={isProcessing || !onCheckout}
      loading={isProcessing}
      loadingIndicator={<LoadingSpinner decorative size="h-5 w-5" className="inline-flex shrink-0" iconClassName="!text-current" showTrack={false} />}
      loadingText={tc.processing}
    >
      {isFreeClass ? tc.confirmEnrollment : tc.confirmPayment}
    </PillButton>
  )
}

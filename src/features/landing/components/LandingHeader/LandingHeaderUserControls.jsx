import ProfileDropdown from "@/features/user/components/ProfileDropdown"
import { useAuth } from "@/features/auth"
import { MessageWidget } from "@/features/chat"
import { NotificationWidget } from "@/features/notifications"

const LandingHeaderUserControls = () => {
  const { isAuthenticated } = useAuth()
  return (
    <div className="flex items-center gap-0 sm:gap-1 md:gap-2">
      <NotificationWidget />

      {isAuthenticated && <MessageWidget />}

      <ProfileDropdown />
    </div>
  )
}

export default LandingHeaderUserControls

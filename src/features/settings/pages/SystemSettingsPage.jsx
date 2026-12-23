import React, { useState, useEffect, useMemo, useRef } from "react"
import { useSearchParams } from "react-router-dom"
import { useSelector, useDispatch } from "react-redux"
import { Sun, Moon, SunMoon } from "lucide-react"
import Switch from "@/shared/components/ui/inputs/Switch"
import SegmentedControl from "@/shared/components/ui/inputs/SegmentedControl"
import Dropdown from "@/shared/components/ui/Dropdown"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTheme } from "@/shared/context/ThemeContext"
import { VietNam, China, UK, Japan } from "@/shared/assets/icons/flags"
import { useAuth } from "@/features/auth"
import { useTabAnimation } from "@/shared/hooks/useTabAnimation"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import PageTitle from "@/shared/components/ui/PageTitle"
import FluentCard from "@/shared/components/ui/FluentCard"
import {
  getTimezoneOptions,
  getBrowserTimeZone,
} from "@/shared/constants/timezones"
import { userApi } from "@/store/api/userApi"
import { setCredentials } from "@/store/slices/authSlice"
import {
  resolveCoreApiBase,
  unsubscribeEmailNotifications,
} from "@/features/settings/utils/unsubscribeApi"
import { toast } from "react-hot-toast"
import {
  SETTINGS_PAGE_SINGLE_COL,
  SETTINGS_CARD_CLASS,
} from "@/shared/constants/settingsTokens"

const readEmailNotifyPreference = () => {
  try {
    const saved = localStorage.getItem("catspeak_email_notification_enabled")
    if (saved === null) return true
    const parsed = JSON.parse(saved)
    return typeof parsed === "boolean" ? parsed : true
  } catch {
    return true
  }
}

const LANGUAGES = [
  { key: "vi", fallbackLabel: "Tiếng Việt", flag: VietNam },
  { key: "zh", fallbackLabel: "中文", flag: China },
  { key: "en", fallbackLabel: "English", flag: UK },
  { key: "ja", fallbackLabel: "日本語", flag: Japan },
]

const SystemSettingsPage = () => {
  const { t, language, setLanguage } = useLanguage()
  const { theme, setTheme } = useTheme()
  const timezoneOptions = useMemo(
    () => getTimezoneOptions(language),
    [language],
  )
  const languageOptions = useMemo(
    () =>
      LANGUAGES.map((l) => ({
        value: l.key,
        label: t.header?.languages?.[l.key] || l.fallbackLabel,
        icon: (
          <span className="flex h-5 w-5 shrink-0 overflow-hidden rounded-full border border-border">
            <img
              src={l.flag}
              alt=""
              className="block h-full w-full object-cover"
              draggable={false}
            />
          </span>
        ),
      })),
    [t],
  )
  const themeOptions = useMemo(
    () => [
      {
        value: "light",
        label: t.nav?.themeLight || "Sáng",
        icon: Sun,
        iconClassName: "text-amber-500",
      },
      {
        value: "dark",
        label: t.nav?.themeDark || "Tối",
        icon: Moon,
        iconClassName: "text-amber-400",
      },
      {
        value: "system",
        label: t.nav?.themeSystem || "Hệ thống",
        icon: SunMoon,
        iconClassName: "text-slate-500 dark:text-neutral-400",
      },
    ],
    [t],
  )
  const {
    receiveSystemMsgs,
    setReceiveSystemMsgs,
    joinLeaveSound,
    setJoinLeaveSound,
  } = useGlobalVideoCall()
  const gt = t?.rooms?.videoCall?.general || {}
  const { animationsEnabled: tabAnimationsEnabled, setTabAnimationPreference } =
    useTabAnimation()
  const [searchParams] = useSearchParams()
  const { isAuthenticated } = useAuth()
  const user = useSelector((state) => state.auth?.user)
  const token = useSelector((state) => state.auth?.token)
  const dispatch = useDispatch()
  const [updateUserProfile] = userApi.useUpdateUserProfileMutation()

  const currentTz = user?.timeZone || getBrowserTimeZone()
  const [selectedTz, setSelectedTz] = useState(currentTz)
  const [savingTz, setSavingTz] = useState(false)

  useEffect(() => {
    if (currentTz) {
      setSelectedTz(currentTz)
    }
  }, [currentTz])

  const [emailNotifyEnabled, setEmailNotifyEnabled] = useState(
    readEmailNotifyPreference,
  )
  const [isUpdatingEmailNotify, setIsUpdatingEmailNotify] = useState(false)

  const unsubHandledRef = useRef(null)

  useEffect(() => {
    // Handle ?unsubscribe=true URL query parameter from email footer
    const unsub = searchParams.get("unsubscribe") === "true"
    const emailParam = (searchParams.get("email") || "").trim()
    const hmacToken = (searchParams.get("token") || "").trim()

    if (!unsub) return

    if (!emailParam) {
      toast.error(
        t.nav?.unsubMissingEmail || "Thiếu thông tin email để hủy đăng ký.",
      )
      return
    }

    const requestKey = `${emailParam}::${hmacToken}`
    if (unsubHandledRef.current === requestKey) return
    unsubHandledRef.current = requestKey

    const authToken = token || localStorage.getItem("token") || ""
    unsubscribeEmailNotifications({
      email: emailParam,
      token: hmacToken,
      authToken,
    })
      .then(() => {
        setEmailNotifyEnabled(false)
        try {
          localStorage.setItem("catspeak_email_notification_enabled", "false")
        } catch {
          /* ignore storage error */
        }
        toast.success(
          t.nav?.unsubSuccess ||
            "Đã hủy đăng ký nhận thông báo qua email thành công.",
        )
      })
      .catch((err) => {
        console.error("Unsubscribe API error:", err)
        toast.error(
          t.nav?.unsubError ||
            "Không thể hủy đăng ký lúc này. Vui lòng thử lại sau.",
        )
      })
  }, [searchParams, token, t])

  const handleToggleEmailNotification = async (checked) => {
    if (isUpdatingEmailNotify) return
    const previous = emailNotifyEnabled

    setEmailNotifyEnabled(checked)
    try {
      localStorage.setItem(
        "catspeak_email_notification_enabled",
        JSON.stringify(checked),
      )
    } catch {
      /* ignore storage error */
    }

    const apiUrl = resolveCoreApiBase()
    const authToken = token || localStorage.getItem("token")
    if (!authToken) return

    try {
      setIsUpdatingEmailNotify(true)
      const response = await fetch(
        `${apiUrl}/user-profile/email-notifications`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ isEmailNotificationEnabled: checked }),
        },
      )
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }
      toast.success(
        checked
          ? t.nav?.emailNotifyOn || "Email notifications enabled"
          : t.nav?.emailNotifyOff || "Email notifications disabled",
      )
    } catch (err) {
      console.error("Update email notification preference error:", err)
      setEmailNotifyEnabled(previous)
      try {
        localStorage.setItem(
          "catspeak_email_notification_enabled",
          JSON.stringify(previous),
        )
      } catch {
        /* ignore storage error */
      }
      toast.error(
        t.nav?.emailNotifyUpdateFailed ||
          "Could not update email notification settings. Please try again.",
      )
    } finally {
      setIsUpdatingEmailNotify(false)
    }
  }

  const handleTimeZoneChange = async (newTz) => {
    if (!newTz || newTz === selectedTz) return
    setSelectedTz(newTz)
    setSavingTz(true)
    try {
      const updatedProfile = await updateUserProfile({
        timeZone: newTz,
      }).unwrap()
      // Sync Redux state so every useTimezone() consumer re-renders immediately
      const payload = updatedProfile?.data ?? updatedProfile
      if (payload && user) {
        dispatch(
          setCredentials({
            user: { ...user, ...payload, timeZone: newTz },
            token,
          }),
        )
      }
      toast.success(t.nav?.timezoneUpdated || "Đã cập nhật múi giờ.")
    } catch (err) {
      // Revert on failure
      setSelectedTz(currentTz)
      console.error("Update time zone error:", err)
      toast.error(t.nav?.timezoneUpdateFailed || "Cập nhật múi giờ thất bại.")
    } finally {
      setSavingTz(false)
    }
  }

  return (
    <div className={`pb-8 ${SETTINGS_PAGE_SINGLE_COL}`}>
      <PageTitle className="mb-4">
        {t.nav?.systemConfig || "Thiết lập hệ thống"}
      </PageTitle>

      <div>
        <div className="flex flex-col gap-4">
          {/* Language Preference */}
          <FluentCard className={`${SETTINGS_CARD_CLASS} p-4 min-h-[69px]`}>
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex-1">
                <label
                  id="system-language-label"
                  htmlFor="system-language-select"
                  className="text-sm font-semibold block text-gray-900 dark:text-white"
                >
                  {t.header?.language || "Ngôn ngữ"}
                </label>
                <p className="text-sm text-gray-500 dark:text-neutral-400">
                  {t.nav?.languageDesc ||
                    "Chọn ngôn ngữ hiển thị giao diện cho CatSpeak."}
                </p>
              </div>

              <div className="w-full sm:w-auto">
                <Dropdown
                  id="system-language-select"
                  ariaLabelledBy="system-language-label"
                  triggerClassName="min-h-[44px] sm:h-10"
                  options={languageOptions}
                  value={language}
                  onChange={setLanguage}
                  placeholder={t.header?.language || "Chọn ngôn ngữ"}
                />
              </div>
            </div>
          </FluentCard>

          {/* Theme Preference (Light / Dark / System) */}
          <FluentCard className={`${SETTINGS_CARD_CLASS} p-4 min-h-[69px]`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <label
                  id="system-theme-label"
                  htmlFor="system-theme-control"
                  className="text-sm font-semibold block text-gray-900 dark:text-white"
                >
                  {t.nav?.themeTitle || "Giao diện (Theme)"}
                </label>
                <p className="text-sm text-gray-500 dark:text-neutral-400">
                  {t.nav?.themeDesc ||
                    "Tùy chỉnh giao diện Sáng, Tối hoặc tự động theo cài đặt Hệ thống của thiết bị."}
                </p>
              </div>

              <SegmentedControl
                id="system-theme-control"
                aria-labelledby="system-theme-label"
                value={theme}
                onChange={setTheme}
                options={themeOptions}
                className="h-auto p-1 self-start sm:self-auto"
                buttonClassName="min-h-[44px] sm:h-10 sm:min-h-[40px]"
              />
            </div>
          </FluentCard>

          {/* Tab Switch Animation Preference */}
          <FluentCard className={`${SETTINGS_CARD_CLASS} p-4 min-h-[69px]`}>
            <div className="flex items-center justify-between gap-4">
              <div>
                <label
                  htmlFor="system-tab-animation"
                  className="text-sm font-semibold block text-gray-900 dark:text-white"
                >
                  {t.nav?.tabAnimationTitle || "Hiệu ứng chuyển tab"}
                </label>
                <p className="text-sm text-gray-500 dark:text-neutral-400">
                  {t.nav?.tabAnimationDesc ||
                    "Bật hoặc tắt hiệu ứng trượt chuyển động khi chuyển đổi qua lại giữa các tab."}
                </p>
              </div>

              <Switch
                id="system-tab-animation"
                checked={tabAnimationsEnabled}
                onChange={(e) => setTabAnimationPreference(e.target.checked)}
                colorClass="peer-checked:bg-[#8f0d15] dark:peer-checked:bg-red-600"
                showLabel={true}
              />
            </div>
          </FluentCard>

          {/* Room System Messages Preference */}
          <FluentCard className={`${SETTINGS_CARD_CLASS} p-4 min-h-[69px]`}>
            <div className="flex items-center justify-between gap-4">
              <div>
                <label
                  htmlFor="system-receive-messages"
                  className="text-sm font-semibold block text-gray-900 dark:text-white"
                >
                  {gt.receiveSystemMsgs || "Nhận thông báo tin nhắn hệ thống"}
                </label>
                <p className="text-sm text-gray-500 dark:text-neutral-400">
                  {gt.receiveSystemMsgsDesc ||
                    "Hiển thị các thông báo tự động từ hệ thống trong khi cuộc họp đang diễn ra."}
                </p>
              </div>

              <Switch
                id="system-receive-messages"
                checked={receiveSystemMsgs}
                onChange={(e) => setReceiveSystemMsgs(e.target.checked)}
                colorClass="peer-checked:bg-[#8f0d15] dark:peer-checked:bg-red-600"
                showLabel={true}
              />
            </div>
          </FluentCard>

          {/* Room Join / Leave Sound Alert Preference */}
          <FluentCard className={`${SETTINGS_CARD_CLASS} p-4 min-h-[69px]`}>
            <div className="flex items-center justify-between gap-4">
              <div>
                <label
                  htmlFor="system-join-leave-sound"
                  className="text-sm font-semibold block text-gray-900 dark:text-white"
                >
                  {gt.joinLeaveSound || "Âm thanh khi người dùng vào / ra phòng"}
                </label>
                <p className="text-sm text-gray-500 dark:text-neutral-400">
                  {gt.joinLeaveSoundDesc ||
                    "Phát chuông thông báo âm thanh khi có thành viên mới vào hoặc rời khỏi cuộc họp."}
                </p>
              </div>

              <Switch
                id="system-join-leave-sound"
                checked={joinLeaveSound === true}
                onChange={(e) => setJoinLeaveSound(e.target.checked)}
                colorClass="peer-checked:bg-[#8f0d15] dark:peer-checked:bg-red-600"
                showLabel={true}
              />
            </div>
          </FluentCard>

          <FluentCard className={`${SETTINGS_CARD_CLASS} p-4 min-h-[69px]`}>
            <div className="flex items-center justify-between gap-4">
              <div>
                <label
                  htmlFor="system-email-notifications"
                  className="text-sm font-semibold block text-gray-900 dark:text-white"
                >
                  {t.nav?.emailNotifyTitle ||
                    "Nhận email thông báo & tin tức từ CatSpeak"}
                </label>
                <p className="text-sm text-gray-500 dark:text-neutral-400">
                  {t.nav?.emailNotifyDesc ||
                    "Cho phép hệ thống gửi các cập nhật quan trọng, tính năng mới và thông báo tài khoản qua email."}
                </p>
              </div>

              <Switch
                id="system-email-notifications"
                checked={emailNotifyEnabled}
                disabled={isUpdatingEmailNotify}
                onChange={(e) =>
                  handleToggleEmailNotification(e.target.checked)
                }
                colorClass="peer-checked:bg-[#8f0d15] dark:peer-checked:bg-red-600"
                showLabel={true}
              />
            </div>
          </FluentCard>

          {/* Time Zone Preference */}
          {isAuthenticated && (
            <FluentCard className={`${SETTINGS_CARD_CLASS} p-4 min-h-[69px]`}>
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex-1">
                  <label
                    id="system-timezone-label"
                    htmlFor="system-timezone-select"
                    className="text-sm font-semibold block text-gray-900 dark:text-white"
                  >
                    {t.nav?.timezoneTitle || "Múi giờ"}
                  </label>
                  <p className="text-sm text-gray-500 dark:text-neutral-400">
                    {t.nav?.timezoneDesc ||
                      "Điều chỉnh lịch hẹn, lịch sử trò chuyện và thống kê theo múi giờ của bạn."}
                  </p>
                </div>

                <div className="w-full sm:w-auto">
                  <Dropdown
                    id="system-timezone-select"
                    ariaLabelledBy="system-timezone-label"
                    triggerClassName="min-h-[44px] sm:h-10"
                    options={timezoneOptions}
                    value={selectedTz}
                    onChange={handleTimeZoneChange}
                    disabled={savingTz}
                    placeholder={t.nav?.timezoneSelect || "Chọn múi giờ"}
                  />
                </div>
              </div>
            </FluentCard>
          )}
        </div>
      </div>
    </div>
  )
}

export default SystemSettingsPage

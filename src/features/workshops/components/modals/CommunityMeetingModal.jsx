import React from "react"
import {
  Calendar,
  MapPin,
  Building2,
  ExternalLink,
  FileText,
  CheckCircle2,
} from "lucide-react"
import communityMeetingImg from "@/shared/assets/images/workshops/community-meeting.jpg"
import Modal from "@/shared/components/ui/Modal"
import PillButton from "@/shared/components/ui/buttons/PillButton"

const scrollbarClasses =
  "[&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#990011] [&::-webkit-scrollbar-thumb]:bg-clip-padding [&::-webkit-scrollbar-thumb]:border-2 [&::-webkit-scrollbar-thumb]:hover:border-0 [&::-webkit-scrollbar-thumb]:border-solid [&::-webkit-scrollbar-thumb]:border-transparent [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-[6px] [&::-webkit-scrollbar]:h-[6px]"

const REGISTER_URL = "https://forms.gle/GfzfUmXa3mzsd3Wj7"
const REPORT_URL = "https://heyzine.com/flip-book/9d8726f887.html"
const SOURCE_URL = "https://www.facebook.com/share/p/19rbC7QRSH/"

const CommunityMeetingModal = ({ open, onClose, t }) => {
  const meeting = t?.workshops?.communityMeeting

  if (!meeting) return null

  const infoRows = [
    {
      icon: Calendar,
      label: meeting.timeLabel,
      value: meeting.time,
    },
    {
      icon: MapPin,
      label: meeting.locationLabel,
      value: meeting.location,
    },
    {
      icon: Building2,
      label: meeting.organizerLabel,
      value: meeting.organizer,
    },
  ]

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={meeting.title}
      className="w-full max-w-xl sm:max-w-2xl md:max-w-3xl flex flex-col max-sm:h-[100dvh] max-sm:max-h-screen sm:max-h-[90vh] max-sm:rounded-none max-sm:border-0"
      headerClassName="flex items-center justify-between p-4 border-b border-border dark:border-[#3F3F3F]"
      bodyClassName={scrollbarClasses}
      footer={
        <div className="w-full">
          <PillButton onClick={onClose} variant="primary" className="w-full">
            {meeting.closeButton}
          </PillButton>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {/* Cover image */}
        <div className="relative h-48 flex-shrink-0 overflow-hidden rounded-xl sm:h-64 bg-neutral-100 dark:bg-[#242424]">
          <img
            src={communityMeetingImg}
            alt={meeting.title}
            className="h-full w-full object-contain"
          />
        </div>

        <div className="space-y-6 text-[15px] sm:text-base leading-relaxed text-gray-800 dark:text-gray-200">
          {/* Title + subtitle */}
          <div className="space-y-2">
            <h3 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
              {meeting.title}
            </h3>
            <p className="text-gray-700 dark:text-gray-300">{meeting.subtitle}</p>
          </div>

          {/* Official information */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-medium bg-gray-50/80 dark:bg-[#272727] p-5 rounded-xl border border-border dark:border-[#3F3F3F]">
            {infoRows.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-start gap-3">
                <div className="p-2 bg-white dark:bg-[#1A1A1A] rounded-lg shadow-sm border border-border dark:border-[#3F3F3F] shrink-0">
                  <Icon className="w-5 h-5 text-[#990011] dark:text-[#FF6B6B]" />
                </div>
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-semibold uppercase tracking-wider">
                    {label}
                  </p>
                  <p className="text-gray-900 dark:text-white break-words">
                    {value}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Registration + report links */}
          <div className="space-y-3">
            <a
              href={REGISTER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-4 rounded-xl border border-blue-100/60 dark:border-blue-900/40 bg-gradient-to-r from-blue-50 to-indigo-50/50 dark:from-blue-950/40 dark:to-indigo-950/30 p-5 shadow-sm hover:opacity-90 transition-opacity"
            >
              <span className="flex items-center gap-2.5 text-blue-900 dark:text-blue-200 font-semibold">
                <CheckCircle2 className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
                {meeting.registerCta}
              </span>
              <ExternalLink className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            </a>

            <a
              href={REPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-4 rounded-xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#272727] p-5 hover:opacity-90 transition-opacity"
            >
              <span className="flex items-center gap-2.5 font-semibold text-gray-900 dark:text-white">
                <FileText className="w-5 h-5 text-[#990011] dark:text-[#FF6B6B] shrink-0" />
                {meeting.reportCta}
              </span>
              <ExternalLink className="w-4 h-4 text-gray-500 dark:text-neutral-400 shrink-0" />
            </a>
          </div>

          {/* Original post */}
          <div className="pt-2 border-t border-border dark:border-[#3F3F3F]">
            <a
              href={SOURCE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#990011] dark:text-[#FF6B6B] hover:underline"
            >
              <ExternalLink className="w-4 h-4" />
              {meeting.sourceLink}
            </a>
          </div>
        </div>
      </div>
    </Modal>
  )
}

export default CommunityMeetingModal

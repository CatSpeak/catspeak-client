import React from "react"
import { Pencil, Trash, Flag, MoreVertical } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import Popover from "@/shared/components/ui/Popover"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import MenuItem, { MenuList } from "@/shared/components/ui/MenuItem"

const CommentMoreMenu = ({
  isOwner = true,
  onEdit,
  onDelete,
  onReport,
  className = "",
}) => {
  const { t } = useLanguage()

  return (
    <Popover
      placement="bottom-left"
      className={`shrink-0 ${className}`}
      trigger={
        <IconButton
          variant="ghost"
          aria-label={t.news?.newsDetail?.moreOptions || "More options"}
          title={t.news?.newsDetail?.moreOptions || "More options"}
        >
          <MoreVertical size={18} />
        </IconButton>
      }
      content={(close) => (
        <MenuList>
          {isOwner && (
            <>
              <MenuItem
                icon={<Pencil size={18} />}
                label={t.news?.newsDetail?.editComment || "Edit"}
                onClick={() => {
                  close()
                  onEdit?.()
                }}
              />
              <MenuItem
                icon={<Trash size={18} />}
                label={t.news?.newsDetail?.deleteComment || "Delete"}
                onClick={() => {
                  close()
                  onDelete?.()
                }}
              />
            </>
          )}
          {!isOwner && onReport && (
            <MenuItem
              icon={<Flag size={18} />}
              label={
                t.catSpeak?.reels?.detail?.reportModal?.title ||
                t.news?.newsDetail?.reportComment ||
                "Report"
              }
              onClick={() => {
                close()
                onReport()
              }}
            />
          )}
        </MenuList>
      )}
    />
  )
}

export default CommentMoreMenu

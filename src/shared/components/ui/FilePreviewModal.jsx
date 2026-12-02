import React, { useEffect } from 'react';
import Modal from '@/shared/components/ui/Modal';
import FilePreview from '@/shared/components/ui/FilePreview';
import { useRecordMaterialViewMutation } from '@/store/api/materialApi';
import { getImageUrl } from '@/shared/utils/imageUtils';
import { Download, ExternalLink } from 'lucide-react';
import IconButton from '@/shared/components/ui/buttons/IconButton';
import { getSafeHttpUrlOrRelative } from '@/shared/utils/safeUrl';
import { openAuthenticatedMediaInNewTab } from '@/shared/utils/authenticatedMedia';
import { downloadFile } from '@/features/materials/utils/materialUtils';

const FilePreviewModal = ({
  open,
  onClose,
  item,
  recordMaterialView = true,
  isOwner = false,
}) => {
  const [recordView] = useRecordMaterialViewMutation();

  useEffect(() => {
    if (
      open &&
      item?.id &&
      recordMaterialView &&
      item?.isMaterial !== false &&
      !item?.postMediaId
    ) {
      recordView(item.id).catch((err) => console.error("Failed to record view", err));
    }
  }, [open, item?.id, recordMaterialView, item?.isMaterial, item?.postMediaId, recordView]);

  if (!item) return null;

  const rawUrl = item.fileUrl || item.mediaUrl || item.url;
  const fileName = item.fileName || item.name || item.title || 'Tài liệu';
  const resolvedUrl = getImageUrl(rawUrl);
  // CS-21: validate the raw URL, not the display URL. `getImageUrl()` turns
  // `javascript:...` into a harmless-looking API URL, so reusing it here let
  // `window.open()` receive the original dangerous value.
  const safeOpenUrl = getSafeHttpUrlOrRelative(rawUrl);
  // F8: the owner may always download their own material, even when viewers
  // are not allowed to.
  const canDownload =
    isOwner ||
    (item.allowDownload !== false &&
      item.downloadAllowed !== false);
  const showActions = Boolean(safeOpenUrl) && canDownload;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <div className="flex items-center justify-between w-full min-w-0 pr-2">
          <h2
            className="text-[18px] sm:text-[20px] leading-[26px] font-semibold truncate min-w-0 mr-3"
            title={fileName}
          >
            {fileName}
          </h2>
          {showActions && (
            <div className="flex items-center gap-1 shrink-0">
              <IconButton
                variant="ghost"
                size="xs"
                title="Mở trong tab mới"
                className="text-gray-600 hover:text-black"
                onClick={() => openAuthenticatedMediaInNewTab(safeOpenUrl)}
              >
                <ExternalLink size={16} />
              </IconButton>
              <IconButton
                variant="ghost"
                size="xs"
                title="Tải xuống"
                className="text-gray-600 hover:text-black"
                onClick={() => downloadFile({ fileUrl: safeOpenUrl, fileName })}
              >
                <Download size={16} />
              </IconButton>
            </div>
          )}
        </div>
      }
      className="w-full h-full md:w-[90vw] md:max-w-5xl md:h-[90vh]"
      bodyClassName="p-0 flex-1 overflow-hidden bg-[#F3F3F3] flex flex-col"
      headerClassName="flex items-center justify-between p-4 border-b bg-white"
    >
      <FilePreview
        url={resolvedUrl}
        fileName={fileName}
        allowDownload={canDownload}
        className="w-full h-full"
      />
    </Modal>
  );
};

export default FilePreviewModal;

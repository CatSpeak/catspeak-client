import React, { useEffect } from 'react';
import Modal from '@/shared/components/ui/Modal';
import FilePreview, { getSafePreviewUrl } from '@/shared/components/ui/FilePreview';
import { useRecordMaterialViewMutation } from '@/store/api/materialApi';
import { Download, ExternalLink } from 'lucide-react';
import IconButton from '@/shared/components/ui/buttons/IconButton';
import { getSafeMediaUrl } from '@/shared/utils/imageUtils';
import {
  isProtectedMediaUrl,
  openAuthenticatedMediaInNewTab,
} from '@/shared/utils/authenticatedMedia';
import { downloadFile } from '@/features/materials/utils/materialUtils';

/**
 * B1: dangerous schemes must be rejected before `getImageUrl` can prefix them
 * with the API base, then the value is normalised (`/uploads/...` -> API
 * origin) and validated as http(s)/same-origin. `data:` is never allowed to
 * reach `window.open`.
 */
export const getSafeOpenUrl = (rawUrl) => getSafeMediaUrl(rawUrl)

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
  const resolvedUrl = getSafePreviewUrl(rawUrl);
  // CS-21: validate the raw URL, not the display URL. `getImageUrl()` turns
  // `javascript:...` into a harmless-looking API URL, so reusing it here let
  // `window.open()` receive the original dangerous value. Only after the
  // scheme guard is the path normalised to the API origin.
  const safeOpenUrl = getSafeOpenUrl(rawUrl);
  // F8: the owner may always download their own material, even when viewers
  // are not allowed to.
  const canDownload =
    isOwner ||
    (item.allowDownload !== false &&
      item.downloadAllowed !== false);
  const showActions = Boolean(safeOpenUrl) && canDownload;

  const handleOpen = () => {
    if (!safeOpenUrl) return;
    if (isProtectedMediaUrl(safeOpenUrl)) {
      openAuthenticatedMediaInNewTab(safeOpenUrl).catch((error) =>
        console.error("Failed to open document", error),
      );
      return;
    }
    window.open(safeOpenUrl, '_blank', 'noopener,noreferrer');
  };

  // B2: a public CDN / presigned / `/uploads/...` URL has no authenticated
  // fetch contract, so only protected `/api/media/...` paths go through
  // `downloadFile` (`downloadAuthenticatedFile` -> fetch).
  const handleDownload = () => {
    if (!safeOpenUrl) return;
    if (isProtectedMediaUrl(safeOpenUrl)) {
      downloadFile({ fileUrl: safeOpenUrl, fileName });
      return;
    }
    window.open(safeOpenUrl, '_blank', 'noopener,noreferrer');
  };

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
                onClick={handleOpen}
              >
                <ExternalLink size={16} />
              </IconButton>
              <IconButton
                variant="ghost"
                size="xs"
                title="Tải xuống"
                className="text-gray-600 hover:text-black"
                onClick={handleDownload}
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

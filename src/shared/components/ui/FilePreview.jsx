import React from 'react';
import { FileText, Image as ImageIcon, Film, Music, FileSpreadsheet, FileIcon, Download, Loader2 } from 'lucide-react';
import { getImageUrl } from '@/shared/utils/imageUtils';
import { getSafeHttpUrlOrRelative } from '@/shared/utils/safeUrl';
import {
  downloadAuthenticatedFile,
  isProtectedMediaUrl,
  useAuthenticatedMediaUrl,
} from '@/shared/utils/authenticatedMedia';

// CS-21: only raster data URLs are ever allowed, and only for <img>. A PDF or
// HTML data URL must never reach an iframe/video/audio source.
const SAFE_RASTER_DATA_URL = /^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]+$/i
const SAFE_BLOB_URL = /^blob:https?:\/\/[^\s]+$/i

const hasUnsafeUrlCharacters = (value) => {
  if (value.includes('\\')) return true
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    if (code <= 0x1f || code === 0x7f) return true
  }
  return false
}

/**
 * V1: locally created object URLs (`URL.createObjectURL(file)`) are safe to
 * preview, but only when the embedded blob origin is same-origin. `blob:null`
 * (opaque origin) and cross-origin blobs are rejected.
 */
const isSafeBlobPreviewUrl = (value) => {
  if (hasUnsafeUrlCharacters(value)) return false
  let parsed
  try {
    parsed = new URL(value)
  } catch {
    return false
  }
  if (parsed.protocol !== 'blob:') return false
  if (!/^https?:\/\//i.test(parsed.origin)) return false
  if (typeof window !== 'undefined' && window.location?.origin) {
    return parsed.origin === window.location.origin
  }
  return SAFE_BLOB_URL.test(value)
}

/**
 * Resolve a stored media path to a validated preview URL. Relative storage
 * paths are expanded through getImageUrl first, then only http(s) / same-origin
 * absolute paths (or explicitly safe raster data URLs) survive. Same-origin
 * blob object URLs are allowed so newly picked files can be previewed.
 */
export const getSafePreviewUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return null
  const trimmed = rawUrl.trim()
  if (!trimmed) return null
  if (hasUnsafeUrlCharacters(trimmed)) return null

  // Reject dangerous schemes BEFORE getImageUrl can prefix them with the API
  // base (which would turn `javascript:` into a harmless-looking https URL).
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(trimmed)?.[1]?.toLowerCase()
  if (scheme === 'blob') {
    return isSafeBlobPreviewUrl(trimmed) ? trimmed : null
  }
  if (scheme && scheme !== 'http' && scheme !== 'https') {
    return SAFE_RASTER_DATA_URL.test(trimmed) ? trimmed : null
  }

  const resolved = getImageUrl(trimmed)
  const safe = getSafeHttpUrlOrRelative(resolved)
  if (safe) return safe
  return null
}

const FilePreview = ({
  url,
  fileName,
  isThumbnail = false,
  allowDownload = true,
  className = '',
}) => {
  const resolvedInputUrl = getSafePreviewUrl(url);
  const { url: mediaUrl, isLoading: isMediaLoading } = useAuthenticatedMediaUrl(
    resolvedInputUrl,
  );

  const getExtension = () => {
    if (fileName && fileName.includes('.')) {
      return fileName.split('.').pop().toLowerCase();
    }
    if (resolvedInputUrl && resolvedInputUrl.includes('.')) {
      const cleanUrl = resolvedInputUrl.split('?')[0];
      return cleanUrl.split('.').pop().toLowerCase();
    }
    return '';
  };

  const extension = getExtension();

  const isImage = ['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(extension);
  const isVideo = ['mp4', 'webm', 'ogg'].includes(extension);
  const isAudio = ['mp3', 'wav', 'ogg'].includes(extension);
  const isPdf = extension === 'pdf';
  const isWord = ['doc', 'docx'].includes(extension);
  const isExcel = ['xls', 'xlsx', 'csv'].includes(extension);
  const isPowerpoint = ['ppt', 'pptx'].includes(extension);

  const isOffice = isWord || isExcel || isPowerpoint;

  // V1: only first-party protected media can be fetched with the bearer token.
  // External CDN / MinIO presigned / blob: URLs have no CORS contract, so open
  // them directly instead of turning the download into a failed fetch.
  const handleOfficeDownload = () => {
    if (isProtectedMediaUrl(resolvedInputUrl)) {
      downloadAuthenticatedFile(resolvedInputUrl, fileName || 'document').catch((error) => {
        console.error('Failed to download document', error)
      })
      return
    }
    if (typeof window !== 'undefined') {
      window.open(resolvedInputUrl, '_blank', 'noopener,noreferrer')
    }
  }

  const renderPlaceholder = () => {
    let Icon = FileIcon;
    let colorClass = 'text-[#5B403E]';

    if (isImage) { Icon = ImageIcon; colorClass = 'text-blue-500'; }
    else if (isVideo) { Icon = Film; colorClass = 'text-purple-500'; }
    else if (isAudio) { Icon = Music; colorClass = 'text-yellow-500'; }
    else if (isPdf) { Icon = FileText; colorClass = 'text-red-500'; }
    else if (isWord) { Icon = FileText; colorClass = 'text-blue-600'; }
    else if (isExcel) { Icon = FileSpreadsheet; colorClass = 'text-green-600'; }
    else if (isPowerpoint) { Icon = FileText; colorClass = 'text-orange-500'; }

    return (
      <div className={`flex flex-col items-center justify-center w-full h-full bg-[#F3F3F3] dark:bg-[#222222] ${className}`}>
        <Icon className={`w-1/3 h-1/3 max-w-[64px] max-h-[64px] min-w-[24px] min-h-[24px] ${colorClass} opacity-80`} />
      </div>
    );
  };

  if (!resolvedInputUrl) {
    return renderPlaceholder();
  }

  if (isOffice) {
    if (isThumbnail) return renderPlaceholder();
    return (
      <div className={`flex flex-col items-center justify-center gap-3 p-6 bg-[#F3F3F3] dark:bg-[#222222] text-center ${className}`}>
        {renderPlaceholder()}
        <div className="space-y-2">
          <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate max-w-xs">
            {fileName || 'Document'}
          </p>
          {allowDownload && (
            <button
              type="button"
              onClick={handleOfficeDownload}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#990011] hover:bg-[#80000e] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download to view safely
            </button>
          )}
        </div>
      </div>
    );
  }

  if (isMediaLoading || !mediaUrl) {
    if (isThumbnail) return renderPlaceholder();
    return (
      <div className={`flex items-center justify-center w-full h-full bg-[#F3F3F3] dark:bg-[#222222] ${className}`}>
        <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
      </div>
    );
  }

  if (isImage) {
    return (
      <div className={`flex items-center justify-center overflow-hidden bg-[#F3F3F3] dark:bg-[#222222] ${className}`}>
        <img
          src={mediaUrl}
          alt={fileName || 'Preview'}
          className={`w-full h-full ${isThumbnail ? 'object-cover' : 'object-contain'}`}
          loading="lazy"
        />
      </div>
    );
  }

  if (isVideo) {
    if (isThumbnail) return renderPlaceholder();
    return (
      <div className={`flex items-center justify-center bg-black ${className}`}>
        <video src={mediaUrl} controls className="w-full h-full max-h-full object-contain" />
      </div>
    );
  }

  if (isAudio) {
    if (isThumbnail) return renderPlaceholder();
    return (
      <div className={`flex items-center justify-center bg-[#F3F3F3] dark:bg-[#222222] p-4 ${className}`}>
        <audio src={mediaUrl} controls className="w-full" />
      </div>
    );
  }

  if (isPdf) {
    if (isThumbnail) return renderPlaceholder();
    return (
      <iframe
        src={mediaUrl}
        className={`w-full h-full border-none ${className}`}
        title={fileName}
      />
    );
  }

  return renderPlaceholder();
};

export default FilePreview;

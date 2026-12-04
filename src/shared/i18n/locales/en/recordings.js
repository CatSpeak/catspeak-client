export default {
  title: "Recordings",
  refresh: "Refresh",
  planRequiredTitle: "Pro Plan Required",
  planRequired:
    "Call recording requires a plan with recording privileges. Upgrade to CatSpeak Pro to record calls and manage your recordings!",
  upgradeToPro: "Upgrade to Pro",
  proRequired:
    "Recording is available to Pro accounts (or Teachers in a class room) only. Please upgrade to Pro to record this call!",
  proBadge: "Pro",
  storage: {
    title: "Storage",
    used: "{{used}} / {{limit}} MB",
    percentUsed: "{{percent}}% used",
    limit_used: "of {{limit}} used",
    quotaExceeded: "Storage full — delete recordings to free space",
    warningAlmostFull:
      "Storage capacity is almost full. Recording may automatically stop if it exceeds the limit.",
    warningLimitReached:
      "Recording has automatically stopped due to exceeding storage capacity. Partial recording has been saved.",
  },
  errors: {
    proRequired:
      "Recording is available to Pro accounts (or Teachers in a class room) only. Please upgrade to Pro to record this call!",
    noRoom: "No active room — cannot record.",
    noEgress:
      "Recording started but no egress ID received — stop may not work.",
    noMedia:
      "Please turn on your camera, microphone, or share your screen before recording.",
    interrupted:
      "The previous recording was interrupted. A partial recording file has been saved.",
    disconnected: "Connection interrupted. Recording paused...",
  },
  list: {
    emptyTitle: "No recordings yet",
    emptyDescription: "When you record your calls, they will appear here.",
    count_one: "1 recording",
    count_other: "{{count}} recordings",
    fileUnavailable: "File unavailable — recording may still be processing",
    error: "Failed to load recordings.",
    retry: "Retry",
    noResults: "No recordings match the selected filter.",
  },
  filters: {
    all: "All",
    local: "Local",
    drive: "Google Drive",
  },
  status: {
    completed: "completed",
    failed: "failed",
    partialCompleted: "partial completed",
  },
  player: {
    title: "Recording",
    defaultTitle: "Lecture Video",
    loadingVideo: "Loading video...",
    videoNotAvailable: "Video file is not available.",
    videoLoadError: "Unable to play this lecture video.",
    retry: "Retry",
    browserNotSupported: "Your browser does not support the video tag.",
    urlExpiry: "URL expires in 60 min",
    meetingIdFallback: "Recording #{{id}}",
    sessionBadge: "Session {{number}}",
    publishedBadge: "Published to Lecture Hall",
    draftBadge: "Draft (Unpublished)",
  },
  deleteModal: {
    title: "Delete Recording?",
    description: "This will permanently delete the recording",
    cannotUndo: "This action cannot be undone.",
    cancel: "Cancel",
    confirm: "Delete",
    deleting: "Deleting…",
  },
  actions: {
    play: "Play recording",
    playUnavailable: "File not available",
    download: "Download recording",
    downloadUnavailable: "File not available",
    delete: "Delete recording",
    savedToDrive: "Saved to Drive",
    startSuccess: "Recording started",
    stopSuccess: "Recording stopped — processing upload…",
    deleteSuccess: "Recording deleted",
    deleteFailed: "Failed to delete recording.",
    viewRecordings: "View Recordings",
    uploadingToDrive: "Uploading to Google Drive...",
    uploadToDrive: "Upload to Drive",
  },
}

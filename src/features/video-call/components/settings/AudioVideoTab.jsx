import React, { useState, useEffect, useRef, useMemo } from "react"
import { Mic, Video, Volume2, Info } from "lucide-react"
import Dropdown from "@/shared/components/ui/Dropdown"
import { useMediaQuery } from "@/shared/hooks/useMediaQuery"
import MicTestVisualizer from "./MicTestVisualizer"
import {
  buildAudioConstraint,
  mapDevicesToOptions,
} from "@/shared/utils/mediaConstraintUtils"

const getCleanLabel = (str, fallback) => {
  if (!str) return fallback
  return str.replace(/^(Chọn|Select)\s+/i, "")
}

const stripTrailingDots = (str) => (str ? str.replace(/\.+$/, "") : str)

const hasNamedDevice = (list) =>
  Array.isArray(list) && list.some((d) => Boolean(d?.label?.trim()))

const AudioVideoTab = ({
  waitingT = {},
  deviceSelection = {},
  localStream = null,
  isOpen = true,
}) => {
  const {
    devices = { audioinput: [], audiooutput: [], videoinput: [] },
    selectedMic,
    setSelectedMic,
    selectedSpeaker,
    setSelectedSpeaker,
    selectedCamera,
    setSelectedCamera,
  } = deviceSelection

  const [testMic, setTestMic] = useState(false)
  const isMobile = useMediaQuery("(max-width: 639px)")
  const audioRef = useRef(null)
  const testStreamRef = useRef(null)

  const isSinkSupported =
    typeof HTMLAudioElement !== "undefined" &&
    typeof HTMLAudioElement.prototype.setSinkId === "function"

  const systemDefaultLabel =
    waitingT.systemDefault || waitingT.systemDefaultSpeaker || "System default"

  const micList = devices.audioinput
  const speakerList = devices.audiooutput
  const cameraList = devices.videoinput
  const hasMics = Boolean(micList?.length)
  const hasSpeakers = Boolean(speakerList?.length)
  const hasCameras = Boolean(cameraList?.length)
  const isMicSelectable = hasNamedDevice(micList)
  const isSpeakerSelectable = isSinkSupported && hasNamedDevice(speakerList)
  const isCameraSelectable = hasNamedDevice(cameraList)

  const unknownDeviceLabel = waitingT.unknownDevice || "Unknown Device"
  const micPlaceholder = !hasMics
    ? stripTrailingDots(waitingT.micNotFound || "No microphone found")
    : isMicSelectable
      ? waitingT.selectMicrophone || "Select Microphone"
      : systemDefaultLabel
  const speakerPlaceholder = !isSinkSupported
    ? waitingT.systemDefaultSpeaker || "System Default Speaker"
    : !hasSpeakers
      ? stripTrailingDots(waitingT.speakerNotFound || "No speaker found")
      : isSpeakerSelectable
        ? waitingT.selectSpeaker || "Select Speaker"
        : systemDefaultLabel
  const cameraPlaceholder = !hasCameras
    ? stripTrailingDots(waitingT.cameraNotFound || "No camera found")
    : isCameraSelectable
      ? waitingT.selectCamera || "Select Camera"
      : unknownDeviceLabel

  const micOptions = useMemo(
    () =>
      mapDevicesToOptions(
        micList,
        null,
        true,
        systemDefaultLabel,
        waitingT.unknownDevice,
      ),
    [micList, systemDefaultLabel, waitingT.unknownDevice],
  )
  const speakerOptions = useMemo(
    () =>
      mapDevicesToOptions(
        speakerList,
        null,
        true,
        systemDefaultLabel,
        waitingT.unknownDevice,
      ),
    [speakerList, systemDefaultLabel, waitingT.unknownDevice],
  )
  const cameraOptions = useMemo(
    () =>
      mapDevicesToOptions(
        cameraList,
        null,
        false,
        systemDefaultLabel,
        waitingT.unknownDevice,
      ),
    [cameraList, systemDefaultLabel, waitingT.unknownDevice],
  )

  const selectedMicLabel = hasMics
    ? micList.find((d) => d.deviceId === selectedMic)?.label ||
      systemDefaultLabel
    : micPlaceholder
  const selectedSpeakerLabel =
    isSinkSupported && hasSpeakers
      ? speakerList.find((d) => d.deviceId === selectedSpeaker)?.label ||
        systemDefaultLabel
      : speakerPlaceholder
  const selectedCameraLabel = hasCameras
    ? cameraList.find((d) => d.deviceId === selectedCamera)?.label ||
      waitingT.unknownDevice ||
      "Unknown Device"
    : cameraPlaceholder

  // Microphone playback test effect
  useEffect(() => {
    let cancelled = false

    const startTestStream = async () => {
      try {
        if (localStream) {
          if (audioRef.current && !cancelled) {
            audioRef.current.srcObject = localStream
          }
        } else {
          // Request temporary audio stream for testing
          const constraints = {
            audio: buildAudioConstraint(selectedMic),
          }
          const stream = await navigator.mediaDevices.getUserMedia(constraints)
          if (cancelled) {
            stream.getTracks().forEach((track) => track.stop())
            return
          }
          testStreamRef.current = stream
          if (audioRef.current) {
            audioRef.current.srcObject = stream
          }
        }
      } catch (err) {
        console.error("[AudioVideoTab] Failed to start mic test stream:", err)
      }
    }

    if (testMic && isOpen) {
      startTestStream()
    } else {
      if (audioRef.current) {
        audioRef.current.srcObject = null
      }
      if (testStreamRef.current) {
        testStreamRef.current.getTracks().forEach((track) => track.stop())
        testStreamRef.current = null
      }
    }

    return () => {
      cancelled = true
      if (testStreamRef.current) {
        testStreamRef.current.getTracks().forEach((track) => track.stop())
        testStreamRef.current = null
      }
    }
  }, [testMic, localStream, selectedMic, isOpen])

  // Speaker setSinkId effect
  useEffect(() => {
    if (audioRef.current && isSinkSupported && selectedSpeaker) {
      audioRef.current
        .setSinkId(selectedSpeaker)
        .catch((err) => console.error("[AudioVideoTab] setSinkId failed:", err))
    }
  }, [selectedSpeaker, isSinkSupported])

  // Reset test state when tab/modal closes
  useEffect(() => {
    if (!isOpen) {
      setTestMic(false)
    }
  }, [isOpen])

  return (
    <div className="pt-4 sm:pt-0 px-4 pb-4 flex flex-col h-full justify-between gap-6">
      {/* Device Selection Rows (Clean, Borderless) */}
      <div className="flex flex-col gap-4 sm:gap-0">
        {/* Microphone Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 sm:min-h-[56px]">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <Mic
              className="text-neutral-600 dark:text-[#AAAAAA] shrink-0"
              size={20}
            />
            <p className="text-sm sm:text-base font-medium text-neutral-900 dark:text-white truncate">
              {getCleanLabel(waitingT.selectMicrophone, "Microphone")}
            </p>
          </div>

          <Dropdown
            options={micOptions}
            value={selectedMic}
            onChange={(val) => setSelectedMic?.(val)}
            placeholder={micPlaceholder}
            ariaLabel={`${waitingT.selectMicrophone || "Microphone"}: ${selectedMicLabel}`}
            disabled={!isMicSelectable}
            fitContent={!isMobile}
            fullWidth={isMobile}
            className="w-full sm:w-auto shrink-0"
            align="right"
            roundedClass="rounded-full"
            dropdownClassName="w-max min-w-[220px] max-w-[min(480px,calc(100vw-32px))]"
          />
        </div>

        {/* Speaker Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 sm:min-h-[56px]">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <Volume2
              className="text-neutral-600 dark:text-[#AAAAAA] shrink-0"
              size={20}
            />
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-medium text-neutral-900 dark:text-white truncate">
                {getCleanLabel(waitingT.selectSpeaker, "Speaker")}
              </p>
              {!isSinkSupported && (
                <p className="text-[11px] text-gray-500 dark:text-[#AAAAAA] flex items-center gap-1 mt-0.5">
                  <Info
                    size={12}
                    className="shrink-0 text-amber-500"
                    aria-hidden="true"
                  />{" "}
                  {waitingT.speakerNotSupported ||
                    "Speaker selection is not supported in your browser."}
                </p>
              )}
            </div>
          </div>

          <Dropdown
            options={speakerOptions}
            value={selectedSpeaker}
            onChange={(val) => setSelectedSpeaker?.(val)}
            placeholder={speakerPlaceholder}
            ariaLabel={`${waitingT.selectSpeaker || "Speaker"}: ${selectedSpeakerLabel}`}
            disabled={!isSpeakerSelectable}
            fitContent={!isMobile}
            fullWidth={isMobile}
            className="w-full sm:w-auto shrink-0"
            align="right"
            roundedClass="rounded-full"
            dropdownClassName="w-max min-w-[220px] max-w-[min(480px,calc(100vw-32px))]"
          />
        </div>

        {/* Camera Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 sm:min-h-[56px]">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <Video
              className="text-neutral-600 dark:text-[#AAAAAA] shrink-0"
              size={20}
            />
            <p className="text-sm sm:text-base font-medium text-neutral-900 dark:text-white truncate">
              {getCleanLabel(waitingT.selectCamera, "Camera")}
            </p>
          </div>

          <Dropdown
            options={cameraOptions}
            value={selectedCamera}
            onChange={(val) => setSelectedCamera?.(val)}
            placeholder={cameraPlaceholder}
            ariaLabel={`${waitingT.selectCamera || "Camera"}: ${selectedCameraLabel}`}
            disabled={!isCameraSelectable}
            fitContent={!isMobile}
            fullWidth={isMobile}
            className="w-full sm:w-auto shrink-0"
            align="right"
            roundedClass="rounded-full"
            dropdownClassName="w-max min-w-[220px] max-w-[min(480px,calc(100vw-32px))]"
          />
        </div>
      </div>

      {/* Mic Test Visualizer Section (Separated by subtle border line) */}
      <MicTestVisualizer
        testMic={testMic}
        onToggleTest={() => setTestMic(!testMic)}
        stream={testStreamRef.current || localStream}
        selectedMic={selectedMic}
        label={waitingT.testMic || "Test mic"}
        stopLabel={waitingT.stopTest || "Stop testing"}
        hint={waitingT.micTestHint}
        listeningLabel={waitingT.micTestListening}
        detectedLabel={waitingT.micTestDetected}
      />

      <audio
        ref={audioRef}
        autoPlay
        playsInline
        muted={true}
        className="hidden"
      />
    </div>
  )
}

export default AudioVideoTab

import { useCallback, useEffect, useRef, useState } from 'react'

export const maxVoiceRecordingSeconds = 300

const preferredMimeTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']

export function formatVoiceDuration(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

function pickMimeType() {
  if (typeof MediaRecorder === 'undefined') return ''
  return preferredMimeTypes.find((type) => MediaRecorder.isTypeSupported(type)) ?? ''
}

function extensionFor(mimeType: string) {
  if (mimeType.includes('ogg')) return 'ogg'
  if (mimeType.includes('mp4')) return 'm4a'
  return 'webm'
}

/**
 * Records microphone audio with MediaRecorder. When recording stops (manually or at the
 * time limit) the result is passed to `onRecorded` as a File. Cancelling discards it.
 */
export function useVoiceRecorder(onRecorded: (file: File) => void) {
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState('')
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const mimeTypeRef = useRef('')
  const timerRef = useRef<number | undefined>(undefined)
  const startingRef = useRef(false)
  const onRecordedRef = useRef(onRecorded)

  useEffect(() => {
    onRecordedRef.current = onRecorded
  }, [onRecorded])

  const releaseDevices = useCallback(() => {
    window.clearInterval(timerRef.current)
    timerRef.current = undefined
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    recorderRef.current = null
    setRecording(false)
    setElapsed(0)
  }, [])

  const finish = useCallback((keep: boolean) => {
    const recorder = recorderRef.current
    if (!recorder) return
    recorder.onstop = () => {
      const type = mimeTypeRef.current || recorder.mimeType || 'audio/webm'
      const blob = new Blob(chunksRef.current, { type })
      chunksRef.current = []
      releaseDevices()
      if (keep && blob.size > 0) {
        onRecordedRef.current(new File([blob], `ghi-am-${Date.now()}.${extensionFor(type)}`, { type }))
      }
    }
    if (recorder.state !== 'inactive') recorder.stop()
    else recorder.onstop?.(new Event('stop'))
  }, [releaseDevices])

  const start = useCallback(async () => {
    if (startingRef.current || recorderRef.current) return
    setError('')
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Trình duyệt này không hỗ trợ ghi âm.')
      return
    }

    startingRef.current = true
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setError('Không thể truy cập micro. Hãy kiểm tra quyền micro của trình duyệt.')
      return
    } finally {
      startingRef.current = false
    }

    const mimeType = pickMimeType()
    let recorder: MediaRecorder
    try {
      recorder = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 64_000 } : undefined)
    } catch {
      stream.getTracks().forEach((track) => track.stop())
      setError('Không thể bắt đầu ghi âm.')
      return
    }

    chunksRef.current = []
    mimeTypeRef.current = recorder.mimeType || mimeType
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data)
    }
    recorder.onerror = () => {
      setError('Ghi âm bị gián đoạn. Vui lòng thử lại.')
      finish(false)
    }
    recorder.start(1000)

    const startedAt = Date.now()
    streamRef.current = stream
    recorderRef.current = recorder
    setRecording(true)
    timerRef.current = window.setInterval(() => {
      const seconds = Math.floor((Date.now() - startedAt) / 1000)
      setElapsed(seconds)
      if (seconds >= maxVoiceRecordingSeconds) finish(true)
    }, 250)
  }, [finish])

  const stop = useCallback(() => finish(true), [finish])
  const cancel = useCallback(() => finish(false), [finish])

  // Release the microphone if the component unmounts mid-recording.
  useEffect(() => () => {
    window.clearInterval(timerRef.current)
    const recorder = recorderRef.current
    if (recorder) {
      recorder.onstop = null
      if (recorder.state !== 'inactive') recorder.stop()
    }
    streamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  return { recording, elapsed, error, start, stop, cancel }
}

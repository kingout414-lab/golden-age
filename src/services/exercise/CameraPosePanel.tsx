import { useEffect, useRef, useState } from 'react'
import { Camera, CameraOff, LoaderCircle, ShieldCheck, UserRound, X } from 'lucide-react'
import { Card } from '../../components/Card'

type Landmark = { x: number; y: number; visibility?: number }
type PoseTask = { detectForVideo(video: HTMLVideoElement, timestampMs: number): { landmarks?: Landmark[][] }; close(): void }
type MediaPipeModule = {
  FilesetResolver: { forVisionTasks(path: string): Promise<unknown> }
  PoseLandmarker: { createFromOptions(fileset: unknown, options: Record<string, unknown>): Promise<PoseTask> }
}

const visionVersion = '1.3.0'
const modelUrl = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
const joints = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
const connections: Array<[number, number]> = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]]

export default function CameraPosePanel() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const taskRef = useRef<PoseTask | null>(null)
  const frameRef = useRef<number | null>(null)
  const requestRef = useRef(0)
  const lastDetectionRef = useRef(0)
  const [cameraOn, setCameraOn] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('카메라를 켜면 어깨·팔꿈치·손목·골반·무릎 위치를 화면에 표시해요.')
  const [error, setError] = useState('')

  const stopCamera = () => {
    requestRef.current += 1
    if (frameRef.current != null) cancelAnimationFrame(frameRef.current)
    frameRef.current = null
    taskRef.current?.close(); taskRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    const context = canvasRef.current?.getContext('2d')
    if (context && canvasRef.current) context.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height)
    setCameraOn(false); setLoading(false)
    setMessage('카메라가 꺼졌어요. 영상은 기기에 저장되지 않습니다.')
  }

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) { setError('이 브라우저에서 카메라를 사용할 수 없어요. 최신 브라우저나 HTTPS 연결을 이용해 주세요.'); return }
    const requestId = ++requestRef.current
    setLoading(true); setError(''); setMessage('카메라 연결을 준비하고 있어요…')
    let stream: MediaStream | null = null
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } })
      if (requestId !== requestRef.current) { stream.getTracks().forEach((track) => track.stop()); return }
      streamRef.current = stream; setCameraOn(true)
      const video = videoRef.current
      if (!video) throw new Error('카메라 화면을 준비하지 못했어요.')
      video.srcObject = stream
      await video.play()

      setMessage('기기에서 자세 인식 모델을 준비하고 있어요…')
      const moduleUrl = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${visionVersion}/vision_bundle.mjs`
      const vision = await import(/* @vite-ignore */ moduleUrl) as MediaPipeModule
      if (requestId !== requestRef.current) { stream.getTracks().forEach((track) => track.stop()); return }
      const fileset = await vision.FilesetResolver.forVisionTasks(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${visionVersion}/wasm`)
      const task = await vision.PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: modelUrl, delegate: 'GPU' },
        runningMode: 'VIDEO', numPoses: 1,
        minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
      })
      if (requestId !== requestRef.current) { task.close(); stream.getTracks().forEach((track) => track.stop()); return }
      taskRef.current = task
      setMessage('화면 중앙에서 어깨와 무릎이 보이도록 맞춰 주세요.')
      runDetectionLoop()
    } catch (reason) {
      if (requestId !== requestRef.current) { stream?.getTracks().forEach((track) => track.stop()); return }
      if (!stream) setCameraOn(false)
      const failure = reason instanceof Error ? reason.message : ''
      const permissionError = reason instanceof DOMException && (reason.name === 'NotAllowedError' || reason.name === 'PermissionDeniedError')
      setError(permissionError ? '카메라 권한이 허용되지 않았어요. 권한 없이도 동작 설명과 운동 진행은 계속 이용할 수 있어요.' : `자세 인식 준비에 실패했어요${failure ? `: ${failure}` : '.'} 카메라 없이도 운동을 계속할 수 있어요.`)
      setMessage(stream ? '카메라는 켜져 있지만 관절 인식 모델을 불러오지 못했어요.' : '카메라가 연결되지 않았어요.')
    } finally {
      if (requestId === requestRef.current) setLoading(false)
    }
  }

  const runDetectionLoop = () => {
    const detect = (timestamp: number) => {
      const video = videoRef.current
      const task = taskRef.current
      if (!video || !task) return
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && timestamp - lastDetectionRef.current >= 110) {
        lastDetectionRef.current = timestamp
        try {
          const result = task.detectForVideo(video, performance.now())
          const landmarks = result.landmarks?.[0]
          if (landmarks?.length) {
            drawPose(landmarks)
            setMessage(getPoseFeedback(landmarks))
          } else {
            clearPose()
            setMessage('자세가 아직 보이지 않아요. 어깨와 무릎이 화면 안에 오도록 맞춰 주세요.')
          }
        } catch { setMessage('자세를 읽는 중이에요. 카메라 앞에서 편안히 기다려 주세요.') }
      }
      frameRef.current = requestAnimationFrame(detect)
    }
    frameRef.current = requestAnimationFrame(detect)
  }

  const drawPose = (landmarks: Landmark[]) => {
    const canvas = canvasRef.current
    const video = videoRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !video || !context) return
    const ratio = window.devicePixelRatio || 1
    const width = Math.max(1, video.clientWidth); const height = Math.max(1, video.clientHeight)
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio)
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.clearRect(0, 0, width, height)
    const sourceRatio = video.videoWidth / Math.max(1, video.videoHeight)
    const viewRatio = width / height
    const drawnWidth = viewRatio > sourceRatio ? height * sourceRatio : width
    const drawnHeight = viewRatio > sourceRatio ? height : width / sourceRatio
    const offsetX = (width - drawnWidth) / 2; const offsetY = (height - drawnHeight) / 2
    const point = (index: number) => {
      const landmark = landmarks[index]
      if (!landmark || (landmark.visibility ?? 1) < .35) return null
      return { x: offsetX + landmark.x * drawnWidth, y: offsetY + landmark.y * drawnHeight }
    }
    context.strokeStyle = '#f0dca9'; context.lineWidth = 4; context.lineCap = 'round'
    for (const [start, end] of connections) {
      const a = point(start); const b = point(end)
      if (!a || !b) continue
      context.beginPath(); context.moveTo(a.x, a.y); context.lineTo(b.x, b.y); context.stroke()
    }
    for (const index of joints) {
      const joint = point(index)
      if (!joint) continue
      context.beginPath(); context.arc(joint.x, joint.y, 5, 0, Math.PI * 2); context.fillStyle = '#a98748'; context.fill()
      context.lineWidth = 2; context.strokeStyle = '#fff'; context.stroke()
    }
  }

  const clearPose = () => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height)
  }

  useEffect(() => () => {
    requestRef.current += 1
    if (frameRef.current != null) cancelAnimationFrame(frameRef.current)
    taskRef.current?.close()
    streamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  return <Card className="exercise-camera-card">
    <div className="exercise-section-heading"><span className="exercise-section-icon"><Camera size={22} /></span><div><h2>내 자세 살펴보기</h2><p>카메라로 관절 위치를 표시해요. 점수나 진단을 제공하지 않아요.</p></div></div>
    {!cameraOn && <div className="exercise-camera-consent"><div className="exercise-camera-placeholder"><UserRound size={48} /><strong>카메라 자세 확인</strong><span>실제 강사 영상 비교 기능은 아직 준비 중이에요.</span></div><div className="exercise-consent-copy"><ShieldCheck size={20} /><p>영상은 브라우저 안에서 처리하며 저장하거나 서버로 전송하지 않습니다. MediaPipe 사용 통계는 Google에 전송될 수 있어요. 카메라 사용에 동의할 때만 시작해 주세요.</p></div><button className="exercise-button exercise-button--secondary" onClick={startCamera} disabled={loading}>{loading ? <><LoaderCircle size={19} className="exercise-spin" />카메라 준비 중</> : <><Camera size={19} />동의하고 카메라 시작</>}</button></div>}
    {cameraOn && <><div className="exercise-camera-view"><video ref={videoRef} className="exercise-camera-video" muted playsInline aria-label="기기에서 처리되는 카메라 미리보기" /><canvas ref={canvasRef} className="exercise-pose-canvas" aria-hidden="true" /><span className="exercise-camera-local"><ShieldCheck size={15} />기기에서 처리 중</span></div><p className="exercise-pose-feedback" role="status">{message}</p><button className="exercise-button exercise-button--secondary" onClick={stopCamera}><CameraOff size={19} />카메라 끄기 <X size={16} /></button></>}
    {error && <p className="exercise-camera-error" role="alert">{error}</p>}
    <p className="exercise-camera-footnote">어깨·팔꿈치·손목·골반·무릎 관절 위치만 표시합니다. 화면 중앙에서 상체가 보이도록 카메라를 놓아 주세요.</p>
  </Card>
}

function getPoseFeedback(landmarks: Landmark[]) {
  const required = [11, 12, 13, 14, 15, 16, 23, 24]
  if (required.some((index) => (landmarks[index]?.visibility ?? 0) < .35)) return '상체가 잘 보이도록 카메라를 맞춰 주세요.'
  const shoulders = [landmarks[11], landmarks[12]]
  const center = (shoulders[0].x + shoulders[1].x) / 2
  if (center < .28 || center > .72) return '화면 중앙에서 운동해 주세요.'
  return '자세가 잘 인식되고 있어요. 편안한 범위에서 천천히 움직여 보세요.'
}

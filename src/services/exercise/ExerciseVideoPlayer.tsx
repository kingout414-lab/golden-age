import { useState } from 'react'
import { ExternalLink, PlayCircle, TriangleAlert } from 'lucide-react'
import { Card } from '../../components/Card'
import type { ExerciseVideo } from './exerciseVideos'

export default function ExerciseVideoPlayer({ video }: { video: ExerciseVideo }) {
  const [embedFailed, setEmbedFailed] = useState(false)

  return <Card className="exercise-video-card">
    <div className="exercise-youtube-heading">
      <span className="exercise-video-icon"><PlayCircle size={30} /></span>
      <div><strong>{video.title}</strong><span>{video.channel}</span></div>
    </div>
    <div className="exercise-youtube-frame-wrap">
      <iframe
        className="exercise-youtube-frame"
        src={`https://www.youtube.com/embed/${video.videoId}?rel=0&playsinline=1`}
        title={`${video.title} - ${video.channel}`}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
        onError={() => setEmbedFailed(true)}
      />
    </div>
    <div className="exercise-video-caption"><span className="exercise-live-dot" />YouTube 공식 플레이어</div>
    <div className={`exercise-youtube-fallback${embedFailed ? ' is-error' : ''}`} role="status">
      {embedFailed ? <TriangleAlert size={17} /> : <ExternalLink size={16} />}
      <span>{embedFailed ? '영상 임베드에 실패했어요. YouTube에서 직접 열어 주세요.' : '영상이 재생되지 않으면 YouTube에서 확인해 주세요.'}</span>
      <a href={`https://www.youtube.com/watch?v=${video.videoId}`} target="_blank" rel="noreferrer">YouTube에서 보기</a>
    </div>
  </Card>
}

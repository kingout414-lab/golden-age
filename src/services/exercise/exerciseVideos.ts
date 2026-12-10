export type ExerciseVideo = {
  videoId: string
  title: string
  channel: string
}

/** Official YouTube video IDs selected for each exercise program. */
export const exerciseVideos: Record<string, ExerciseVideo> = {
  stretch: {
    videoId: 'M1mVwL3NV6c',
    title: '안동역에서 - 수건 활용 의자체조',
    channel: '실버주주',
  },
  chair: {
    videoId: 'gN3xapwUFss',
    title: '빈손 - 마이진 의자체조',
    channel: '노원시니어유튜브 100세청춘',
  },
  upper: {
    videoId: 'F4LcPwd7oj8',
    title: '어머나 - 굳은 어깨와 굽은 등 싹 펴주는 10분 의자체조',
    channel: '실버주주',
  },
  lower: {
    videoId: 'Bi9D8JfI8iY',
    title: '하루 5분! 앉아서 무릎·다리 힘 키우는 초간단 하체 근력운동',
    channel: '실버주주',
  },
}

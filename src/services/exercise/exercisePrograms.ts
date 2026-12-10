export type ExerciseMove = { title: string; description: string; durationSeconds: number }
export type ExerciseProgram = { id: string; title: string; description: string; durationMinutes: number; difficulty: string; focus: string; moves: ExerciseMove[] }

export const exercisePrograms: ExerciseProgram[] = [
  {
    id: 'stretch', title: '가벼운 스트레칭', description: '목과 어깨부터 팔, 상체까지 부드럽게 풀어 보세요.', durationMinutes: 5, difficulty: '아주 쉬움', focus: '목 · 어깨 · 상체',
    moves: [
      { title: '편안한 호흡', description: '등을 편하게 세우고 코로 천천히 숨을 들이마신 뒤 내쉬어요.', durationSeconds: 45 },
      { title: '목 옆으로 기울이기', description: '정면을 바라보고 고개를 한쪽으로 살짝 기울인 뒤 돌아와요. 손으로 누르지 말고 불편하면 쉬어 주세요.', durationSeconds: 45 },
      { title: '어깨 풀기', description: '어깨를 귀 쪽으로 가볍게 올렸다가 편안히 내려놓아요.', durationSeconds: 50 },
      { title: '팔 뻗기', description: '한쪽 팔을 앞으로 뻗고 반대 손으로 팔꿈치 위를 가볍게 받쳐요.', durationSeconds: 60 },
      { title: '가슴 열기', description: '팔을 몸 옆으로 조금 벌려 가슴 앞을 편안하게 열어 주세요.', durationSeconds: 55 },
      { title: '마무리 호흡', description: '힘을 빼고 편하게 숨 쉬며 몸의 느낌을 살펴봐요.', durationSeconds: 50 },
    ],
  },
  {
    id: 'chair', title: '의자 체조', description: '튼튼한 의자에 앉아 팔과 다리를 천천히 움직여요.', durationMinutes: 7, difficulty: '쉬움', focus: '앉은 자세 · 팔 · 다리',
    moves: [
      { title: '발끝 당기기', description: '의자에 등을 기대고 발끝을 몸 쪽으로 당겼다가 내려놓아요.', durationSeconds: 50 },
      { title: '무릎 펴기', description: '한쪽 무릎을 천천히 펴서 발을 들어 올린 뒤 편하게 내려요.', durationSeconds: 60 },
      { title: '팔 앞으로 뻗기', description: '두 팔을 가슴 높이까지 천천히 올렸다가 내려요.', durationSeconds: 55 },
      { title: '팔꿈치 접기', description: '팔꿈치를 옆구리에 두고 손을 어깨 쪽으로 천천히 당겨요.', durationSeconds: 55 },
      { title: '발목 돌리기', description: '한 발씩 가볍게 들어 발목을 작은 원으로 천천히 움직여요.', durationSeconds: 60 },
    ],
  },
  {
    id: 'upper', title: '상체 운동', description: '어깨와 팔을 움직여 상체를 부드럽게 깨워요.', durationMinutes: 6, difficulty: '쉬움', focus: '어깨 · 팔 · 가슴',
    moves: [
      { title: '어깨 들어 올리기', description: '어깨를 천천히 올리고 잠깐 멈춘 뒤 부드럽게 내려요.', durationSeconds: 50 },
      { title: '팔 옆으로 열기', description: '팔을 몸 옆에서 편안한 높이까지만 벌렸다가 모아요.', durationSeconds: 60 },
      { title: '손목 풀기', description: '팔을 편안히 두고 손목과 손가락을 천천히 움직여요.', durationSeconds: 50 },
      { title: '가슴 앞 모으기', description: '양손을 가슴 앞에서 모았다가 팔꿈치를 편안히 벌려요.', durationSeconds: 55 },
      { title: '어깨 쉬어가기', description: '팔을 내려놓고 천천히 숨을 쉬며 어깨 힘을 풀어요.', durationSeconds: 50 },
    ],
  },
  {
    id: 'lower', title: '하체 운동', description: '앉은 자세로 발목과 무릎을 가볍게 움직여요.', durationMinutes: 6, difficulty: '아주 쉬움', focus: '의자 · 무릎 · 발목',
    moves: [
      { title: '발뒤꿈치 들기', description: '발끝은 바닥에 둔 채 뒤꿈치를 천천히 들었다 내려요.', durationSeconds: 50 },
      { title: '발끝 들기', description: '뒤꿈치를 바닥에 둔 채 발끝만 살짝 들어 올려요.', durationSeconds: 50 },
      { title: '무릎 펴기', description: '한쪽 다리를 편안한 높이까지만 들어 천천히 펴요.', durationSeconds: 60 },
      { title: '무릎 번갈아 들기', description: '앉은 자세에서 한쪽씩 무릎을 조금 들어 올려요.', durationSeconds: 55 },
      { title: '편안한 마무리', description: '두 발을 바닥에 두고 편안하게 호흡하며 마무리해요.', durationSeconds: 50 },
    ],
  },
]

export function getExerciseProgram(id: string) { return exercisePrograms.find((program) => program.id === id) }

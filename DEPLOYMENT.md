# GOLDEN AGE GitHub Pages 배포

## 배포 흐름

1. 코드를 GitHub 저장소에 올립니다.
2. 저장소의 **Settings → Pages → Build and deployment → Source**에서 **GitHub Actions**를 선택합니다.
3. `main` 또는 `master` 브랜치에 변경 사항을 올리면 `.github/workflows/deploy-pages.yml`이 빌드 후 사이트를 배포합니다.
4. 배포가 끝나면 저장소의 **Settings → Pages**에 표시되는 주소를 공유하면 누구나 볼 수 있습니다.

저장소 이름에 맞춰 Vite의 기본 경로가 자동 설정되며, `/app/...` 서비스 주소도 새로고침 후 열리도록 구성했습니다.

## AI 고양이 서버 연결

GitHub Pages는 정적 파일만 제공하므로 Gemini API 키를 안전하게 보관할 수 없습니다. 이 저장소의 `api/chat.ts`는 Vercel 서버리스 함수로 배포하며, 브라우저에는 키가 전달되지 않습니다.

현재 함수는 `gemini-3.5-flash-lite`를 사용합니다. Gemini 2.5 Flash는 현재 API 문서에서 이전 모델로 안내되어 새 연결에는 사용하지 않습니다.

1. Vercel에서 이 GitHub 저장소를 새 프로젝트로 가져옵니다. 프레임워크는 Vite로 자동 감지되며, 함수 주소가 포함된 Vercel 도메인을 확인합니다.
2. Vercel 프로젝트의 **Settings → Environment Variables**에 다음 값을 추가합니다.
   - `GEMINI_API_KEY`: Google AI Studio에서 발급한 Gemini API 키. Secret으로 등록하고 프론트엔드나 GitHub Pages 변수에 넣지 않습니다.
   - `ALLOWED_ORIGINS`: `https://kingout414-lab.github.io,http://localhost:5173` (실서비스 origin을 정확히 입력합니다.)
3. Vercel 프로젝트를 다시 배포합니다. API 주소는 `https://<프로젝트>.vercel.app/api/chat` 형식입니다.
4. GitHub 저장소 **Settings → Secrets and variables → Actions → Variables**에 `VITE_CHAT_API_URL`을 추가하고 위의 API 주소를 값으로 넣습니다. 이 값은 API 키가 아닌 공개 주소입니다.
5. GitHub Actions에서 **Deploy GOLDEN AGE to GitHub Pages → Run workflow**를 실행해 Pages 프론트엔드를 다시 빌드합니다.

대화 전송은 사용자가 챗창의 동의 항목을 선택하고 보내기를 눌렀을 때만 진행됩니다. 최근 대화와 사용자가 직접 기억으로 저장한 내용만 답변 생성 요청에 포함되며, 골든에이지 앱은 대화 내용을 서버나 데이터베이스에 저장하지 않습니다. 기록 저장은 별도 선택이며 브라우저 기기에만 보관합니다. Google은 무료 Gemini API 입력과 응답을 제품 개선에 사용하거나 검토할 수 있으므로 민감한 개인정보를 보내지 않도록 화면에 알립니다. [Gemini 데이터 사용 안내](https://ai.google.dev/gemini-api/terms#data-use-unpaid)

이 배포는 아직 Vercel 프로젝트와 Gemini 키가 설정되지 않았다면 AI 응답을 만들지 않습니다. 설정 전에는 챗창이 연결되지 않았음을 표시합니다. 실제 AI 응답 확인은 Vercel 키 등록과 Pages 주소 설정 이후에 가능합니다.

## 참고

- API 키는 `.env.local`에 넣어 프론트엔드 번들로 빌드하지 않습니다. `.env.local`은 Git에서 계속 제외됩니다.
- 지도 검색, 보행 경로, 날씨는 기존처럼 브라우저에서 외부 공개 서비스를 조회합니다.

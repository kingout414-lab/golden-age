# GOLDEN AGE GitHub Pages 배포

## 배포 흐름

1. 코드를 GitHub 저장소에 올립니다.
2. 저장소의 **Settings → Pages → Build and deployment → Source**에서 **GitHub Actions**를 선택합니다.
3. `main` 또는 `master` 브랜치에 변경 사항을 올리면 `.github/workflows/deploy-pages.yml`이 빌드 후 사이트를 배포합니다.
4. 배포가 끝나면 저장소의 **Settings → Pages**에 표시되는 주소를 공유하면 누구나 볼 수 있습니다.

저장소 이름에 맞춰 Vite의 기본 경로가 자동 설정되며, `/app/...` 서비스 주소도 새로고침 후 열리도록 구성했습니다.

## 참고

- 이 버전에는 Gemini 대화 서버와 API 키가 포함되지 않습니다. 고양이는 화면에서 캐릭터로 표시되며, 챗봇 입력은 전송되지 않는다고 안내합니다.
- `.env.local`의 API 키는 이 프로젝트에 필요하지 않습니다. 이 파일은 Git에서 계속 제외됩니다.
- 지도 검색, 보행 경로, 날씨는 기존처럼 브라우저에서 외부 공개 서비스를 조회합니다.

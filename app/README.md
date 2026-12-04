# core-infl 체험 앱

이 프로젝트 폴더에서 node serve.cjs를 실행하고 http://localhost:5191/app/index.html 로 접속한다. 외부 체험 배포는 https://core-infl.vercel.app/app/index.html 이다.

가상 크리에이터 160명의 검색·필터·발견·표 보기, 보드, 캠페인, 제안·출고·업로드·정산 시뮬레이션, 규칙 기반 core-infl AI를 제공한다. 이미지 검색은 무드 색상 데모이며 실제 이미지 분석을 수행하지 않는다. 가상 데이터와 실제 기능의 경계는 화면에서 표시한다.

shared/data.js의 CoreInflData와 shared/workspaces.js를 어드민과 공유한다. 기본 저장 키는 core-infl-v1, 크리에이터 데이터는 core-infl-directory-v1이다. 같은 출처에서 구 버전 저장소를 새 이름으로 복사하며 기존 키와 데이터는 삭제하지 않는다. 다른 배포 주소의 브라우저 저장소는 자동 이전되지 않는다.

12종 자체 생성 예시 미디어를 재사용한다. 실제 Instagram·AI·결제·서버 인증은 연결하지 않았다. 실제 계정 기반 서비스는 별도 service/와 server/에서 실행한다. 운영 방법은 ../SERVICE.md를 따른다.

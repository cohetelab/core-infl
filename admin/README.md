# core-infl 어드민

서비스 운영자와 브랜드 담당자를 위한 체험 운영 콘솔이다. 이 프로젝트 폴더에서 node serve.cjs를 실행하고 http://localhost:5191/admin/index.html 로 접속한다. 외부 주소는 https://core-infl.vercel.app/admin/index.html 이다.

운영자 모드는 전체 브랜드·크리에이터를, 브랜드 담당자 모드는 선택 워크스페이스의 캠페인·제안·문의·시뮬레이션 잔액을 관리한다. 역할 전환은 체험 기능이며 서버 접근 권한을 의미하지 않는다. 모든 체험 데이터는 브라우저 localStorage에 저장한다.

shared/data.js의 CoreInflData를 앱과 공유한다. core-infl-directory-v1은 크리에이터, core-infl-v1은 기본 브랜드, core-infl-admin-registry-v1은 추가 브랜드 목록, core-infl-admin-ui-v1은 선택 상태를 저장한다. LUNE BEAUTY·OND SKIN·MORI LAB은 샘플 브랜드다. 같은 출처의 이전 저장 데이터를 복사하되 원본 데이터는 삭제하지 않는다.

크리에이터 편집·숨김, 브랜드 등록, 캠페인 관리, 문의 답변, CSV 내보내기를 제공한다. CSV 접두사는 core-infl이다. 실제 결제·지급·메일 발송은 없다. 실제 서버 인증과 프로필 승인 기능은 ../SERVICE.md를 따른다.

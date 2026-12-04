# 실행·배포 안내

이 문서는 현재 코드의 실행 구조를 설명합니다. Vercel에 배포한 체험 앱과 SQLite 서버 서비스는 서로 다른 배포 대상입니다.

## 로컬

Node.js 24.14 이상에서 `npm test`, `npm start` 또는 `npm run demo`를 실행합니다. 서버 설정은 `.env.example`을 참고합니다. `.env` 자동 로더는 없으므로 PowerShell `$env:...` 또는 호스팅 환경변수를 사용합니다.

| 환경변수 | 기본값 | 용도 |
|---|---|---|
| PORT | 5192 | 서비스 HTTP 포트 |
| HOST | 127.0.0.1 | 바인딩 주소 |
| APP_ORIGIN | http://localhost:PORT | 브라우저 접속 출처·초대 링크 기준 |
| DATABASE_PATH | 프로젝트/data/core-infl.sqlite | SQLite 파일 |
| NODE_ENV | 미설정 | production이면 HTTPS origin 필수·Secure 쿠키 |
| DEMO_PASSWORD | 없음 | deploy/middleware.js의 체험 접속 비밀번호 |

`DEMO_PASSWORD`는 실제 서비스 계정 비밀번호가 아닙니다. 루트 서버의 기본 운영자도 없습니다. 운영자 생성 시 비밀번호는 CLI 인자 대신 stdin으로 전달합니다. 자세한 명령은 [SERVICE.md](../SERVICE.md)를 따릅니다.

## 체험 앱·어드민 배포

```powershell
npm run build:demo
cd deploy
npm ci
# Vercel CLI가 설치되고 프로젝트에 로그인된 환경에서 실행
vercel link
# DEMO_PASSWORD는 호스팅 환경변수로 별도 설정
vercel --prod
```

`scripts/prepare-demo.cjs`가 앱·어드민·공통 코드·예시 미디어만 deploy/site에 복사합니다. 생성 디렉터리와 .vercel 계정 연결 파일은 Git에서 제외합니다. deploy/vercel.json은 site를 결과 디렉터리로 지정합니다. 저장소에 호스팅 인증 정보는 없습니다.

배포된 현재 주소는 https://core-infl.vercel.app 입니다. 팀의 프로젝트 연결·도메인 권한은 저장소 복제만으로 이전되지 않습니다. 배포 전 HTTP Basic 환경변수를 설정하고, 배포 후 인증 없는 요청 거부와 승인된 접속 성공을 확인합니다.

## 계정 기반 서비스 호스팅

현재 서버는 일반 프로세스와 영속 SQLite 파일을 전제로 합니다. 위 정적 체험 배포만으로 service/와 server/가 외부에 제공되는 것은 아닙니다.

Node 24.14 이상을 실행할 호스트, 영속 디스크, HTTPS 리버스 프록시, 정확한 APP_ORIGIN, 프로세스 재시작·모니터링, 접근 제한 백업 저장소를 준비해야 합니다. production에서 APP_ORIGIN은 HTTPS여야 합니다. 다중 인스턴스·분산 DB·무중단 마이그레이션 구성은 구현하지 않았습니다.

운영 전 이메일 소유권 인증·비밀번호 복구·개인정보 및 이용약관·운영자 추가 보호·계정 삭제·정기 백업과 복원 연습을 완료해야 합니다. 실제 Instagram·결제·메일 발송은 별도 연동 작업입니다.

## 백업·검증

`npm run backup -- <목적지>`로 온라인 백업을 생성합니다. 기존 목적지는 덮어쓰지 않습니다. 복원은 서버 중지 후 현재 DB·WAL·SHM을 별도 보관한 상태에서 수행합니다. 실행 중 DB 파일만 단순 복사하지 않습니다.

`npm test`는 임시 DB를 사용합니다. API의 상태·권한과 영속성을 검사하며 실제 운영 DB는 수정하지 않습니다. 접속 비밀번호, 세션·초대 원문 토큰, 실제 DB·백업은 Git에 올리지 않습니다.

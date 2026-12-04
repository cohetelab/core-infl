# core-infl

브랜드와 크리에이터의 탐색·보드·캠페인 제안·협업 관리를 위한 웹 앱입니다.

[체험 앱](https://core-infl.vercel.app/app/index.html) · [체험 어드민](https://core-infl.vercel.app/admin/index.html)

배포된 체험 앱은 별도 접속 인증을 사용합니다. 접속 비밀번호와 운영 계정은 저장소에 포함하지 않습니다.

## 두 가지 실행 모드

| 모드 | 실행 | 주소 | 데이터 |
|---|---|---|---|
| 계정 기반 서비스 베타 | `npm start` | http://localhost:5192/service/ | SQLite·서버 세션 |
| 체험 앱 | `npm run demo` | http://localhost:5191/app/index.html | 가상 데이터·localStorage |
| 체험 어드민 | 위와 동일 | http://localhost:5191/admin/index.html | 가상 데이터·localStorage |

서비스 베타와 체험 앱은 별도 구현입니다. 체험 앱의 가상 크리에이터·잔액·정산·AI는 실제 서비스 데이터가 아닙니다. 현재 외부 배포는 체험 앱·어드민이며, 계정 기반 서비스는 별도 호스팅이 필요합니다.

## 시작하기

Node.js **24.14 이상**이 필요합니다. 루트 서버는 외부 npm 의존성이 없어 바로 실행할 수 있습니다. 이 버전의 SQLite API는 experimental 경고를 표시할 수 있습니다.

```powershell
git clone https://github.com/cohetelab/core-infl.git
cd core-infl
npm test
npm start
```

첫 실행 시 `data/core-infl.sqlite`가 생성됩니다. 기본 운영자나 공통 계정은 없습니다. 운영자 생성·백업은 [운영 가이드](SERVICE.md)를 따릅니다. PowerShell 환경에서는 `.env.example`을 참고하여 환경변수를 직접 설정합니다. 서버는 `.env` 파일을 자동으로 읽지 않습니다.

```powershell
$env:PORT = '5192'
$env:HOST = '127.0.0.1'
$env:APP_ORIGIN = 'http://localhost:5192'
npm start
```

## 문서

- [기능·권한·상태 명세](docs/SPEC.md)
- [HTTP API 명세](docs/API.md)
- [구조·데이터 모델](docs/ARCHITECTURE.md)
- [실행·배포 안내](docs/DEPLOYMENT.md)
- [운영 가이드](SERVICE.md)
- [제품 기준](PRODUCT.md) · [디자인 기준](DESIGN.md)
- [체험 앱 안내](app/README.md) · [어드민 안내](admin/README.md)

## 검증과 제한

`npm test`는 임시 DB로 계정·브랜드 격리·제안·보드·알림·재시작 등을 검사하며 현재 **89개 테스트**가 있습니다. 테스트 DB는 실제 서비스 DB와 분리합니다.

이메일 인증·비밀번호 복구·Instagram 연동·실제 AI·결제·지급·전자 계약·팀원 초대는 아직 제공하지 않습니다. 실제 사용자 서비스 출시는 운영·개인정보·복구 체계를 추가한 후 진행해야 합니다.

DB, 백업, 환경변수, 배포 계정 연결 파일, 비공개 검증 캡처는 Git에서 제외합니다. 이 저장소에는 별도 오픈소스 라이선스를 부여하지 않았습니다.

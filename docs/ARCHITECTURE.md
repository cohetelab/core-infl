# 구조·데이터 모델

## 구성

```text
app/ + admin/ + shared/ ── localStorage (체험)
service/ ── 동일 출처 HTTP API ── server/ ── SQLite (계정 기반 베타)
deploy/ ── 생성된 체험 정적 파일 + HTTP Basic 미들웨어
```

서버는 Node 내장 HTTP·crypto·sqlite를 사용합니다. service/는 서버가 허용한 정적 파일만 제공하며 DB·문서·체험 어드민을 서비스 서버 경로에 노출하지 않습니다. 브라우저의 권한 표시와 별개로 모든 데이터 접근은 서버가 다시 검사합니다.

| 파일 | 책임 |
|---|---|
| server/store.cjs | 스키마·추가 마이그레이션, 준비된 SQL 실행, 트랜잭션, 해시 |
| server/server.cjs | 정적 허용 목록, 세션·권한·입력 검사, 협업·계정·알림 API |
| server/directory.cjs | 브랜드 전용 디렉터리·보드·일괄 제안 |
| server/operator.cjs | stdin 비밀번호로 신규 운영자 생성 |
| server/backup.cjs | SQLite 온라인 백업 |
| service/service.js | 인증·역할별 화면, 캠페인·협업·계정·알림 |
| service/discovery.js | 서버 탐색·다중 선택·보드·일괄 제안 UI |
| shared/data.js, workspaces.js | 체험 데이터·워크스페이스·저장 이름 이전 |

## 테이블

| 테이블 | 키·주요 필드 | 관계·불변 조건 |
|---|---|---|
| users | id, email, name, password, role, created | email 고유. role은 brand/creator/operator |
| brands | id, name | 브랜드 소유 범위 |
| memberships | user_id, brand_id | 사용자당 브랜드 1개 |
| profiles | user_id, handle, bio, status, review_note | pending/approved/rejected |
| sessions | token, user_id, expires, created | 원문 세션 대신 해시 저장 |
| campaigns | id, brand_id, name, brief, created | 소속 브랜드 |
| proposals | id, campaign_id, creator_id, fee, status, token, expires, created, responded, content_url, content_status, review_note | 캠페인·수신자 조합 고유, fee ≥ 0, token 해시 고유 |
| messages | id, proposal_id, sender_id, body, created | 제안 당사자만 읽기·쓰기 |
| boards | id, brand_id, name, created, updated | 브랜드·이름 고유, 이름 NOCASE |
| board_items | board_id, creator_id, created | 복합 기본 키. 보드 삭제 시 관계 삭제 |
| notifications | id, user_id, type, title, body, href, created, read_at | 사용자별 페이징·미읽음 인덱스 |
| audit | id, actor, action, target, created | 업무 변경 감사 기록 |
| limits | key, count, reset | 요청 제한 영속화 |

외래 키를 활성화하고 WAL 모드를 사용합니다. sessions.created는 기존 스키마에 없는 경우만 추가합니다. 보드·알림 테이블도 없는 경우 생성하며 기존 데이터를 삭제하지 않습니다. 모든 마이그레이션을 추적하는 별도 버전 관리기는 아직 없습니다.

## 상태 전이

```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> accepted: 수신자가 만료 전 수락
  pending --> declined: 수신자가 만료 전 거절
```

만료는 별도 status 값이 아니라 expires와 현재 시각으로 판단합니다. pending 상태의 링크 갱신은 token/expires를 교체합니다. 콘텐츠 상태는 초기 빈 문자열 → submitted → approved 또는 revision이며 revision에서 다시 submitted로 제출할 수 있습니다.

## 데이터·보안 경계

비밀번호는 salt와 scrypt, 세션·초대 코드는 SHA-256 해시로 저장합니다. 쿠키는 HttpOnly·SameSite=Strict이며 production에서는 Secure를 추가합니다. POST의 정확한 Origin·JSON 검사, 준비된 SQL, HTML 출력 이스케이프, 응답 CSP와 no-store를 적용합니다.

DB 파일 자체 암호화, 운영자 MFA, 이메일 소유권 인증, 개인정보 삭제·보존 정책 자동화는 없습니다. 브라우저 체험 데이터의 역할 전환을 서버 보안으로 간주하면 안 됩니다. 운영 시 호스트·파일·백업 접근 권한을 별도로 관리해야 합니다.

DB·환경변수·비공개 캡처·Vercel 계정 연결 파일은 저장소에 포함하지 않습니다. 같은 출처의 이전 저장 키는 체험 앱에서 새 namespace로 복사하고 기존 키는 지우지 않습니다. 다른 출처의 localStorage에는 접근할 수 없으므로 배포 주소 변경 시 자동 이전되지 않습니다.

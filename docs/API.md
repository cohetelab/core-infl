# HTTP API 명세

기준일: 2026-12-04. server/server.cjs와 server/directory.cjs의 현재 계약입니다. 체험 앱은 이 API를 사용하지 않습니다.

## 공통 계약

서비스와 같은 출처에서 `/api`를 호출합니다. JSON 응답, 쿠키 `core_infl_session`을 사용합니다. 로그인·가입·me 외의 API는 로그인해야 합니다. 아래 표의 경로는 `/api`를 생략합니다.

모든 POST는 정확한 `APP_ORIGIN`의 Origin 헤더와 `Content-Type: application/json`이 필요합니다. 본문은 JSON 객체이며 32,768바이트를 초과할 수 없습니다. GET·POST 외 API 메서드는 거부합니다. ID는 별도 표기가 없는 경우 서버 생성 32자리 소문자 16진 문자열입니다.

오류 응답은 `{ "error": "설명" }`입니다. 입력 오류 400, 미인증 401, 권한·Origin 오류 403, 접근할 수 없거나 없는 리소스 404, 상태 충돌 409, 만료 초대 410, 요청 크기 초과 413, JSON 형식 헤더 오류 415, 요청 제한 429를 사용합니다. 단건 중복 제안은 409입니다. 내부 오류는 상세 정보를 숨긴 500 응답입니다.

## 인증·계정

| 메서드 | 경로 | 요청 | 응답 핵심 |
|---|---|---|---|
| GET | /me | 없음 | `{user:null}` 또는 로그인 사용자·브랜드 |
| POST | /register | email, password, name, role, brand 또는 handle | 201, user 및 세션 쿠키 |
| POST | /login | email, password | user 및 세션 쿠키 |
| POST | /logout | `{}` | `{ok:true}`, 현재 세션 만료 |
| GET | /account/sessions | 없음 | sessions: created, expires, current |
| POST | /account/password | currentPassword, newPassword, confirmPassword | `{ok:true}`, 전체 세션 교체 |
| POST | /account/logout-all | currentPassword | `{ok:true}`, 전체 세션 폐기 |

가입 role은 `brand` 또는 `creator`입니다. 이름 2~60자, 브랜드명·활동 계정 2~80자, 이메일 최대 254자, 비밀번호 12~128자입니다. 브랜드 가입은 brand, 크리에이터 가입은 handle이 필요합니다. 운영자 가입 API는 없습니다.

## 대시보드·프로필·캠페인

| 메서드 | 경로 | 권한 | 요청·응답 |
|---|---|---|---|
| GET | /dashboard | 모든 로그인 역할 | 역할별 campaigns/creators/profile/proposals 또는 운영자 profiles/brands/audit |
| POST | /profile | 크리에이터 | handle 2~80자, bio 0~1000자. 재검토 대기로 변경 |
| POST | /review-creator | 운영자 | id, status=`approved\|rejected`, note 0~1000자 |
| GET | /campaigns | 브랜드 | `{campaigns:[{id,name,brief,created}]}` |
| POST | /campaigns | 브랜드 | name 2~100자, brief 10~3000자 → 201 `{id}` |

## 디렉터리·보드

| 메서드 | 경로 | 요청·응답 |
|---|---|---|
| GET | /directory | q(최대 100자), sort=`recent\|name`, saved=`0\|1`, page → items,total,page,hasMore |
| POST | /directory/selection | `{creatorIds:[...]}` → 검증된 공개 프로필 items |
| GET | /boards | `{boards:[...]}`, 각 보드 count 포함 |
| POST | /boards | `{name}` → 201 `{id,name}` |
| GET | /boards/:id | page → board,items,total,page,hasMore |
| POST | /boards/:id/rename | `{name}` → `{ok:true}` |
| POST | /boards/:id/delete | `{}` → `{ok:true}` |
| POST | /boards/:id/items | `{creatorIds:[...]}` → `{ok:true,added}` |
| POST | /boards/:id/remove | `{creatorIds:[...]}` → `{ok:true,removed}` |

위 엔드포인트는 모두 브랜드 전용입니다. creatorIds는 1~50개의 ID를 받고 중복을 제거합니다. page 기본 1, 범위 1~10,000, 페이지당 24개입니다. 디렉터리 항목은 id,name,handle,bio,available,saved_count를 제공합니다. 보드 항목은 저장 시각 saved_at을 포함하며 비공개 프로필의 handle/bio는 빈 문자열입니다. 다른 브랜드 보드는 404입니다.

## 제안·협업

| 메서드 | 경로 | 권한·요청·응답 |
|---|---|---|
| POST | /proposals | 브랜드. campaignId,creatorId,fee → 201 id,inviteUrl,expires |
| POST | /proposals/batch | 브랜드. campaignId,creatorIds,fee → created,existing |
| GET | /invite?token=… | 수신 크리에이터. 64자 초대 코드 → proposal |
| GET | /proposals/:id | 해당 브랜드 또는 수신자 → proposal |
| POST | /proposals/:id/respond | 수신자. status=`accepted\|declined` |
| POST | /proposals/:id/renew | 브랜드. `{}` → inviteUrl,expires |
| GET | /proposals/:id/messages | 수락된 제안 당사자 → 최근 500개 messages |
| POST | /proposals/:id/messages | 수락된 제안 당사자. body 1~2000자 → 201 ok |
| POST | /proposals/:id/content | 수신자. url 8~2000자, HTTPS·사용자정보 없는 URL |
| POST | /proposals/:id/review | 브랜드. status=`approved\|revision`, note |

일괄 제안은 새 내역이 있으면 201, 전부 기존 내역이면 200입니다. created 항목은 id,inviteUrl,expires,creatorId,name, existing은 id,creatorId,name,status입니다. fee는 정수 0~100,000,000원입니다. 수정 요청 note는 2~1000자, 승인 note는 0~1000자입니다. 일반 수정 작업은 `{ok:true}`를 반환합니다.

## 알림·상태

| 메서드 | 경로 | 요청·응답 |
|---|---|---|
| GET | /notifications/unread | `{unread}` |
| GET | /notifications | 선택 before(양의 정수) → items,nextBefore,unread,latestId |
| POST | /notifications/read | `{ids:[1,…]}`(1~30개) 또는 `{throughId:n}` → ok,unread |
| GET | /healthz | `/api` 접두사 없음. 비인증 `{ok:true}`, DB 연결 점검 |

알림은 본인 항목만 접근하고 30개씩 조회합니다. created/expires/read_at 등 시각은 밀리초 정수입니다.

## 요청 제한

DB 기반 제한은 기본 15분 창입니다. 가입은 접속 IP당 시간당 10회, 로그인은 IP당 40회·계정당 10회, 로그인 후 POST는 사용자당 120회, 계정 보안 작업은 사용자당 8회입니다. 리버스 프록시의 전달 IP 헤더를 신뢰하는 처리는 별도로 구현하지 않았습니다.

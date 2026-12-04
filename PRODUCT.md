# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

크리에이터 협업을 운영하는 브랜드 담당자, 제안에 응답하고 콘텐츠를 제출하는 크리에이터, 프로필을 검토하는 서비스 운영자.

## Product Purpose

core-infl은 크리에이터 탐색, 보드, 캠페인 제안과 협업 관리를 연결한다. 체험 앱은 가상 데이터로 업무 흐름을 보여주며, 별도 서비스 베타는 실제 계정·권한·SQLite 저장을 사용한다.

## Capabilities and Constraints

체험 앱·어드민은 app/, admin/, shared/의 HTML/CSS/JavaScript로 구성하며 localStorage를 사용한다. 역할 전환, 가상 크리에이터 160명, 이미지·정산·AI 시뮬레이션을 제공한다. 실제 Instagram·결제·AI·계정 인증은 연결하지 않았다. 외부 배포는 HTTP Basic 인증으로 보호한다.

service/와 server/는 브랜드·크리에이터 회원가입과 서버 세션, 브랜드별 접근 제한, 운영자 프로필 승인, 캠페인·제안·메시지·콘텐츠 검토, 계정 설정·알림을 제공한다. 승인된 프로필 검색·정렬, 페이지별 선택, 브랜드별 보드와 일괄 제안을 지원한다. 동일 캠페인 제안은 중복 생성하지 않는다. 실제 이메일·Instagram·결제·정산·팀원 초대는 미연동이다. 서비스 베타는 아직 로컬 실행이다.

## Brand Commitments

모든 제품 표기는 소문자 core-infl을 사용한다. 한국어 업무 용어, 기존 중립색·보라색 선택 상태, 작업 중심 화면을 유지한다. 가상 데이터와 미연동 기능은 명시한다.

## Evidence on Hand

README.md, SERVICE.md, app/README.md, admin/README.md와 DESIGN.md가 현재 실행·기능·디자인 기준이다. _ref/는 비공개 개발 검증 자료이며 배포하지 않는다.

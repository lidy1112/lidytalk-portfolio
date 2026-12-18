# LidyTalk — 36개국어 실시간 번역 채팅 · 음성/영상 통화 · AI 통화 번역 서비스

> **포트폴리오 공개용 스냅샷 저장소**  
> 실제 운영 중인 서비스([lidytalk.com](https://lidytalk.com), iOS App Store / Google Play 출시 `v1.2.34`)의 백엔드(`backend/`)와 크로스플랫폼 앱(`app/`) 코드에서 운영 시크릿·인증서·환경 파일을 제거하고 구성한 공개 저장소입니다.

## 프로젝트 개요

언어가 다른 사용자끼리 **실시간 번역 채팅**, **음성/영상 통화**, **Pro 기반 실시간 AI 통화 번역 자막**을 사용할 수 있는 글로벌 커뮤니케이션 플랫폼입니다.  
기획, UI/UX, 모바일 앱(Flutter), 백엔드 API·실시간 소켓(NestJS), AI 통화 번역 파이프라인(LiveKit + VAD/Whisper/Ollama), 보안 모니터링 관리자 포털, 배포(Jenkins/PM2)까지 **1인 End-to-End**로 설계·개발·운영하고 있습니다.

## 시스템 아키텍처

```mermaid
flowchart LR
    App["Flutter App (iOS / Android)"]
    Admin["Admin & Security Portal (Node.js)"]
    API["NestJS API & Socket.IO Gateway"]
    Redis["Redis (Socket.IO Adapter / IP Block / Cache)"]
    MySQL["MySQL (Users / Rooms / Subscriptions / Audit)"]
    Mongo["MongoDB (Messages / Translation Cache)"]
    LK["LiveKit RTC Server"]
    AI["AI Pipeline (VAD + Whisper 36-lang + Ollama)"]
    Push["FCM / APNs VoIP / AWS SES & SNS"]

    App <-->|"REST + WebSocket"| API
    App <-->|"WebRTC Audio/Video"| LK
    Admin -->|"HKDF Session + CSRF"| MySQL
    Admin --> Redis
    API <--> Redis
    API <--> MySQL
    API <--> Mongo
    API <-->|"Room Token / Agent"| LK
    LK <--> AI
    API --> Push
```

## 저장소 구조

- `backend/` — NestJS 11 + TypeScript 백엔드 API, Socket.IO 실시간 채팅, LiveKit 서버 연동 및 AI 통화 번역 워커, 독립 관리자/보안 모니터링 포털(`backend/admin/`), 35개 자동화 테스트 파일
- `app/` — Flutter(Dart) iOS/Android 크로스플랫폼 클라이언트, 36개국어 l10n, LiveKit 통화 및 실시간 번역 자막 UI, Hive 로컬 캐시, 인앱결제(Pro), 43개 자동화 테스트 파일

## 주요 기술 스택

| 영역 | 기술 |
| --- | --- |
| **Client** | Flutter (Dart), Provider, Dio, Hive, LiveKit Client, Firebase Auth/Messaging, In-App Purchase, l10n (36개국어) |
| **Backend** | NestJS 11, TypeScript, Socket.IO (`@socket.io/redis-adapter`), TypeORM (MySQL), Mongoose (MongoDB), Redis, Passport JWT, Helmet, Swagger |
| **Media & AI** | LiveKit (`@livekit/rtc-node`, `livekit-server-sdk`), VAD, Whisper STT (36개 언어), Ollama LLM 번역 |
| **Security & Ops** | HKDF 세션/CSRF 키 분리, `timingSafeEqual` 검증, Redis 자동 IP 차단, XFF 스푸핑 방지, AWS SNS 서명 검증, SES MX/A 사전 검증 및 바운스 추적, PM2, Jenkins |
| **Testing** | Jest (`*.spec.ts`, e2e), Node Test Runner (`admin/*.test.cjs`), Flutter Test (`test/*_test.dart`) |

## 핵심 엔지니어링 하이라이트

1. **폴리글랏 영속성 및 실시간 확장성**
   - 정형 데이터(회원·친구·구독·신고)는 MySQL(TypeORM), 대량 채팅 메시지와 번역 이력은 MongoDB(Mongoose), 멀티 인스턴스 소켓 브로드캐스트와 위협 IP 차단은 Redis(`@socket.io/redis-adapter`)로 분리했습니다.
2. **Pro 전용 실시간 AI 통화 번역 파이프라인 (`backend/src/livekit/`, `app/lib/`)**
   - LiveKit 통화 오디오 스트림에 VAD(음성 구간 검출) → Whisper(36개 언어 STT) → Ollama 번역을 연결해 통화 중 실시간 번역 자막 토글 UI를 구현했습니다.
3. **프로덕션 보안 하드닝 (`backend/admin/security.cjs`, `security-monitor.cjs`)**
   - 관리자 포털 인증 시 저장 해시를 HMAC 키로 재사용하지 않도록 HKDF(`hkdfSync`)로 세션 키와 CSRF 키를 분리하고, `timingSafeEqual` 상수 시간 비교·`HttpOnly; SameSite=Strict` 쿠키·위협 탐지 및 Redis IP 자동 차단을 적용했습니다.
   - `X-Forwarded-For` 스푸핑 차단, AWS SNS 서명 검증, 이메일 발송 전 MX/A 도메인 검증 및 바운스 분류까지 운영 중 겪은 실제 보안·품질 이슈를 해결했습니다.
4. **회귀 테스트 및 AI 생성 코드 검증**
   - 백엔드 35개 테스트 파일(`backend/src/**/*.spec.ts`, `backend/admin/*.test.cjs`)과 앱 43개 테스트 파일(`app/test/*_test.dart`)을 구축해 기능 수정·릴리즈 전 감사(`comprehensive_audit_fixes_test.dart`, `release_readiness_fixes_test.dart`)를 자동 검증합니다.

## 로컬 실행 참고

```bash
# Backend
cd backend
cp .env.example .env   # 환경변수 채우기
npm ci
npm test               # Jest 단위 테스트
npm run test:admin     # 관리자 보안/디렉터리 테스트

# Flutter App
cd app
flutter pub get
flutter test
```

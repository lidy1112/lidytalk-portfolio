<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Environment Configuration

This project supports multiple environments:

- **Development**: Local development environment
- **Staging**: Pre-production testing environment
- **Production**: Live production environment

Environment-specific configuration files:

- `.env.development`: Development environment variables
- `.env.staging`: Staging environment variables
- `.env.production`: Production environment variables

## Compile and run the project

```bash
# development mode
$ npm run start:dev

# debug mode with development environment
$ npm run start:debug

# staging mode
$ npm run start:staging

# production mode
$ npm run start:prod
```

## Running with PM2

The project includes PM2 configuration in `ecosystem.config.js` for running in different environments:

```bash
# Start with PM2 in development mode
$ pm2 start ecosystem.config.js --env development

# Start with PM2 in staging mode
$ pm2 start ecosystem.config.js --env staging

# Start with PM2 in production mode
$ pm2 start ecosystem.config.js --env production
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).


## Translator API (Ollama)

이 프로젝트에는 로컬/원격 Ollama 서버의 `gemma3-translator:4b` 모델을 호출하는 번역 API가 포함되어 있습니다.

### 환경 변수
- `OLLAMA_BASE_URL` (기본값: `http://localhost:11434`) — Ollama 서버 주소 (맥미니 주소/포트)
- `OLLAMA_MODEL` (기본값: `gemma3-translator:4b`) — 사용할 모델명

예시 (.env.development):
```
OLLAMA_BASE_URL=http://<mac-mini-host-or-ip>:11434
OLLAMA_MODEL=gemma3-translator:4b
```

### 엔드포인트
- Health check: `GET /translator/health`
- 번역: `POST /translator/translate`

요청 바디 (JSON):
```
{
  "text": "안녕하세요, 만나서 반가워요!",
  "targetLang": "en",
  "sourceLang": "auto" // 선택값: 기본 auto
}
```

응답 (JSON):
```
{
  "translatedText": "Hello, nice to meet you!",
  "model": "gemma3-translator:4b",
  "sourceLang": "auto",
  "targetLang": "en",
  "latencyMs": 1234
}
```

### 로컬 테스트 예시 (curl)
```
curl -X POST \
  -H "Content-Type: application/json" \
  -d '{"text":"오늘 날씨 어때?","targetLang":"en","sourceLang":"auto"}' \
  http://localhost:3000/translator/translate
```

주의: Ollama 서버(맥미니)에서 해당 모델이 pull/prepare 되어 있어야 합니다.
```
ollama pull gemma3-translator:4b
```

모델이 보이는지 확인하려면:
```
curl http://<mac-mini-host-or-ip>:11434/api/tags
```


## New Endpoint: Check userId Availability

- Path: `GET /auth/check-userid`
- Query: `userId` (required) — 3–30 chars; allowed: letters, numbers, `.`, `_`, `-`
- Response: `{ "available": true|false }`

Example:
```bash
curl "http://localhost:3000/auth/check-userid?userId=new_user123"
# { "available": true }
```

Validation errors (invalid or missing userId) return `400 Bad Request`.


## Friends: Search/Add by userId (case-insensitive)

- Search users by userId
  - Method: GET
  - URL: `/friends/search-by-userid?query={text}&limit=10`
  - Auth: Bearer token required
  - Query rules: `query` 2–30 chars, allowed: letters, numbers, `.`, `_`, `-`; `limit` optional (1–20)
  - Response: Array of minimal profiles
    ```json
    [
      { "id": "<uuid>", "userId": "gildong.hong", "nickname": "gildong", "profileImageUrl": null, "statusMessage": null }
    ]
    ```
  - Notes: exact match ranks first, then prefix, then contains; case-insensitive

- Add friend by userId (idempotent)
  - Method: POST
  - URL: `/friends/add-by-userid`
  - Auth: Bearer token required
  - Body:
    ```json
    { "userId": "gildong.hong" }
    ```
  - Response: `200 OK` with friend resource; returns existing friend if already added
  - Errors: `400` (self-add or bad userId), `404` (userId not found)

Quick test (curl):
```bash
# Search
curl -H "Authorization: Bearer $ACCESS" "http://localhost:3000/friends/search-by-userid?query=gildong&limit=5"

# Add by userId (idempotent)
curl -X POST -H "Authorization: Bearer $ACCESS" -H "Content-Type: application/json" \
  -d '{"userId":"gildong.hong"}' http://localhost:3000/friends/add-by-userid
```



## Users — Profile shows userId and set userId (one-time)

- Get my profile (includes userId)
  - Method: GET
  - URL: `/users/me/profile`
  - Auth: Bearer token required
  - Response example:
    ```json
    {
      "id": "uuid",
      "email": "user@example.com",
      "userId": "gildong.hong",
      "nickname": "gildong",
      "name": "Hong Gildong",
      "statusMessage": null,
      "profileImageUrl": null
    }
    ```
    Note: if you have not set a userId yet, the `userId` field will be `null`.

- Set my userId (only if currently empty)
  - Method: PATCH
  - URL: `/users/me/userid`
  - Auth: Bearer token required
  - Body:
    ```json
    { "userId": "gildong.hong" }
    ```
  - Rules: 3–30 chars; allowed letters, numbers, `.`, `_`, `-`; case-insensitive uniqueness.
  - Returns `200 OK` with updated profile.
  - Errors:
    - `400 Bad Request`: invalid format
    - `401 Unauthorized`: not logged in
    - `409 Conflict`: already set or desired `userId` taken

Examples (curl):
```bash
# Get my profile
curl -H "Authorization: Bearer $ACCESS" \
  http://localhost:3000/users/me/profile

# Set userId (one-time)
curl -X PATCH -H "Authorization: Bearer $ACCESS" -H "Content-Type: application/json" \
  -d '{"userId":"gildong.hong"}' \
  http://localhost:3000/users/me/userid
```

const fs = require('fs');
const path = require('path');

// package.json 파일 경로
const packageJsonPath = path.join(__dirname, 'package.json');

try {
  // 현재 package.json 파일의 내용을 읽기
  console.log('package.json 파일 읽는 중...');
  const fileContent = fs.readFileSync(packageJsonPath, 'utf8');
  
  // 문제 위치 파악 (3209 위치 주변)
  const problematicPart = fileContent.substring(3200, 3220);
  console.log('문제 영역 내용:', problematicPart);
  
  // 유효한 JSON 형식 확인 (작은따옴표를 큰따옴표로 변경하거나 기타 문제 수정)
  let fixedContent;
  try {
    // version 부분 수정 시도
    fixedContent = fileContent.replace(/"versio([^"]*)/g, '"version": "1.0.0"');
    
    // JSON으로 파싱해보기 (오류가 있는지 확인)
    JSON.parse(fixedContent);
    console.log('JSON 형식이 유효합니다.');
  } catch (parseError) {
    console.error('JSON 파싱 오류:', parseError.message);
    // 더 급진적인 수정: 완전히 새로운 package.json 생성
    fixedContent = `{
  "name": "lidytalk_nestjs",
  "version": "1.0.0",
  "description": "LidyTalk NestJS Backend",
  "main": "dist/main.js",
  "scripts": {
    "build": "nest build",
    "format": "prettier --write \\\"src/**/*.ts\\\"",
    "start": "nest start",
    "start:dev": "nest start --watch",
    "start:debug": "nest start --debug --watch",
    "start:prod": "node dist/main.js",
    "lint": "eslint \\\"{src,apps,libs,test}/**/*.ts\\\" --fix",
    "test": "jest",
    "test:watch": "jest --watch",
    "test:cov": "jest --coverage",
    "test:debug": "node --inspect-brk -r tsconfig-paths/register -r ts-node/register node_modules/.bin/jest --runInBand",
    "test:e2e": "jest --config ./test/jest-e2e.json"
  },
  "dependencies": {
    "@nestjs/common": "^11.0.1",
    "@nestjs/config": "^4.0.2",
    "@nestjs/core": "^11.0.1",
    "@nestjs/jwt": "^11.0.0",
    "@nestjs/mongoose": "^11.0.3",
    "@nestjs/passport": "^11.0.5",
    "@nestjs/platform-express": "^11.0.13",
    "@nestjs/swagger": "^11.1.1",
    "@nestjs/typeorm": "^11.0.0",
    "@nestjs/websockets": "^11.0.13",
    "@nestjs-modules/mailer": "^2.0.2",
    "@socket.io/redis-adapter": "^8.3.0",
    "@swc/cli": "^0.6.0",
    "@swc/core": "^1.10.7",
    "axios": "^1.8.4",
    "bcrypt": "^5.1.1",
    "class-transformer": "^0.5.1",
    "class-validator": "^0.14.1",
    "firebase-admin": "^13.2.0",
    "handlebars": "^4.7.8",
    "mysql2": "^3.14.0",
    "nestjs-i18n": "^10.5.1",
    "nodemailer": "^6.10.0",
    "passport": "^0.7.0",
    "redis": "^4.7.0",
    "reflect-metadata": "^0.2.2",
    "rxjs": "^7.8.1",
    "typeorm": "^0.3.22",
    "uuid": "^11.1.0"
  },
  "devDependencies": {
    "@nestjs/cli": "^11.0.0",
    "@nestjs/schematics": "^11.0.0",
    "@nestjs/testing": "^11.0.1",
    "@types/bcrypt": "^5.0.2",
    "@types/handlebars": "^4.0.40",
    "@types/jest": "^29.5.14",
    "@types/node": "^22.10.7",
    "@types/nodemailer": "^6.4.17",
    "@types/passport-jwt": "^4.0.1",
    "@types/supertest": "^6.0.2",
    "globals": "^16.0.0",
    "jest": "^29.7.0",
    "prettier": "^3.4.2",
    "source-map-support": "^0.5.21",
    "supertest": "^7.0.0",
    "ts-jest": "^29.2.5",
    "ts-loader": "^9.5.2",
    "ts-node": "^10.9.2",
    "tsconfig-paths": "^4.2.0",
    "typescript": "^5.7.3"
  },
  "jest": {
    "moduleFileExtensions": [
      "js",
      "json",
      "ts"
    ],
    "rootDir": "src",
    "testRegex": ".*\\.spec\\.ts$",
    "transform": {
      "^.+\\.(t|j)s$": "ts-jest"
    },
    "collectCoverageFrom": [
      "**/*.(t|j)s"
    ],
    "coverageDirectory": "../coverage",
    "testEnvironment": "node"
  }
}`;
  }
  
  // 수정된 내용을 파일에 다시 쓰기
  fs.writeFileSync(packageJsonPath, fixedContent, 'utf8');
  console.log('package.json 파일이 성공적으로 수정되었습니다.');
  
} catch (error) {
  console.error('파일 수정 중 오류 발생:', error.message);
}

#!/bin/bash

# TypeScript 직접 컴파일
echo "TypeScript 직접 컴파일 시작"
npx tsc --skipLibCheck

# i18n 디렉토리 복사
echo "i18n 디렉토리 복사"
mkdir -p dist/i18n/en
mkdir -p dist/i18n/ko
cp -r src/i18n/en/* dist/i18n/en/
cp -r src/i18n/ko/* dist/i18n/ko/

# 빌드 완료 메시지
echo "빌드 완료. 다음 명령어로 실행하세요: node dist/main.js"

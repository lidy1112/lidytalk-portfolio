#!/bin/bash

# 필요한 디렉토리 생성 
mkdir -p dist/i18n/en
mkdir -p dist/i18n/ko

# 소스 디렉토리에서 i18n 파일 복사
cp -r src/i18n/en/* dist/i18n/en/
cp -r src/i18n/ko/* dist/i18n/ko/

# 애플리케이션 직접 실행
node dist/main.js

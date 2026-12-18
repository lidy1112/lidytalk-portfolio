#!/bin/bash

# PM2 전역으로 설치
echo "PM2 설치 중..."
npm install -g pm2

# PM2 버전 확인
echo "설치된 PM2 버전:"
pm2 --version

# PM2 설치 성공 메시지
echo "PM2가 성공적으로 설치되었습니다."
echo "애플리케이션을 실행하려면 다음 명령어를 사용하세요:"
echo "pm2 start ecosystem.config.js --env development"

# PM2 명령어 도움말
echo ""
echo "유용한 PM2 명령어:"
echo "pm2 list - 실행 중인 모든 애플리케이션 목록 표시"
echo "pm2 monit - 실시간 모니터링 도구 실행"
echo "pm2 logs - 애플리케이션 로그 확인"
echo "pm2 stop all - 모든 애플리케이션 중지"
echo "pm2 delete all - 모든 애플리케이션 삭제"
echo "pm2 restart all - 모든 애플리케이션 재시작"

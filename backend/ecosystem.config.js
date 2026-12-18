module.exports = {
  apps: [{
    name: 'lidytalk', // Default name, will be overridden by environment-specific settings
    script: 'dist/src/main.js',
    instances: 1,         // 기본적으로 1개의 인스턴스 사용 (프로덕션에서 재정의됨)
    exec_mode: 'fork',    // 기본적으로 fork 모드 사용 (프로덕션에서 재정의됨)
    autorestart: true,    // 오류 발생 시 자동 재시작
    watch: false,         // 파일 변경 감지 비활성화 (프로덕션에선 보통 비활성화)
    max_memory_restart: '10G', // 메모리 사용량이 10GB를 초과하면 재시작
    // wait_ready: true,               // true로 설정하면 애플리케이션에서 ready 신호를 보낼 때까지 기다립니다.
    listen_timeout: 5000,          // 애플리케이션이 'ready' 상태가 되기까지 기다릴 시간 (ms)
    env: {
      NODE_ENV: 'development' // 기본 환경 설정
    },
    env_development: {
      NODE_ENV: 'development', // 개발 환경 설정
      name: 'lidytalk-development', // Explicit name for development
      error_file: './logs/development/error.log',
      out_file: './logs/development/out.log',
      instances: 1,     // 개발 환경에서는 1개의 프로세스만 사용
      exec_mode: 'fork' // 단일 프로세스 모드
    },
    env_staging: {
      NODE_ENV: 'staging',     // 스테이징 환경 설정
      name: 'lidytalk-staging', // Explicit name for staging
      error_file: './logs/staging/error.log',
      out_file: './logs/staging/out.log',
      PORT: 3004,
      instances: 1,     // 스테이징 환경에서는 1개의 프로세스만 사용
      exec_mode: 'fork' // 단일 프로세스 모드
    },
    env_production: {
      NODE_ENV: 'production',  // 프로덕션 환경 설정
      name: 'lidytalk-production', // Explicit name for production
      error_file: './logs/production/error.log',
      out_file: './logs/production/out.log',
      instances: 'max',   // 프로덕션 환경에서만 CPU 코어 수에 맞게 인스턴스 생성
      exec_mode: 'cluster' // 프로덕션 환경에서만 클러스터 모드 사용
    },
    log_date_format: 'YYYY-MM-DD HH:mm:ss', // 로그 날짜 형식
    merge_logs: true,     // 클러스터 모드에서 로그 합치기
    // 애플리케이션 오류 로그 경로 설정 - 기본 로그 경로 (환경별 설정에서 재정의됨)
    error_file: './logs/default/error.log',
    out_file: './logs/default/out.log',
    // 리소스 사용량 모니터링 주기(ms)
    kill_timeout: 5000    // 애플리케이션 종료 대기 시간(ms)
  }]
};

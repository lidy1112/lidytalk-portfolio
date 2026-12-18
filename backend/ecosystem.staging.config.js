module.exports = {
  apps: [
    {
      name: 'lidytalk-staging',
      script: 'dist/src/main.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '10G',
      listen_timeout: 5000,
      kill_timeout: 5000,
      error_file: './logs/staging/error.log',
      out_file: './logs/staging/out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      env_staging: {
        NODE_ENV: 'staging',
        PORT: 3004,
      },
    },
  ],
};

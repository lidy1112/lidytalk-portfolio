module.exports = {
  apps: [
    {
      name: 'lidytalk',
      script: 'dist/src/main.js',
      instances: Number(process.env.PM2_INSTANCES) || 2,
      exec_mode: 'cluster',
      autorestart: true,
      watch: false,
      max_memory_restart: '2G',
      listen_timeout: 5000,
      kill_timeout: 5000,
      error_file: './logs/production/error.log',
      out_file: './logs/production/out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      env_production: {
        NODE_ENV: 'production',
        PORT: 3002,
      },
    },
  ],
};

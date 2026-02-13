/**
 * PM2 Process Manager Configuration
 * This file tells PM2 how to run your app
 */

module.exports = {
  apps: [{
    name: 'r911',
    script: './startup.js',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '500M',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_file: './logs/combined.log',
    time: true
  }]
};

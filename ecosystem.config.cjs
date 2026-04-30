module.exports = {
  apps: [{
    name: 'ai-podcast',
    script: 'src/server/index.ts',
    interpreter: 'tsx',
    cwd: '/opt/ai-podcast',
    env_production: {
      NODE_ENV: 'production',
    },
    max_memory_restart: '512M',
    error_file: 'logs/pm2-error.log',
    out_file: 'logs/pm2-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
  }],
}

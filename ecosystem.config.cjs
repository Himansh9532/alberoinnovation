// PM2 process for the API. Start or restart it with: bash deploy/deploy.sh
module.exports = {
  apps: [
    {
      name: "alberoinnovation-api",
      cwd: __dirname,
      script: "backend/src/http-server.js",
      // The Node version that ran `pm2`, so other apps on the VPS can stay on an older one.
      interpreter: process.execPath,
      node_args: "--env-file=backend/.env",
      // Keep one process: rate limits and login lockouts are held in memory.
      exec_mode: "fork",
      instances: 1,
      // Lets payments and most AI calls finish; the API is offline while an old process drains.
      kill_timeout: 30000,
      max_memory_restart: "500M",
      env: { NODE_ENV: "production" },
    },
  ],
};

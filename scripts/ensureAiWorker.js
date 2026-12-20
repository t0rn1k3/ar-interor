const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const WORKER_PORT = 8000;
const repoRoot = path.join(__dirname, '..');
const workerDir = path.join(repoRoot, 'services', 'ai-3d-worker');

const pythonPath = () =>
  process.platform === 'win32'
    ? path.join(workerDir, '.venv', 'Scripts', 'python.exe')
    : path.join(workerDir, '.venv', 'bin', 'python');

const isPortOpen = (port) =>
  new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port }, () => {
      socket.end();
      resolve(true);
    });
    socket.on('error', () => {
      resolve(false);
    });
  });

/**
 * Starts the wall-finding / room-measure worker when Metro starts, unless
 * something is already listening on port 8000. The phone talks to this
 * process; Expo Go alone cannot find walls.
 */
const ensureAiWorker = async () => {
  if (await isPortOpen(WORKER_PORT)) {
    return;
  }
  const python = pythonPath();
  if (!fs.existsSync(python)) {
    console.warn(
      `AI worker venv is missing (${python}). Wall finding needs the worker on port ${WORKER_PORT}.`,
    );
    return;
  }
  const logPath = path.join(os.tmpdir(), 'ar-interior-ai-worker.log');
  const log = fs.openSync(logPath, 'a');
  const child = spawn(python, ['main.py'], {
    cwd: workerDir,
    detached: true,
    stdio: ['ignore', log, log],
    windowsHide: true,
  });
  child.unref();
  console.log(`Started AI worker on port ${WORKER_PORT}. Log: ${logPath}`);
};

ensureAiWorker().catch((error) => {
  console.warn('Could not start the AI worker', error);
});

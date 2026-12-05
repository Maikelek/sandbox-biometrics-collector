const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');
const db = require('../db');
const { PROBLEM_NAME_REGEX } = require('../security');
const { loadAccessContext, accessForProblem } = require('../biometrics/accessContext');
const { recordSolve } = require('../biometrics/worker');

const TESTCASE_DIR = path.join(__dirname, '..', 'testcases');

const DOCKER_IMAGE = process.env.RUNNER_IMAGE || 'py-runner';
const RUN_TIMEOUT_MS = 15000;
const PER_TEST_TIMEOUT_S = 3;
const MAX_CODE_LENGTH = 50000;
const MAX_CONCURRENT_RUNS = parseInt(process.env.MAX_CONCURRENT_RUNS, 10) || 4;

let activeRuns = 0;

const HARNESS = `
import json, signal, sys, io, contextlib, traceback

NONCE = sys.argv[1]
FUNC = sys.argv[2]
LIMIT = int(sys.argv[3])

payload = json.loads(sys.stdin.read())
inputs = payload['inputs']
source = payload['source']

def on_timeout(signum, frame):
    raise TimeoutError('Time limit exceeded')

signal.signal(signal.SIGALRM, on_timeout)

def short(text, limit=2000):
    text = str(text)
    return text if len(text) <= limit else text[:limit] + '...'

results = []
namespace = {'__name__': '__solution__'}
load_error = None
try:
    signal.alarm(LIMIT)
    with contextlib.redirect_stdout(io.StringIO()):
        exec(compile(source, 'solution.py', 'exec'), namespace)
    signal.alarm(0)
    if not callable(namespace.get(FUNC)):
        load_error = "Function '%s' is not defined" % FUNC
except BaseException:
    signal.alarm(0)
    load_error = traceback.format_exc(limit=0).strip()

for inp in inputs:
    if load_error:
        results.append({'ok': False, 'error': short(load_error)})
        continue
    args = inp if isinstance(inp, list) else [inp]
    printed = io.StringIO()
    try:
        signal.alarm(LIMIT)
        with contextlib.redirect_stdout(printed):
            value = namespace[FUNC](*args)
        signal.alarm(0)
        results.append({'ok': True, 'output': short(value), 'stdout': short(printed.getvalue(), 500)})
    except BaseException:
        signal.alarm(0)
        results.append({'ok': False, 'error': short(traceback.format_exc(limit=0).strip()), 'stdout': short(printed.getvalue(), 500)})

sys.__stdout__.write(NONCE + json.dumps(results) + '\\n')
sys.__stdout__.flush()
`;

const MAX_OUTPUT = 1024 * 1024;

const runDocker = (args, input, timeout) =>
  new Promise((resolve) => {
    const child = spawn('docker', args, { windowsHide: true });
    let stdout = '';
    let stderr = '';
    let killed = false;

    const timer = setTimeout(() => {
      killed = true;
      child.kill('SIGKILL');
    }, timeout);

    child.stdout.on('data', (chunk) => {
      if (stdout.length < MAX_OUTPUT) stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      if (stderr.length < MAX_OUTPUT) stderr += chunk;
    });
    child.on('error', (error) => {
      clearTimeout(timer);
      resolve({ err: error, stdout, stderr });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const err = code === 0 && !killed
        ? null
        : Object.assign(new Error(`docker exited with ${code}: ${stderr.slice(0, 500)}`), { killed });
      resolve({ err, stdout, stderr });
    });

    child.stdin.on('error', () => {   });
    child.stdin.end(input);
  });

const recordSolveInBackground = (userId, problemId, code) => {
  (async () => {
    const rows = await db.execute(
      'SELECT starter_code_py FROM problem_starter_code WHERE problem_id = ?', [problemId]);
    const starterCode = rows.length ? rows[0].starter_code_py : '';
    await recordSolve({ userId, problemId, code, starterCode });
  })().catch((err) => console.error('Failed to record typing sample:', err));
};

const killContainer = (name) =>
  new Promise((resolve) => execFile('docker', ['kill', name], { windowsHide: true }, () => resolve()));

const runCode = async (req, res) => {
  const { code, language, problemId } = req.body;
  const userId = req.session.user.id;

  if (language !== 'python') {
    return res.status(400).json({ error: 'Unsupported language' });
  }
  if (typeof code !== 'string' || code.trim() === '') {
    return res.status(400).json({ error: 'Missing code' });
  }
  if (code.length > MAX_CODE_LENGTH) {
    return res.status(413).json({ error: 'Code is too long' });
  }
  if (!Number.isInteger(Number(problemId))) {
    return res.status(400).json({ error: 'Missing problem ID' });
  }

  let problemRows;
  try {
    problemRows = await db.execute(
      'SELECT id, problem, collects_biometrics, is_calibration FROM problems WHERE id = ?', [problemId]);
  } catch (err) {
    console.error('Error loading problem:', err);
    return res.status(500).json({ error: 'Database error' });
  }
  if (problemRows.length === 0) {
    return res.status(404).json({ error: 'Problem not found' });
  }

  let accessCtx;
  try {
    accessCtx = await loadAccessContext(userId);
    const access = accessForProblem(accessCtx, problemRows[0]);
    if (!access.allowed) {
      return res.status(403).json({ error: 'Problem is locked', lockReason: access.reason });
    }
  } catch (err) {
    console.error('Error checking problem access:', err);
    return res.status(500).json({ error: 'Database error' });
  }

  const problem = problemRows[0].problem;
  if (!PROBLEM_NAME_REGEX.test(problem)) {
    return res.status(500).json({ error: 'Invalid problem configuration' });
  }

  let tests;
  try {
    const raw = await fsp.readFile(path.join(TESTCASE_DIR, `${problem}.json`), 'utf8');
    tests = JSON.parse(raw).tests;
    if (!Array.isArray(tests) || tests.length === 0) throw new Error('No tests');
  } catch (err) {
    console.error(`Testcases for '${problem}' unavailable:`, err.message);
    return res.status(404).json({ error: 'Testcases for this problem are not available' });
  }

  if (activeRuns >= MAX_CONCURRENT_RUNS) {
    return res.status(503).json({ error: 'Runner is busy, try again in a moment' });
  }
  activeRuns += 1;

  const runId = crypto.randomBytes(8).toString('hex');
  const containerName = `sbc-run-${runId}`;
  const nonce = `@@SBC-${crypto.randomBytes(12).toString('hex')}@@`;

  try {
    const input = JSON.stringify({ source: code, inputs: tests.map(t => t.input) });

    const { err, stdout } = await runDocker([
      'run', '--rm', '-i',
      '--name', containerName,
      '--network', 'none',
      '--memory', '128m', '--memory-swap', '128m',
      '--cpus', '0.5',
      '--pids-limit', '64',
      '--read-only',
      '--tmpfs', '/tmp:rw,size=16m',
      '--user', '65534:65534',
      '--cap-drop', 'ALL',
      '--security-opt', 'no-new-privileges',
      DOCKER_IMAGE,
      'python3', '-I', '-c', HARNESS, nonce, problem, String(PER_TEST_TIMEOUT_S),
    ], input, RUN_TIMEOUT_MS);

    const line = stdout.split('\n').reverse().find(l => l.startsWith(nonce));
    let raw = null;
    if (line) {
      try { raw = JSON.parse(line.slice(nonce.length)); } catch { raw = null; }
    }

    if (!raw) {
      if (err && err.killed) await killContainer(containerName);
      const reason = err && err.killed ? 'Time limit exceeded' : 'Execution failed (memory limit or crash)';
      if (err && !err.killed) console.error('Runner failed:', err.message);
      raw = tests.map(() => ({ ok: false, error: reason }));
    }

    const results = tests.map((test, i) => {
      const r = raw[i] || { ok: false, error: 'No result' };
      const expected = String(test.expected).trim();
      const output = r.ok ? String(r.output).trim() : r.error;
      return {
        input: test.input,
        expected,
        output,
        stdout: r.stdout || '',
        passed: r.ok && output === expected,
      };
    });

    const passedAll = results.every(r => r.passed);

    if (passedAll) {
      try {
        await db.execute(
          `INSERT INTO user_problem_status (user_id, problem_id, status, code)
           VALUES (?, ?, 'Solved', ?)
           ON DUPLICATE KEY UPDATE status = 'Solved', code = VALUES(code)`,
          [userId, problemId, code]
        );
      } catch (insertErr) {
        console.error('Failed to save problem status:', insertErr);
      }
      recordSolveInBackground(userId, Number(problemId), code);
    }

    const calibrationPending = passedAll && Boolean(problemRows[0].is_calibration)
      && accessCtx.consent && !accessCtx.isAdmin;
    return res.json({ passedAll, results, calibrationPending });
  } catch (err) {
    console.error('Error during execution:', err);
    return res.status(500).json({ error: 'Execution failed' });
  } finally {
    activeRuns -= 1;
  }
};

module.exports = { runCode };

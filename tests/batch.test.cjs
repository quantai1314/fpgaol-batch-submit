'use strict';

// Offline regression suite: node --test tests/batch.test.cjs
// Every API/fetch/storage/timer operation below is mocked; no OJ requests are made.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const scriptPath = path.resolve(__dirname, '..', 'FPGAOL-Batch-Submit.user.js');
const source = fs.readFileSync(scriptPath, 'utf8');
const answers = JSON.parse(source.match(/const ANSWERS = (\[[\s\S]*?\]);\s*const ORIGIN/)[1]);
const fingerprint = 'b5bcbfaecd964bd6355d43ded57d4952e734857cceb1cf840fd415306aea91c2';
const storageKey = 'fpgaol-batch-v1:42:' + fingerprint;
const initialTime = Date.UTC(2026, 10, 6, 2, 0, 0);
// Public shape from the reported p142/job10073 result; no private browser storage.
const p142Cases = Array.from({ length: 6 }, (_, index) => ({ name: 'history_' + index, steps: index < 5 ? 512 : 138 }));

class Element {
  constructor(tag, document) {
    this.tagName = tag.toUpperCase(); this.ownerDocument = document;
    this.children = []; this.parentNode = null; this.attributes = {}; this.dataset = {}; this.listeners = {};
    this.style = { setProperty() {}, removeProperty() {} }; this.className = ''; this._text = '';
    this.disabled = false; this.hidden = false; this.value = '';
  }
  get textContent() { return this._text + this.children.map(child => child.textContent || '').join(''); }
  set textContent(value) { this._text = String(value ?? ''); this.children.forEach(child => { child.parentNode = null; }); this.children = []; }
  get id() { return this.attributes.id || ''; }
  set id(value) { this.attributes.id = String(value); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  append(...nodes) { for (const node of nodes) { node.remove(); node.parentNode = this; this.children.push(node); } }
  appendChild(node) { this.append(node); return node; }
  replaceChildren(...nodes) { this.children.forEach(child => { child.parentNode = null; }); this.children = []; this._text = ''; this.append(...nodes); }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(child => child !== this); this.parentNode = null; }
  addEventListener(name, fn) { (this.listeners[name] ||= []).push(fn); }
  click() { if (!this.disabled) for (const fn of this.listeners.click || []) fn({ target: this, preventDefault() {} }); }
  focus() {}
  scrollIntoView() {}
  attachShadow() { this.shadowRoot = new Element('shadow-root', this.ownerDocument); return this.shadowRoot; }
}
class Document {
  constructor() {
    this.documentElement = new Element('html', this); this.head = new Element('head', this); this.body = new Element('body', this);
    this.documentElement.append(this.head, this.body); this.readyState = 'complete';
  }
  createElement(tag) { return new Element(tag, this); }
  addEventListener() {}
}
function memoryStorage() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)), removeItem: key => data.delete(key), key: index => [...data.keys()][index] ?? null, get length() { return data.size; }, data };
}
function prototypeFor(code) {
  const header = code.match(/\bmodule\s+top\s*\(([\s\S]*?)\)\s*;/)[1].replace(/\/\/[^\n]*/g, '');
  const result = { module_name: 'top', include_clock: false, inputs: [], outputs: [] };
  for (const match of header.matchAll(/\b(input|output)\b([\s\S]*?)(?=\binput\b|\boutput\b|$)/g)) {
    const range = match[2].match(/\[(\d+)\s*:\s*(\d+)\]/);
    const width = range ? Math.abs(Number(range[1]) - Number(range[2])) + 1 : 1;
    for (const name of match[2].replace(/\[[^\]]*\]/g, '').replace(/\b(wire|reg|signed|unsigned)\b/g, '').split(',').map(value => value.trim()).filter(Boolean)) {
      if (match[1] === 'input' && name === 'clk') result.include_clock = true;
      else result[match[1] === 'input' ? 'inputs' : 'outputs'].push({ name, width, signed: false });
    }
  }
  return result;
}
const manifestFor = q => q === 42 ? structuredClone(p142Cases) : [{ name: 'official-' + q, steps: 2 }];
function completeResult(q, expected = manifestFor(q)) {
  return { format_version: 2, verdict: 'PASS', cases: expected.map(item => ({ name: item.name, passed: true, step_count: item.steps, failed_steps: [] })), frames: [{}], error: '' };
}
function legacyState(kind) {
  const entries = answers.map(answer => ({ q: answer.q, id: answer.id, name: answer.name, status: kind === 'done' || answer.q < 42 ? 'passed' : 'pending', jobId: kind === 'done' || answer.q < 42 ? String(10000 + answer.q) : null }));
  if (kind === 'active42') Object.assign(entries.find(entry => entry.q === 42), { status: 'active', jobId: '10073', expectedCases: manifestFor(42) });
  return { schema: 1, version: '1.2.1', answerVersion: fingerprint, accountId: 42, accountName: 'mock-user', createdAt: new Date(initialTime).toISOString(), updatedAt: new Date(initialTime).toISOString(), phase: 'paused', notice: 'old paused notice', entries };
}
function createEnvironment(options = {}) {
  const document = new Document(), localStorage = memoryStorage();
  const caseManifest = q => options.manifestFor ? options.manifestFor(q) : manifestFor(q);
  if (options.legacy) {
    const legacy = legacyState(options.legacy);
    if (options.legacy === 'active42') legacy.entries.find(entry => entry.q === 42).expectedCases = caseManifest(42);
    localStorage.setItem(storageKey, JSON.stringify(legacy));
  }
  const clock = { now: initialTime, timers: new Map(), nextId: 1 };
  const calls = [], logs = [], jobs = new Map(), active = new Set(), postCounts = new Map(), events = [];
  const challenges = new Map(answers.map(answer => [answer.id, {
    id: answer.id, name: answer.name, prototype: prototypeFor(answer.source),
    waveform_cases: caseManifest(answer.q).map(item => ({ name: item.name, steps: Array.from({ length: item.steps }, () => ({ inputs: {}, outputs: {}, wait_cycles: 1 })) }))
  }]));
  if (options.legacy === 'active42') { jobs.set('10073', { job_id: '10073', q: 42, challenge_id: 'problem50-p142', polls: 0, resultReads: 0, createdAt: initialTime }); active.add('10073'); }
  let environment;
  let officialReads = 0;
  function poolSnapshot() {
    const current = options.capacityFor ? options.capacityFor(clock.now - initialTime, environment) : {};
    const total = current.total ?? options.total ?? 1;
    const otherBusy = current.otherBusy ?? options.otherBusy ?? 0;
    // Busy counts backend workers, not already-submitted jobs waiting after a pool shrink.
    const busy = Math.min(total, active.size + otherBusy);
    const free = total - busy;
    const available = current.available ?? (options.backendAvailable !== false && (!options.unavailableWhenFull || free > 0));
    return { available, free, busy, total, required_workers: ['verilator'] };
  }
  const httpError = (status, message) => Object.assign(new Error(message), { status });
  async function read(url, channel, fetchOptions) {
    const resolved = new URL(String(url), 'https://fpgaol.420labs.org');
    assert.equal(resolved.origin, 'https://fpgaol.420labs.org', 'only mocked FPGAOL paths are allowed');
    const pathname = resolved.pathname;
    calls.push({ method: 'GET', path: pathname, channel, options: fetchOptions ? { ...fetchOptions } : null });
    if (pathname === '/api/profile') return { id: 42, nickname: 'mock-user' };
    if (pathname === '/api/challenges') return { items: answers.map(answer => ({ id: answer.id, name: answer.name })) };
    if (pathname === '/api/workflow-capacity') return { toolchains: { verilator: poolSnapshot() } };
    if (pathname === '/api/profile/challenge-status') {
      officialReads++;
      if (options.hangOfficial || (options.hangOfficialAfter && officialReads > options.hangOfficialAfter)) await new Promise(resolve => { environment.resolveOfficial = resolve; });
      if (options.failOfficial || (options.failOfficialAfter && officialReads > options.failOfficialAfter)) throw httpError(503, 'mock official status temporarily unavailable');
      return { status_map: Object.fromEntries(answers.map(answer => [answer.id, 'official_passed'])) };
    }
    const challenge = pathname.match(/^\/api\/challenges\/([^/?]+)$/)?.[1];
    if (challenge) return structuredClone(challenges.get(challenge));
    const match = pathname.match(/^\/api\/jobs\/(\d+)(?:\/(results|log))?$/);
    if (match) {
      const job = jobs.get(match[1]); assert.ok(job, 'mock job exists: ' + match[1]);
      if (match[2] === 'results') {
        job.resultReads++;
        const result = completeResult(job.q, caseManifest(job.q));
        return options.resultFor ? options.resultFor(job, result) : result;
      }
      if (match[2] === 'log') return { log: '' };
      if (options.queryErrorAt === job.q && job.polls >= (options.queryErrorAfter ?? 1)) throw httpError(503, 'mock job query unavailable');
      job.polls++;
      options.onJobPoll?.(job, environment);
      const status = options.statusFor ? options.statusFor(job) : clock.now - job.createdAt < (options.completeAfterMs || 0) ? 'running' : 'completed';
      if (!['queued', 'running', 'planned', 'built'].includes(status)) {
        active.delete(job.job_id);
        if (!job.completedAt) { job.completedAt = clock.now; events.push({ type: 'completed', q: job.q, at: clock.now }); }
      }
      return { job_id: job.job_id, challenge_id: job.challenge_id, mode: 'judge', status, error: status === 'failed' ? 'mock compilation failure' : '' };
    }
    throw new Error('Unexpected mocked GET ' + pathname);
  }
  const api = {
    get: url => read(url, 'API'),
    async post(url, rawBody) {
      const body = structuredClone(rawBody); calls.push({ method: 'POST', path: url, channel: 'API', body });
      assert.equal(url, '/api/job-submissions');
      const answer = answers.find(item => item.id === body.challenge_id); assert.ok(answer);
      const challenge = challenges.get(answer.id);
      assert.equal(body.mode, 'judge'); assert.equal(body.toolchain, 'verilator'); assert.equal(body.verilog, answer.source);
      assert.deepEqual(body.files, [{ name: 'user.v', content: answer.source }]);
      assert.deepEqual(JSON.parse(body.prototype_json), challenge.prototype);
      assert.deepEqual(JSON.parse(body.waveform_cases_json), challenge.waveform_cases);
      const pool = poolSnapshot();
      assert.ok(pool.free > 0 && active.size < pool.total, 'no POST beyond the currently free shared capacity');
      postCounts.set(answer.q, (postCounts.get(answer.q) || 0) + 1);
      if (options.rejectPostAt === answer.q) throw httpError(options.rejectPostStatus || 429, 'mock submission rejected');
      const job_id = String(answer.q * 1000 + postCounts.get(answer.q));
      const job = { job_id, q: answer.q, challenge_id: answer.id, polls: 0, resultReads: 0, createdAt: clock.now };
      jobs.set(job_id, job); active.add(job_id);
      events.push({ type: 'accepted', q: answer.q, at: clock.now, active: active.size, total: pool.total });
      environment.maxActive = Math.max(environment.maxActive, active.size);
      options.onPost?.(job, environment);
      if (options.unknownPostAt === answer.q) throw new TypeError('mock response lost after server accepted job');
      if (options.deferredPostAt === answer.q) return new Promise(resolve => {
        environment.resolvePost = () => resolve({ job_id });
        if (options.deferredPostDelayMs !== undefined) context.setTimeout(environment.resolvePost, options.deferredPostDelayMs);
      });
      return { job_id };
    }
  };
  class MockDate extends Date { constructor(...args) { super(...(args.length ? args : [clock.now])); } static now() { return clock.now; } }
  class MockURL extends URL { static createObjectURL() { return 'blob:mock'; } static revokeObjectURL() {} }
  const held = new Set();
  const context = {
    document, localStorage, location: new URL('https://fpgaol.420labs.org/problems'), API: api,
    navigator: { locks: { async request(name, lockOptions, callback) { if (held.has(name)) return callback(null); held.add(name); try { return await callback({ name }); } finally { held.delete(name); } } } },
    console: Object.fromEntries(['log', 'info', 'warn', 'error', 'table'].map(name => [name, (...args) => logs.push({ name, args })])),
    Date: MockDate, URL: MockURL, URLSearchParams, TextEncoder, TextDecoder, Blob, AbortController, structuredClone,
    setTimeout: (fn, ms = 0) => { const id = clock.nextId++; clock.timers.set(id, { due: clock.now + ms, fn }); return id; },
    clearTimeout: id => clock.timers.delete(id), setInterval: () => -1, clearInterval() {},
    addEventListener() {}, removeEventListener() {}, confirm: () => true,
    async fetch(url, fetchOptions = {}) {
      assert.equal(fetchOptions.method || 'GET', 'GET', 'mock fetch never sends state-changing requests');
      try {
        const payload = await read(url, 'fetch', fetchOptions);
        return { ok: true, status: 200, statusText: 'OK', headers: { get: () => 'application/json' }, json: async () => structuredClone(payload), text: async () => JSON.stringify(payload) };
      } catch (error) {
        if (!error.status) throw error;
        const payload = { error: error.message };
        return { ok: false, status: error.status, statusText: 'mock HTTP error', headers: { get: () => 'application/json' }, json: async () => payload, text: async () => JSON.stringify(payload) };
      }
    }
  };
  context.window = context; context.self = context; context.top = context;
  vm.createContext(context);
  environment = { context, document, localStorage, clock, calls, logs, jobs, postCounts, api, events, options, maxActive: active.size };
  environment.evaluate = () => vm.runInContext(source, context, { filename: scriptPath });
  environment.batch = () => context.FPGAOLBatch;
  environment.flush = async () => { for (let i = 0; i < 60; i++) await Promise.resolve(); await new Promise(setImmediate); };
  environment.settle = async promise => {
    let done = false, value, error;
    Promise.resolve(promise).then(result => { done = true; value = result; }, cause => { done = true; error = cause; });
    for (let step = 0; step < 5000 && !done; step++) {
      await environment.flush(); if (done) break;
      const next = [...clock.timers.entries()].sort((a, b) => a[1].due - b[1].due)[0];
      if (next) { const [id, timer] = next; clock.timers.delete(id); clock.now = Math.max(clock.now, timer.due); timer.fn(); }
    }
    assert.ok(done, 'mock promise settled'); if (error) throw error; return value;
  };
  environment.initialize = async () => {
    environment.evaluate();
    await environment.settle(context.FPGAOLBatchBootstrap?.ready || environment.batch()?.ready);
    assert.ok(environment.batch(), 'batch controller installed');
    return environment.settle(environment.batch().ready);
  };
  environment.button = label => {
    const host = document.body.children.find(child => child.id === 'fpgaol-batch-panel');
    assert.ok(host?.shadowRoot, 'panel uses shadow root');
    let found;
    const walk = node => { if (node.tagName === 'BUTTON' && node.textContent === label) found = node; for (const child of node.children) walk(child); };
    walk(host.shadowRoot); assert.ok(found, 'button exists: ' + label); return found;
  };
  return environment;
}
const snapshot = env => JSON.parse(JSON.stringify(env.batch().getStatus()));
const posts = env => env.calls.filter(call => call.method === 'POST');
const nextQuestionIds = answers.filter(answer => answer.q > 42).map(answer => answer.id);
function currentNotice(env) {
  const panel = env.document.body.children.find(child => child.id === 'fpgaol-batch-panel');
  let notice;
  const walk = node => { if (node.getAttribute('role') === 'status') notice = node.textContent; for (const child of node.children) walk(child); };
  walk(panel.shadowRoot); return notice;
}
function assertFreshRequests(env) {
  const relevant = env.calls.filter(call => call.method === 'GET' && (/^\/api\/jobs\/\d+(?:\/results)?$/.test(call.path) || call.path === '/api/profile/challenge-status' || call.path === '/api/workflow-capacity'));
  assert.ok(relevant.length > 0, 'fresh GET paths were used');
  for (const request of relevant) {
    assert.equal(request.channel, 'fetch', 'uncached state/result reads bypass the shared cached API client');
    assert.equal(request.options.cache, 'no-store');
    assert.equal(request.options.credentials, 'same-origin');
  }
}

// The fixed fingerprint also verifies that all embedded answers remain unchanged.
test('45-question manifest retains legacy answer fingerprint', () => {
  assert.equal(answers.length, 45);
  assert.deepEqual(answers.map(answer => answer.q), Array.from({ length: 45 }, (_, i) => i + 3));
  assert.equal(crypto.createHash('sha256').update(JSON.stringify(answers, null, 2)).digest('hex'), fingerprint);
});

test('normal 45-question queue is serial, guarded, fresh and requires manual start', async () => {
  const env = createEnvironment(); assert.equal(await env.initialize(), true);
  assert.equal(posts(env).length, 0); assert.equal(env.localStorage.length, 0);
  const controller = env.batch(), panelCount = env.document.body.children.length;
  env.evaluate(); assert.equal(env.batch(), controller); assert.equal(env.document.body.children.length, panelCount);
  const previousOfficialReads = env.calls.filter(call => call.path === '/api/profile/challenge-status').length;
  const run = controller.start(); assert.equal(controller.start(), run); await env.settle(run);
  assert.deepEqual(posts(env).map(call => call.body.challenge_id), answers.map(answer => answer.id));
  const result = snapshot(env); assert.equal(result.phase, 'done'); assert.ok(result.entries.every(entry => entry.status === 'passed'));
  assert.equal(env.calls.filter(call => call.path === '/api/profile/challenge-status').length - previousOfficialReads, 1, 'final official-status refresh happens once');
  assertFreshRequests(env);
});

test('cached empty/partial p142 result is automatically reread to completion without resubmission', async () => {
  const env = createEnvironment({ legacy: 'active42', resultFor(job, result) {
    if (job.q !== 42) return result;
    if (job.resultReads === 1) result.cases = [];
    if (job.resultReads === 2) result.cases = result.cases.slice(0, 3);
    return result;
  } });
  await env.initialize(); await env.settle(env.batch().start());
  assert.equal(env.jobs.get('10073').resultReads, 3);
  assert.ok(env.clock.now - initialTime >= 2000, 'two short retries occur');
  assert.deepEqual(posts(env).map(call => call.body.challenge_id), nextQuestionIds);
  assert.equal(snapshot(env).phase, 'done'); assert.ok(snapshot(env).entries.every(entry => entry.status === 'passed'));
  assertFreshRequests(env);
});

test('case ordering and numeric string step counts do not change a matching result', async () => {
  const env = createEnvironment({ legacy: 'active42', resultFor(job, result) {
    if (job.q === 42) result.cases = result.cases.reverse().map(item => ({ ...item, step_count: String(item.step_count) }));
    return result;
  } });
  await env.initialize(); await env.settle(env.batch().start());
  assert.equal(env.jobs.get('10073').resultReads, 1);
  assert.equal(snapshot(env).entries.find(entry => entry.q === 42).status, 'passed');
  assert.deepEqual(posts(env).map(call => call.body.challenge_id), nextQuestionIds);
});

for (const malformed of ['missing-case', 'extra-case', 'duplicate-case', 'wrong-step-count', 'unknown-verdict', 'contradictory-pass']) {
  test('persistent ' + malformed + ' never marks passed and pauses after result retry window', async () => {
    const env = createEnvironment({ legacy: 'active42', resultFor(job, result) {
      if (job.q !== 42) return result;
      if (malformed === 'missing-case') result.cases.pop();
      if (malformed === 'extra-case') result.cases.push({ name: 'unexpected', step_count: 1, passed: true, failed_steps: [] });
      if (malformed === 'duplicate-case') result.cases[1] = structuredClone(result.cases[0]);
      if (malformed === 'wrong-step-count') result.cases[0].step_count = 511;
      if (malformed === 'unknown-verdict') result.verdict = 'UNKNOWN';
      if (malformed === 'contradictory-pass') { result.cases[0].passed = false; result.cases[0].failed_steps = [1]; }
      return result;
    } });
    await env.initialize(); await env.settle(env.batch().start());
    const result = snapshot(env), entry = result.entries.find(item => item.q === 42);
    assert.equal(result.phase, 'paused'); assert.equal(entry.status, 'active'); assert.equal(entry.jobId, '10073');
    assert.ok(result.entries.filter(item => item.q > 42).every(item => item.status === 'pending'));
    assert.equal(posts(env).length, 0, 'neither original job nor next question is submitted');
    assert.ok(env.jobs.get('10073').resultReads > 1, 'temporary snapshots were reread automatically');
    assert.ok(env.clock.now - initialTime >= 30000, 'retry window is at least 30 seconds');
    assert.ok(env.clock.now - initialTime < 60000, 'incomplete results do not wait the full job timeout');
    assertFreshRequests(env);
  });
}

test('case matching preserves multiplicity when official names and step counts repeat', async () => {
  const duplicateManifest = [{ name: 'same', steps: 512 }, { name: 'same', steps: 512 }, { name: 'other', steps: 138 }];
  const env = createEnvironment({ legacy: 'active42', manifestFor: q => q === 42 ? structuredClone(duplicateManifest) : manifestFor(q), resultFor(job, result) {
    if (job.q === 42) result.cases[1] = structuredClone(result.cases[2]);
    return result;
  } });
  await env.initialize(); await env.settle(env.batch().start());
  assert.equal(snapshot(env).phase, 'paused');
  assert.equal(snapshot(env).entries.find(entry => entry.q === 42).status, 'active');
  assert.equal(posts(env).length, 0);
  assert.ok(env.clock.now - initialTime >= 30000);
});

test('explicit FAIL is recorded and later questions continue', async () => {
  const env = createEnvironment({ legacy: 'active42', resultFor(job, result) {
    if (job.q === 42) { result.verdict = 'FAIL'; result.cases[0].passed = false; result.cases[0].failed_steps = [1]; }
    return result;
  } });
  await env.initialize(); await env.settle(env.batch().start());
  const result = snapshot(env);
  assert.equal(result.phase, 'done'); assert.equal(result.entries.find(entry => entry.q === 42).status, 'failed');
  assert.ok(result.entries.filter(entry => entry.q !== 42).every(entry => entry.status === 'passed'));
  assert.equal(env.jobs.get('10073').resultReads, 1);
  assert.deepEqual(posts(env).map(call => call.body.challenge_id), nextQuestionIds);
});

test('fully completed old journal immediately shows completion despite unavailable backend/status service', async () => {
  const env = createEnvironment({ legacy: 'done', backendAvailable: false, failOfficial: true });
  const savedProgress = env.localStorage.getItem(storageKey);
  assert.equal(await env.initialize(), true);
  const result = snapshot(env);
  assert.equal(result.phase, 'done'); assert.ok(result.entries.every(entry => entry.status === 'passed'));
  assert.match(currentNotice(env), /完成|结束/); assert.doesNotMatch(currentNotice(env), /点击.*继续|点击.*开始/);
  assert.equal(env.localStorage.getItem(storageKey), savedProgress, 'read-only completed-batch restore preserves the saved journal byte for byte');
  assert.equal(posts(env).length, 0);
  assert.equal(env.calls.filter(call => call.path === '/api/workflow-capacity').length, 0);
  assert.equal(env.calls.filter(call => call.path === '/api/challenges' || call.path.startsWith('/api/challenges/')).length, 0);
  assert.equal(env.button('开始提交45题').disabled, true);
  assert.equal(env.button('继续未完成项').disabled, true);
  assert.equal(env.button('暂停后续提交').disabled, true);
});

test('completed batch renders completion before a hanging official-status refresh returns', async () => {
  const env = createEnvironment({ legacy: 'done', backendAvailable: false, hangOfficial: true });
  const savedProgress = env.localStorage.getItem(storageKey);
  env.evaluate();
  const startup = env.context.FPGAOLBatchBootstrap?.ready;
  await env.flush();
  assert.ok(env.batch());
  let preflightSettled = false;
  env.batch().ready.then(() => { preflightSettled = true; });
  await env.flush();
  assert.equal(preflightSettled, false, 'the mocked official refresh is still pending');
  assert.equal(typeof env.resolveOfficial, 'function');
  assert.equal(env.clock.now, initialTime, 'completion renders without waiting for timeout');
  assert.equal(snapshot(env).phase, 'done');
  assert.match(currentNotice(env), /45题已全部通过.*本批次已完成/);
  assert.equal(env.button('开始提交45题').disabled, true);
  assert.equal(env.button('继续未完成项').disabled, true);
  assert.equal(posts(env).length, 0);
  assert.equal(env.localStorage.getItem(storageKey), savedProgress);
  env.resolveOfficial();
  await env.settle(startup || env.batch().ready);
  assert.equal(snapshot(env).phase, 'done');
  assert.equal(env.localStorage.getItem(storageKey), savedProgress);
});

test('finishing all jobs persists and renders done before the final official refresh returns', async () => {
  const env = createEnvironment({ hangOfficialAfter: 1 });
  await env.initialize();
  const run = env.batch().start();
  let settled = false;
  run.then(() => { settled = true; });
  for (let i = 0; i < 20 && !env.resolveOfficial; i++) await env.flush();
  assert.equal(typeof env.resolveOfficial, 'function');
  assert.equal(settled, false, 'queue is awaiting only the optional official-status refresh');
  assert.equal(posts(env).length, 45);
  assert.equal(snapshot(env).phase, 'done');
  assert.ok(snapshot(env).entries.every(entry => entry.status === 'passed'));
  assert.match(currentNotice(env), /45题已全部通过.*本批次已完成/);
  const saved = JSON.parse(env.localStorage.getItem(storageKey));
  assert.equal(saved.phase, 'done'); assert.ok(saved.entries.every(entry => entry.status === 'passed'));
  env.resolveOfficial();
  await env.settle(run);
  assert.equal(snapshot(env).phase, 'done');
  assert.equal(posts(env).length, 45);
});

test('failed official-status refresh never pauses a completed successful queue', async () => {
  const env = createEnvironment({ failOfficialAfter: 1 });
  await env.initialize(); await env.settle(env.batch().start());
  const result = snapshot(env);
  assert.equal(result.phase, 'done'); assert.ok(result.entries.every(entry => entry.status === 'passed'));
  assert.equal(posts(env).length, 45);
  assert.equal(env.calls.filter(call => call.path === '/api/profile/challenge-status').length, 2);
});

test('pause drains the active job and continue skips it without a duplicate POST', async () => {
  let requested = false;
  const env = createEnvironment({ statusFor: job => job.polls === 1 ? 'running' : 'completed', onJobPoll(job, current) {
    if (!requested) { requested = true; current.batch().pause(); }
  } });
  await env.initialize(); await env.settle(env.batch().start());
  assert.equal(posts(env).length, 1); assert.equal(snapshot(env).phase, 'paused');
  assert.equal(snapshot(env).entries[0].status, 'passed');
  assert.equal(env.jobs.get('3001').polls, 2);
  await env.settle(env.batch().start());
  assert.equal(posts(env).length, 45); assert.equal(env.postCounts.get(3), 1); assert.equal(snapshot(env).phase, 'done');
});


test('three free platform workers run jobs together and fill slots without exceeding total', async () => {
  const env = createEnvironment({ total: 3, completeAfterMs: 4000, unavailableWhenFull: true });
  await env.initialize(); await env.settle(env.batch().start());
  const firstCompleted = env.events.findIndex(event => event.type === 'completed');
  assert.ok(firstCompleted >= 3);
  assert.deepEqual(env.events.slice(0, firstCompleted).filter(event => event.type === 'accepted').map(event => event.q), [3, 4, 5]);
  assert.equal(env.maxActive, 3);
  assert.ok(env.events.filter(event => event.type === 'accepted').every(event => event.active <= event.total));
  assert.deepEqual(posts(env).map(call => call.body.challenge_id), answers.map(answer => answer.id), 'POST order remains deterministic');
  assert.equal(snapshot(env).phase, 'done'); assert.ok(snapshot(env).entries.every(entry => entry.status === 'passed'));
  assertFreshRequests(env);
});

test('fully occupied platform capacity waits automatically instead of pausing or posting', async () => {
  const env = createEnvironment({ total: 3, completeAfterMs: 2000, unavailableWhenFull: true, capacityFor: elapsed => ({ otherBusy: elapsed < 4000 ? 3 : 0 }) });
  assert.equal(await env.initialize(), true);
  await env.settle(env.batch().start());
  assert.ok(env.events.find(event => event.type === 'accepted').at - initialTime >= 4000);
  assert.equal(env.maxActive, 3); assert.equal(posts(env).length, 45); assert.equal(snapshot(env).phase, 'done');
});

test('a shrinking worker pool admits no replacement beyond its new limit', async () => {
  const env = createEnvironment({ total: 3, completeAfterMs: 4000, capacityFor: elapsed => ({ total: elapsed < 2000 ? 3 : 1 }) });
  await env.initialize(); await env.settle(env.batch().start());
  assert.equal(env.maxActive, 3);
  const afterShrink = env.events.filter(event => event.type === 'accepted' && event.at - initialTime >= 2000);
  assert.ok(afterShrink.length > 0); assert.ok(afterShrink.every(event => event.total === 1 && event.active <= 1));
  assert.equal(posts(env).length, 45); assert.equal(snapshot(env).phase, 'done');
});

test('other users occupying a worker reduce the available submission window', async () => {
  const env = createEnvironment({ total: 3, otherBusy: 1, completeAfterMs: 4000 });
  await env.initialize(); await env.settle(env.batch().start());
  assert.equal(env.maxActive, 2);
  assert.ok(env.events.filter(event => event.type === 'accepted').every(event => event.active + 1 <= 3));
  assert.equal(posts(env).length, 45); assert.equal(snapshot(env).phase, 'done');
});

for (const unavailable of [{ total: 0 }, { total: 3, backendAvailable: false }]) {
  test('empty or unavailable non-busy capacity pauses without submitting: ' + JSON.stringify(unavailable), async () => {
    const env = createEnvironment(unavailable);
    assert.equal(await env.initialize(), false);
    await env.settle(env.batch().start());
    assert.equal(posts(env).length, 0);
  });
}

test('pause stops new submissions while all three accepted jobs finish', async () => {
  const env = createEnvironment({ total: 3, completeAfterMs: 4000, onPost(job, current) { if (job.q === 5) current.batch().pause(); } });
  await env.initialize(); await env.settle(env.batch().start());
  assert.deepEqual(posts(env).map(call => call.body.challenge_id), answers.slice(0, 3).map(answer => answer.id));
  const paused = snapshot(env);
  assert.equal(paused.phase, 'paused'); assert.ok(paused.entries.slice(0, 3).every(entry => entry.status === 'passed'));
  assert.ok(paused.entries.slice(3).every(entry => entry.status === 'pending'));
  assert.ok(env.clock.now - initialTime >= 4000);
  env.options.onPost = null; env.options.completeAfterMs = 0;
  await env.settle(env.batch().start());
  assert.equal(posts(env).length, 45); assert.equal(env.postCounts.get(3), 1); assert.equal(snapshot(env).phase, 'done');
});

test('one rejected POST stops new submissions but drains previously accepted jobs', async () => {
  const env = createEnvironment({ total: 3, completeAfterMs: 4000, rejectPostAt: 5, rejectPostStatus: 429 });
  await env.initialize(); await env.settle(env.batch().start());
  assert.deepEqual(posts(env).map(call => call.body.challenge_id), answers.slice(0, 3).map(answer => answer.id));
  const paused = snapshot(env);
  assert.equal(paused.phase, 'paused'); assert.ok(paused.entries.slice(0, 2).every(entry => entry.status === 'passed'));
  assert.equal(paused.entries[2].status, 'pending'); assert.equal(paused.entries[2].jobId, null);
  assert.ok(paused.entries.slice(3).every(entry => entry.status === 'pending'));
  assert.equal(env.jobs.size, 2); assert.ok(env.clock.now - initialTime >= 4000);
});

test('an uncertain POST never repeats and other known jobs still drain', async () => {
  const env = createEnvironment({ total: 3, completeAfterMs: 4000, unknownPostAt: 5 });
  await env.initialize(); await env.settle(env.batch().start());
  const paused = snapshot(env);
  assert.deepEqual(posts(env).map(call => call.body.challenge_id), answers.slice(0, 3).map(answer => answer.id));
  assert.equal(paused.phase, 'paused'); assert.ok(paused.entries.slice(0, 2).every(entry => entry.status === 'passed'));
  assert.equal(paused.entries[2].status, 'uncertain'); assert.equal(paused.entries[2].jobId, null);
  assert.ok(paused.entries.slice(3).every(entry => entry.status === 'pending'));
  env.options.unknownPostAt = null;
  await env.settle(env.batch().start());
  assert.equal(posts(env).length, 3, 'uncertain submission cannot be retried by continue');
  assert.equal(env.postCounts.get(5), 1);
});

test('late POST ID is saved under the queue lock and drained without resuming new submissions', async () => {
  const env = createEnvironment({ total: 3, completeAfterMs: 40000, deferredPostAt: 5, deferredPostDelayMs: 35000 });
  await env.initialize(); await env.settle(env.batch().start());
  const paused = snapshot(env);
  assert.equal(posts(env).length, 3); assert.equal(env.postCounts.get(5), 1);
  assert.equal(paused.phase, 'paused'); assert.ok(paused.entries.slice(0, 3).every(entry => entry.status === 'passed'));
  assert.equal(paused.entries[2].jobId, '5001'); assert.ok(env.jobs.get('5001').resultReads > 0);
  assert.ok(paused.entries.slice(3).every(entry => entry.status === 'pending'));
  env.options.deferredPostAt = null; env.options.completeAfterMs = 0;
  await env.settle(env.batch().start());
  assert.equal(posts(env).length, 45); assert.equal(env.postCounts.get(5), 1); assert.equal(snapshot(env).phase, 'done');
});

test('a failing job query stops new submissions while other healthy workers finish', async () => {
  const env = createEnvironment({ total: 3, completeAfterMs: 4000, queryErrorAt: 3, queryErrorAfter: 1 });
  await env.initialize(); await env.settle(env.batch().start());
  const paused = snapshot(env);
  assert.equal(posts(env).length, 3); assert.equal(paused.phase, 'paused');
  assert.equal(paused.entries[0].status, 'active'); assert.equal(paused.entries[0].jobId, '3001');
  assert.ok(paused.entries.slice(1, 3).every(entry => entry.status === 'passed'));
  assert.ok(paused.entries.slice(3).every(entry => entry.status === 'pending'));
  assert.ok(env.clock.now - initialTime >= 4000);
});

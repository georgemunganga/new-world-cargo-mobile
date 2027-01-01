const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { readFileSync, appendFileSync } = require('node:fs');
const { setTimeout: wait } = require('node:timers/promises');
const qa = require('../eas.json').build['device-qa'];
const role = 'customer';
const channel = role + '-staging-qa';
const project = 'ec25eeec-6f29-46f8-8cfd-b57f04505295';
const savedRuntime = 'c01cf5f2e291554f17a11ee890dcbf1e5fa40382';

function androidUpdate(rows) {
  assert.ok(Array.isArray(rows) && rows.length === 1, 'Expected one Android update');
  const [row] = rows;
  assert.equal(row.platform, 'android');
  assert.match(row.id, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i);
  assert.match(row.runtimeVersion, /^[0-9a-f]{40}$/i);
  assert.ok(!row.isRollBackToEmbedded);
  return row;
}

function manifest(runtime) {
  const result = spawnSync('curl', ['--silent', '--show-error', '--fail', '--max-time', '15',
    '-H', 'expo-platform: android', '-H', 'expo-protocol-version: 1',
    '-H', 'expo-channel-name: ' + qa.channel, '-H', 'expo-runtime-version: ' + runtime,
    '-H', 'Accept: multipart/mixed,application/expo+json,application/json',
    'https://u.expo.dev/' + project], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  if (result.status !== 0) return null;
  // Expo can return multipart directives or an empty response in place of a manifest.
  for (const part of result.stdout.split(/(?:^|\r?\n)--[^\r\n]+\r?\n/)) {
    const start = part.indexOf('{');
    if (start < 0) continue;
    try {
      const data = JSON.parse(part.slice(start).trim());
      if (data.runtimeVersion === runtime && data.launchAsset && data.id) return data.id;
    } catch { /* Ignore non-manifest parts. */ }
  }
  return null;
}

// An OTA receipt proves a matching server manifest only; it cannot attest an installed handset.
function publicationEvidence(row, revision, runId, checkedAt) {
  const { id, runtimeVersion } = androidUpdate([row]);
  assert.match(revision, /^[0-9a-f]{40}$/);
  assert.match(runId, /^[1-9][0-9]*$/);
  assert.ok(Number.isFinite(Date.parse(checkedAt)), 'Expected check timestamp');
  assert.equal(qa.channel, channel, 'Unexpected QA channel');
  assert.equal(qa.env.EXPO_PUBLIC_NWC_DEVICE_TEST, '1', 'QA mode must be enabled');
  assert.equal(qa.env.EXPO_PUBLIC_API_BASE_URL.replace(/\/$/, ''), 'https://staging.newworldcargo.com/api/v1');
  return {
    schemaVersion: 1, role, revision, runId, checkedAt, channel, projectId: project,
    platform: 'android', updateId: id, runtimeVersion, savedRuntime,
    savedRuntimeMatches: savedRuntime === runtimeVersion,
    publicationVerified: true, deviceVerified: false,
  };
}

function ciRevision() {
  if (process.env.GITHUB_ACTIONS !== 'true') return null;
  const revision = process.env.GITHUB_SHA || '';
  assert.match(revision, /^[0-9a-f]{40}$/, 'Missing exact CI commit');
  const result = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' });
  assert.equal(result.status, 0, 'Cannot verify checked-out commit');
  assert.equal(result.stdout.trim(), revision, 'CI SHA differs from checkout');
  assert.match(process.env.GITHUB_RUN_ID || '', /^[1-9][0-9]*$/, 'Missing workflow run ID');
  return revision;
}

async function verify(rows) {
  const { id, runtimeVersion } = androidUpdate(rows);
  assert.equal(qa.channel, channel, 'Unexpected QA channel');
  const revision = ciRevision();
  for (const delay of [0, 5000, 15000, 30000]) {
    if (delay) await wait(delay);
    if (manifest(runtimeVersion) !== id) continue;
    const message = qa.channel + ' serves Android update ' + id + ' for runtime ' + runtimeVersion;
    console.log(message);
    const compatible = savedRuntime === runtimeVersion;
    const note = compatible ? 'Saved QA runtime matches. Device installation is unverified.'
      : 'Saved QA runtime differs. A compatible QA APK is required before device acceptance.';
    if (!compatible) console.warn('::warning::' + note);
    let evidence = '';
    if (revision) {
      const record = publicationEvidence(rows[0], revision, process.env.GITHUB_RUN_ID, new Date().toISOString());
      evidence = JSON.stringify(record);
      console.log('NWC_QA_PUBLICATION ' + evidence);
    }
    if (process.env.GITHUB_STEP_SUMMARY) {
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, message + '\n\n' + note + '\n' +
        (evidence ? '\n```json\n' + evidence + '\n```\n' : ''));
    }
    return;
  }
  throw Error('Published update not verified on the expected QA channel. Check Expo before republishing.');
}

module.exports = { androidUpdate, manifest, verify, publicationEvidence, ciRevision };
if (require.main === module) verify(JSON.parse(readFileSync(process.argv[2], 'utf8')))
  .catch(error => { console.error(error.message); process.exitCode = 1; });

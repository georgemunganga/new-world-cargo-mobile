const test = require('node:test');
const assert = require('node:assert/strict');
const { publicationEvidence } = require('../verify-qa-update.cjs');
const sha = 'a'.repeat(40);
const row = { platform:'android', id:'12345678-1234-1234-1234-123456789012', runtimeVersion:'b'.repeat(40) };
const when = '2026-12-31T12:00:00Z';
test('publication evidence binds the QA channel, exact CI revision and runtime without claiming install', () => {
  const evidence = publicationEvidence(row, sha, '123', when);
  assert.equal(evidence.role, 'customer');
  assert.equal(evidence.channel, 'customer-staging-qa');
  assert.equal(evidence.revision, sha);
  assert.equal(evidence.runId, '123');
  assert.equal(evidence.updateId, row.id);
  assert.equal(evidence.runtimeVersion, row.runtimeVersion);
  assert.equal(evidence.publicationVerified, true);
  assert.equal(evidence.deviceVerified, false);
  assert.equal(evidence.savedRuntimeMatches, false);
  assert.equal(publicationEvidence({ ...row, runtimeVersion:evidence.savedRuntime }, sha, '123', when).savedRuntimeMatches, true);
});
test('malformed, rollback and different-platform records cannot generate QA evidence', () => {
  for (const invalid of [{...row, platform:'ios'}, {...row, id:'bad'}, {...row,runtimeVersion:'abc'},
      {...row, isRollBackToEmbedded:true}]) {
    assert.throws(() => publicationEvidence(invalid, sha, '123', when));
  }
  for (const invalid of ['abc', 'A'.repeat(40), undefined]) assert.throws(() => publicationEvidence(row, invalid, '123', when));
  for (const invalid of ['0', 'bad', undefined]) assert.throws(() => publicationEvidence(row, sha, invalid, when));
});

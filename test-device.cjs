// Run from the project root. Never load local production variables into QA.
const {spawnSync} = require('node:child_process');
const assert = require('node:assert/strict');
const {build} = require('./eas.json');
const qa = build['device-qa'];
const role = 'customer';
assert.equal(qa.extends, 'preview');
assert.equal(qa.channel, role + '-staging-qa');
assert.equal(build.preview.environment, 'preview');
assert.equal(build.preview.distribution, 'internal');
assert.equal(build.preview.android.buildType, 'apk');
assert.equal(qa.environment ?? build.preview.environment, 'preview');
assert.equal(qa.distribution ?? build.preview.distribution, 'internal');
assert.equal(qa.android?.buildType ?? build.preview.android.buildType, 'apk');
assert.equal(qa.android?.channel ?? qa.channel, qa.channel);
const env = {...process.env};
for (const key of Object.keys(env)) {
  if (key.startsWith('EXPO_PUBLIC_')) delete env[key];
}
Object.assign(env, build.preview.env, qa.env, {EXPO_NO_DOTENV:'1', EAS_BUILD_PROFILE:'device-qa'});
// Preserve only the explicitly supplied staging storage allowlist; never a production one.
if (process.env.EXPO_PUBLIC_STAGING_UPLOAD_ORIGINS) env.EXPO_PUBLIC_STAGING_UPLOAD_ORIGINS = process.env.EXPO_PUBLIC_STAGING_UPLOAD_ORIGINS;
assert.equal(env.EXPO_PUBLIC_NWC_DEVICE_TEST, '1');
if (role === 'customer') {
  assert.equal(env.EXPO_PUBLIC_APP_ENV, 'staging');
  for (const key of ['API','ADMIN_API','PUBLIC_TRACKING']) {
    assert.equal(env['EXPO_PUBLIC_' + key + '_BASE_URL'], 'https://staging.newworldcargo.com/api/v1/');
  }
} else {
  assert.equal(require('./staging-api').role, role);
}
const expo = require.resolve('expo/bin/cli');
const check = spawnSync(process.execPath,[expo,'config','--type','public','--json'],{env,encoding:'utf8'});
if (check.status !== 0) throw Error('Check Expo config before launching QA.');
const config = JSON.parse(check.stdout);
assert.deepEqual(config.runtimeVersion, {policy:'fingerprint'});
assert.equal(config.android.runtimeVersion, undefined, 'Android must inherit the native fingerprint');
assert.equal(config.android.package, 'com.nwcargo.app.preview.qa');
assert.equal(config.ios.bundleIdentifier, 'com.nwcargo.app');
assert.equal(config.extra.eas.projectId, 'ec25eeec-6f29-46f8-8cfd-b57f04505295');
assert.equal(config.updates.url, 'https://u.expo.dev/' + config.extra.eas.projectId);
assert.equal(config.updates.enabled,true);
assert.equal(config.updates.checkAutomatically,'ON_LOAD');
console.log('PASS', role, 'Android staging QA configuration', qa.channel);
const publishArgs = ['--yes','eas-cli','update','--platform','android',
  '--environment','preview','--channel',qa.channel,'--message','NWC-staging-QA','--non-interactive'];
if (process.argv.includes('--check')) {
  console.log('Staging update fallback: node test-device.cjs --publish-staging');
  process.exit(0);
}
if (process.argv.includes('--publish-staging')) {
  const git = (...args) => {
    const r = spawnSync('git', args, { encoding:'utf8' });
    assert.equal(r.status, 0, 'A staging checkout is required');
    return r.stdout.trim();
  };
  assert.equal(git('branch','--show-current'), 'feature/mobile-staging-api');
  assert.equal(git('status','--porcelain'), '', 'Commit or set aside local changes first');
  const runChecked = (tool, args) => {
    const result = spawnSync(tool,args,{env,stdio:'inherit',shell:process.platform==='win32'});
    if (result.status !== 0) process.exit(result.status || 1);
  };
  runChecked(process.execPath, ['scripts/check-upload-origins.cjs']);
  runChecked('npm',role === 'customer' ? ['run','release:audit'] : ['test']);
  runChecked('npx',publishArgs);
  process.exit(0);
}
const run = spawnSync(process.execPath,[expo,'start','--go','--lan','--clear','--port','8082'],{env,stdio:'inherit'});
process.exit(run.status ?? 1);

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const packageName = process.argv[2] || "com.nwcargo.app";
if (!/^[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)+$/i.test(packageName)) throw new Error("Invalid Android package name.");
const executable = process.platform === "win32" ? "adb.exe" : "adb";
const sdkRoots = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT,
  process.platform === "win32" ? path.join(os.homedir(), "AppData", "Local", "Android", "Sdk") : path.join(os.homedir(), "Android", "Sdk")];
const adbCandidates = [
  fileURLToPath(new URL(`../.tools/platform-tools/${executable}`, import.meta.url)),
  ...sdkRoots.filter(Boolean).map((root) => path.join(root, "platform-tools", executable)),
];
const adb = adbCandidates.find((file) => fs.existsSync(file)) || executable;

function run(args, allowFailure = false) {
  const result = spawnSync(adb, args, { encoding: "utf8", timeout: 20000, windowsHide: true });
  if (result.error?.code === "ENOENT") throw new Error("Android platform-tools (adb) was not found. Install platform-tools or set ANDROID_HOME, connect the phone by USB, and enable USB debugging.");
  if (result.error) throw result.error;
  if (result.status !== 0 && !allowFailure) throw new Error(result.stderr || result.stdout || `adb exited ${result.status}`);
  return result;
}

const devices = run(["devices"]).stdout.split(/\r?\n/).filter((line) => /\tdevice$/.test(line)).map((line) => line.split("\t")[0]);
if (devices.length !== 1) throw new Error("Connect exactly one authorized Android phone. Unlock it and accept its USB debugging prompt.");
const target = ["-s", devices[0]];
const activity = run([...target, "shell", "cmd", "package", "resolve-activity", "--brief", "-a", "android.intent.action.MAIN", "-c", "android.intent.category.LAUNCHER", packageName]).stdout.trim().split(/\r?\n/).at(-1);
if (!activity?.startsWith(`${packageName}/`)) throw new Error(`No launch activity found for ${packageName}. Confirm the Play app is installed.`);

const output = path.resolve(".tmp", `launch-crash-${Date.now()}`);
fs.mkdirSync(output, { recursive: true });
const logPath = path.join(output, "startup.log");
const log = fs.openSync(logPath, "w");
const logger = spawn(adb, [...target, "logcat", "-v", "threadtime", "-b", "main", "-b", "crash", "-b", "system", "-T", "1", "AndroidRuntime:E", "ReactNativeJS:V", "ReactNative:E", "Expo:V", "*:S"], { stdio: ["ignore", log, log], windowsHide: true });
let loggerError;
logger.on("error", (error) => { loggerError = error; });
try {
  await delay(500);
  if (loggerError) throw loggerError;
  run([...target, "shell", "am", "force-stop", packageName]);
  const launch = run([...target, "shell", "am", "start", "-W", "-n", activity], true);
  fs.writeFileSync(path.join(output, "launch.txt"), launch.stdout + launch.stderr);
  await delay(7000);
  const processState = run([...target, "shell", "pidof", packageName], true);
  fs.writeFileSync(path.join(output, "process.txt"), processState.stdout.trim() ? "App process is still running. This does not prove startup rendered successfully.\n" : "App process is not running after launch.\n");
  fs.writeFileSync(path.join(output, "crash-buffer.log"), run([...target, "logcat", "-d", "-b", "crash", "-v", "threadtime"], true).stdout);
} finally {
  logger.kill();
  fs.closeSync(log);
}
console.log(`Launch diagnostics saved locally to ${output}. Nothing was uploaded.`);

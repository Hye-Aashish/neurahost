import { assertSafeConfigPath, generateVhostConfig, VhostOptions } from './webserver-adapters';
import { assertSafePort, shellQuote as q } from './ssh-engine';
import type { NxApplication } from './types';

/**
 * Bash used by the deploy runner. Layout on the VPS for each application:
 *   <base>/releases/<release>   one directory per deployment
 *   <base>/current              symlink to the live release, switched atomically
 *   <base>/env/<release>.sh     variables for that release (mode 600, outside the release)
 *   <base>/env/<release>.run    how that release starts, so a rollback also restores its command
 *   <base>/run.sh               what PM2 runs: starts the release `current` points to
 *   <base>/shared               files that survive releases (Laravel storage)
 *   <base>/.nexdeploy           marks the directory as managed by NexDeploy
 */

export const KEEP_RELEASES = 5;

export type AppKind = 'static' | 'process' | 'php' | 'docker' | 'compose' | 'files';

export function appKind(app: NxApplication): AppKind {
  if (app.framework === 'docker-compose') return 'compose';
  if (app.framework === 'docker') return 'docker';
  if (app.framework === 'laravel' || app.framework === 'php') return 'php';
  if (app.deploymentMode === 'static') return 'static';
  if (app.deploymentMode === 'container') return 'docker';
  if (app.startCommand.trim()) return 'process';
  if (app.deploymentMode === 'custom') return 'files';
  throw new Error('This app runs as a process but has no start command. Add one in the app settings.');
}

export const usesPort = (kind: AppKind) => kind === 'process' || kind === 'docker' || kind === 'compose';
export const usesDocker = (kind: AppKind) => kind === 'docker' || kind === 'compose';

/** Imported sites keep their original directory untouched, so their releases live elsewhere. */
export function appBaseDir(app: NxApplication): string {
  const base = !app.imported && app.websitePath ? app.websitePath : `/var/www/nx-apps/${app.slug}`;
  const clean = assertSafeConfigPath(base, 'Website path');
  if (clean.split('/').filter(Boolean).length < 3) {
    throw new Error(`Website path ${clean} is too close to the file system root. Use a path like /var/www/my-site.`);
  }
  return clean;
}

function relativeFolder(value: string, label: string): string {
  const dir = value.trim().replace(/^(\.?\/)+/, '').replace(/\/+$/, '');
  if (!dir || dir === '.') return '';
  if (!/^[A-Za-z0-9._@/-]+$/.test(dir) || dir.split('/').includes('..')) {
    throw new Error(`${label} must be a relative folder made of letters, digits, dot, dash and underscore`);
  }
  return `/${dir}`;
}

/** Folder of the app inside its release: "" for the repository root, otherwise "/apps/web". */
export const appSubdir = (app: NxApplication) => relativeFolder(app.rootDirectory || '', 'Root directory');

/** The folder the web server serves, relative to a release. */
export function publicSubdir(app: NxApplication, kind: AppKind): string {
  const fallback = app.framework === 'laravel' ? 'public' : kind === 'php' ? '.' : 'dist';
  return appSubdir(app) + relativeFolder(app.outputDirectory || fallback, 'Output directory');
}

/** Name used for every process and container that NexDeploy starts. */
export const managedName = (app: NxApplication) => `nx-${app.slug}`;
/** The process that serves the app now: until its first deployment, an imported app keeps its own. */
export const pm2Name = (app: NxApplication) =>
  app.imported && app.pm2Name && !app.currentReleaseId ? app.pm2Name : managedName(app);

/** Finds Node, pnpm and PM2 whether they came from the distribution or from NVM. */
export function prelude(nodeVersion?: string): string {
  const ver = /^\d{1,2}(\.\d+){0,2}$/.test(nodeVersion || '') ? nodeVersion : '';
  return [
    'set -o pipefail',
    'export LC_ALL=C.UTF-8 DEBIAN_FRONTEND=noninteractive GIT_TERMINAL_PROMPT=0 CI=1',
    'export PATH="$PATH:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"',
    'SUDO=""; [ "$(id -u)" = 0 ] || SUDO="sudo -n"',
    'for d in /opt/nvm "$HOME/.nvm"; do',
    '  if [ -s "$d/nvm.sh" ]; then',
    '    export NVM_DIR="$d"; . "$d/nvm.sh" --no-use',
    `    ${ver ? `nvm use ${ver} >/dev/null 2>&1 || ` : ''}nvm use default >/dev/null 2>&1 || true`,
    '    break',
    '  fi',
    'done',
    'fail() { echo "ERROR: $*" >&2; exit 1; }',
  ].join('\n');
}

/** Writes a file from base64, so its content cannot be misread as shell syntax. `path` is a shell word. */
export function writeFile(path: string, content: string, mode: string, sudo = false): string {
  const b64 = Buffer.from(content, 'utf8').toString('base64');
  const target = sudo ? `$SUDO tee ${path} >/dev/null` : `cat > ${path}`;
  return `(umask 077; printf %s ${q(b64)} | base64 -d | ${target}) && ${sudo ? '$SUDO ' : ''}chmod ${mode} ${path}`;
}

export function preflightScript(
  app: NxApplication,
  kind: AppKind,
  base: string,
  deployUser: string,
  needsGit: boolean
): string {
  const tools: string[] = ['curl'];
  if (needsGit) tools.push('git');
  if (app.packageManager !== 'none' && !usesDocker(kind)) tools.push('node', app.packageManager);
  if (kind === 'process') tools.push('pm2');
  if (usesDocker(kind)) tools.push('docker');
  if (app.framework === 'python') tools.push('python3');
  if (kind === 'php') tools.push('php');
  if (app.framework === 'laravel') tools.push('composer');
  if (app.domain && app.webServer !== 'none') tools.push(app.webServer === 'nginx' ? 'nginx' : 'apache2ctl');
  return [
    prelude(app.nodeVersion),
    `BASE=${q(base)}; OWNER=${q(deployUser)}`,
    'if [ -n "$SUDO" ]; then sudo -n true 2>/dev/null || fail "This SSH user needs passwordless sudo, or connect as root"; fi',
    `for tool in ${Array.from(new Set(tools)).join(' ')}; do`,
    '  command -v "$tool" >/dev/null 2>&1 || fail "$tool is not installed on this server. Install it from Infrastructure > Server Setup."',
    'done',
    `APP=${q(app.id)}`,
    'if [ -e "$BASE/.nexdeploy" ] && [ "$(cat "$BASE/.nexdeploy")" != "$APP" ]; then fail "$BASE belongs to another NexDeploy app. Choose another website path."; fi',
    'if [ -e "$BASE" ] && [ ! -e "$BASE/.nexdeploy" ] && [ -n "$(ls -A "$BASE" 2>/dev/null)" ]; then',
    '  fail "$BASE already contains files that NexDeploy did not create. Choose another website path or move them."',
    'fi',
    'id "$OWNER" >/dev/null 2>&1 || $SUDO useradd --create-home --shell /bin/bash "$OWNER" || fail "Could not create user $OWNER"',
    '$SUDO mkdir -p "$BASE/releases" "$BASE/env" "$BASE/shared" || fail "Could not create $BASE"',
    'echo "$APP" | $SUDO tee "$BASE/.nexdeploy" >/dev/null || fail "Could not write to $BASE"',
    '$SUDO chown "$OWNER": "$BASE" "$BASE/releases" "$BASE/env" "$BASE/shared" "$BASE/.nexdeploy"',
    '$SUDO chmod 755 "$BASE" "$BASE/releases"; $SUDO chmod 700 "$BASE/env"',
    `FREE=$(df -Pm "$BASE" | awk 'NR==2{print $4}')`,
    '[ "$FREE" -ge 500 ] || fail "Only ${FREE} MB of disk space is free; at least 500 MB is needed"',
    'echo "Free disk space: ${FREE} MB"',
    'echo "NX_PREV:$(readlink "$BASE/current" 2>/dev/null || true)"',
  ].join('\n');
}

export function checkoutScript(p: {
  base: string;
  release: string;
  cloneUrl: string;
  branch: string;
  commitSha?: string;
  token?: string;
}): string {
  if (!/^https:\/\/[A-Za-z0-9.-]+(:\d+)?\/[A-Za-z0-9._/-]+$/.test(p.cloneUrl)) {
    throw new Error('Repository URL must be a plain https:// address');
  }
  if (!/^(?!-)[A-Za-z0-9._/-]{1,200}$/.test(p.branch) || p.branch.includes('..')) throw new Error('Invalid branch name');
  if (p.commitSha && !/^[0-9a-f]{40}$/.test(p.commitSha)) throw new Error('Commit must be a full 40-character SHA');
  return [
    prelude(),
    `REL=${q(`${p.base}/releases/${p.release}`)}`,
    'rm -rf -- "$REL"; mkdir -p "$REL" && cd "$REL" || fail "Could not create $REL"',
    `AUTH=$(mktemp -d); trap 'rm -rf -- "$AUTH"' EXIT`,
    ...(p.token
      ? [
          `export NX_GIT_TOKEN=${q(p.token)}`,
          // Git asks this helper for the login, which keeps the token out of URLs and arguments.
          writeFile(
            '"$AUTH/ask"',
            '#!/bin/sh\ncase "$1" in Username*) echo x-access-token;; *) printenv NX_GIT_TOKEN;; esac\n',
            '700'
          ),
          'export GIT_ASKPASS="$AUTH/ask"',
        ]
      : []),
    `git init -q . && git remote add origin ${q(p.cloneUrl)}`,
    `git fetch -q --depth 1 origin ${q(p.commitSha || `refs/heads/${p.branch}`)} || fail "Could not fetch the ${p.commitSha ? 'commit' : 'branch'}. Check the branch name and that the GitHub token can read this repository."`,
    'git checkout -q FETCH_HEAD || fail "Checkout failed"',
    'git submodule update --init --depth 1 --recursive -q || fail "Could not fetch submodules"',
    'echo "NX_SHA:$(git rev-parse HEAD)"',
    'echo "NX_MSG:$(git log -1 --format=%s)"',
    // History is not needed at runtime and must never be reachable over HTTP.
    'rm -rf -- .git',
  ].join('\n');
}

/** Values are single-quoted, so nothing in them is expanded by the shell. */
export function envFile(vars: Record<string, string>): string {
  return Object.entries(vars)
    .map(([k, v]) => `export ${k}=${q(v)}\n`)
    .join('');
}

function dotenvFile(vars: Record<string, string>): string {
  const escape = (v: string) => v.replace(/[\\"$]/g, '\\$&').replace(/\n/g, '\\n');
  return Object.entries(vars)
    .map(([k, v]) => `${k}="${escape(v)}"\n`)
    .join('');
}

function dockerEnvFile(vars: Record<string, string>): string {
  const multiline = Object.keys(vars).find((k) => /[\r\n]/.test(vars[k]));
  if (multiline) {
    throw new Error(`${multiline} contains a line break, which Docker environment files do not support`);
  }
  return Object.entries(vars)
    .map(([k, v]) => `${k}=${v}\n`)
    .join('');
}

export function envScript(
  app: NxApplication,
  kind: AppKind,
  base: string,
  release: string,
  vars: Record<string, string>
): string {
  const work = `${base}/releases/${release}${appSubdir(app)}`;
  const lines = [prelude(), `${writeFile(q(`${base}/env/${release}.sh`), envFile(vars), '600')} || exit 1`];
  if (usesDocker(kind)) {
    lines.push(`${writeFile(q(`${base}/env/${release}.docker`), dockerEnvFile(vars), '600')} || exit 1`);
  }
  if (kind === 'php' && Object.keys(vars).length > 0) {
    lines.push(`${writeFile(q(`${work}/.env`), dotenvFile(vars), '640')} || exit 1`);
  }
  if (app.framework === 'laravel') {
    lines.push(
      `cd ${q(work)} || fail "The root directory does not exist in the repository"`,
      `SHARED=${q(`${base}/shared/storage`)}`,
      'if [ ! -d "$SHARED" ]; then if [ -d storage ]; then cp -a storage "$SHARED"; else mkdir -p "$SHARED"; fi; fi',
      'mkdir -p "$SHARED/app/public" "$SHARED/framework/cache" "$SHARED/framework/sessions" "$SHARED/framework/views" "$SHARED/logs"',
      'rm -rf -- storage && ln -s "$SHARED" storage && mkdir -p bootstrap/cache || fail "Could not link the storage folder"'
    );
  }
  lines.push('echo "Environment prepared"');
  return lines.join('\n');
}

export function installScript(app: NxApplication, base: string, release: string, env: Record<string, string>): string {
  const rel = `${base}/releases/${release}`;
  return [
    prelude(app.nodeVersion),
    `REL=${q(rel)}; WORK=${q(rel + appSubdir(app))}`,
    'cd "$WORK" || fail "The root directory does not exist in the repository"',
    ...(app.framework === 'python'
      ? ['python3 -m venv .venv || fail "python3-venv is not installed on this server"', '. .venv/bin/activate']
      : []),
    // In a workspace monorepo the lockfile sits at the repository root, so install there.
    ...(app.packageManager !== 'none'
      ? [
          'has_lock() { [ -f "$1/package-lock.json" ] || [ -f "$1/pnpm-lock.yaml" ] || [ -f "$1/yarn.lock" ]; }',
          'if ! has_lock "$WORK" && has_lock "$REL"; then echo "Installing from the workspace root"; cd "$REL"; fi',
        ]
      : []),
    envFile(env),
    `bash -eo pipefail -c ${q(app.installCommand)}`,
  ].join('\n');
}

export function commandScript(app: NxApplication, base: string, release: string, command: string): string {
  return [
    prelude(app.nodeVersion),
    `cd ${q(`${base}/releases/${release}${appSubdir(app)}`)} || fail "The root directory does not exist in the repository"`,
    '[ ! -f .venv/bin/activate ] || . .venv/bin/activate',
    'export NODE_ENV=production',
    `. ${q(`${base}/env/${release}.sh`)}`,
    `bash -eo pipefail -c ${q(command)}`,
  ].join('\n');
}

export function releaseRunFile(app: NxApplication, base: string, release: string): string {
  return [
    '# Written by NexDeploy.',
    prelude(app.nodeVersion),
    `cd ${q(`${base}/releases/${release}${appSubdir(app)}`)} || exit 1`,
    '[ ! -f .venv/bin/activate ] || . .venv/bin/activate',
    'export NODE_ENV=production',
    `. ${q(`${base}/env/${release}.sh`)}`,
    'export PORT="$NX_PORT" HOST=127.0.0.1',
    `exec bash -c ${q(app.startCommand)}`,
    '',
  ].join('\n');
}

const launcherFile = (app: NxApplication, base: string) =>
  [
    '#!/usr/bin/env bash',
    '# Written by NexDeploy on every deployment.',
    `export NX_PORT=${assertSafePort(app.port as number)}`,
    `exec bash ${q(base)}/env/"$(basename "$(readlink ${q(`${base}/current`)})")".run`,
    '',
  ].join('\n');
const healthPath = (app: NxApplication) => {
  const p = (app.healthCheckPath || '/').trim();
  if (!/^\/[A-Za-z0-9._~/?=&%-]*$/.test(p)) {
    throw new Error('Health check path must start with / and contain no spaces');
  }
  return p;
};
/** A chosen health path must succeed. For the default "/", even a 404 proves the app is serving. */
const maxStatus = (app: NxApplication) => (app.healthCheckPath && app.healthCheckPath !== '/' ? 400 : 500);

/**
 * Polls with curl and then runs `onFailure` unless an accepted status arrived.
 * `alive` is a shell test that ends the wait early once the process is gone.
 */
function requireHttp(curlArgs: string, max: number, seconds: number, alive: string, onFailure: string[]): string {
  return [
    'CODE=000; OK=0',
    `for i in $(seq 1 ${seconds}); do`,
    `  CODE=$(curl -s -o /dev/null -m 5 -w '%{http_code}' ${curlArgs} || true)`,
    `  if [ "$CODE" -ge 200 ] && [ "$CODE" -lt ${max} ]; then OK=1; break; fi`,
    `  ${alive} || { echo "The process stopped before it answered" >&2; break; }`,
    '  sleep 1',
    'done',
    'if [ "$OK" != 1 ]; then',
    ...onFailure.map((l) => `  ${l}`),
    'fi',
  ].join('\n');
}

const FIND_FREE_PORT = [
  'P=""; for c in $(seq 14001 14999); do ss -ltnH "sport = :$c" | grep -q . || { P=$c; break; }; done',
  '[ -n "$P" ] || fail "No free port for the trial start"',
].join('\n');

/** Uses the port the image exposes, or the reserved port when it exposes none. */
const dockerInnerPort = (app: NxApplication, image: string) =>
  [
    `INNER=$($SUDO docker image inspect --format '{{range $p, $v := .Config.ExposedPorts}}{{$p}} {{end}}' ${image} | tr ' ' '\\n' | sed -n 's#/tcp##p' | head -n 1)`,
    `INNER=\${INNER:-${assertSafePort(app.port as number)}}`,
  ].join('\n');

export function dockerBuildScript(app: NxApplication, base: string, release: string): string {
  return [
    prelude(),
    `cd ${q(`${base}/releases/${release}${appSubdir(app)}`)} || fail "The root directory does not exist in the repository"`,
    app.framework === 'docker-compose'
      ? `$SUDO docker compose --env-file ${q(`${base}/env/${release}.docker`)} -p ${managedName(app)} build || fail "docker compose build failed"`
      : `$SUDO docker build -t ${managedName(app)}:${release} . || fail "docker build failed"`,
  ].join('\n');
}

/** Boots the new release on a spare port. The live site is not touched if this fails. */
export function candidateScript(app: NxApplication, kind: AppKind, base: string, release: string): string {
  const rel = `${base}/releases/${release}`;
  if (kind === 'static' || kind === 'php') {
    const index = kind === 'php' ? 'index.php' : 'index.html';
    const pub = rel + publicSubdir(app, kind);
    return [
      prelude(),
      `[ -d ${q(pub)} ] || fail "The output folder was not produced: ${pub}"`,
      `[ -f ${q(`${pub}/${index}`)} ] || fail "${index} is missing in the output folder"`,
      `chmod -R u+rwX,go+rX ${q(pub)}`,
      'echo "Output verified"',
    ].join('\n');
  }
  if (kind === 'files') return `${prelude()}\necho "Nothing to start"`;
  if (kind === 'compose') return `${prelude()}\necho "Compose services are checked after they start"`;
  if (kind === 'docker') {
    const name = `${managedName(app)}-candidate`;
    const image = `${managedName(app)}:${release}`;
    return [
      prelude(),
      FIND_FREE_PORT,
      dockerInnerPort(app, image),
      `trap '$SUDO docker rm -f ${name} >/dev/null 2>&1' EXIT`,
      `$SUDO docker rm -f ${name} >/dev/null 2>&1 || true`,
      `$SUDO docker run -d --name ${name} --env-file ${q(`${base}/env/${release}.docker`)} -e PORT="$INNER" -p "127.0.0.1:$P:$INNER" ${image} >/dev/null || fail "The container did not start"`,
      requireHttp(
        `"http://127.0.0.1:$P${healthPath(app)}"`,
        maxStatus(app),
        60,
        `[ "$($SUDO docker inspect -f '{{.State.Running}}' ${name})" = true ]`,
        [`$SUDO docker logs --tail 60 ${name} >&2`, 'fail "The container did not answer on port $INNER (HTTP $CODE)"']
      ),
      'echo "Trial container answered with HTTP $CODE"',
    ].join('\n');
  }
  return [
    prelude(app.nodeVersion),
    FIND_FREE_PORT,
    'LOG=$(mktemp)',
    `${writeFile(q(`${base}/env/${release}.run`), releaseRunFile(app, base, release), '600')} || exit 1`,
    `NX_PORT="$P" setsid bash ${q(`${base}/env/${release}.run`)} >"$LOG" 2>&1 &`,
    'PID=$!',
    'cleanup() { kill -TERM -- "-$PID" 2>/dev/null; sleep 1; kill -KILL -- "-$PID" 2>/dev/null; rm -f -- "$LOG"; }',
    'trap cleanup EXIT',
    requireHttp(`"http://127.0.0.1:$P${healthPath(app)}"`, maxStatus(app), 60, 'kill -0 "$PID" 2>/dev/null', [
      'tail -n 60 "$LOG" >&2',
      'fail "The app did not answer (HTTP $CODE). It must listen on the port given in the PORT environment variable."',
    ]),
    'echo "Trial start answered with HTTP $CODE"',
  ].join('\n');
}

/** Switches the symlink in one step; `mv -T` replaces the old link atomically. */
export function switchScript(base: string, release: string): string {
  const target = `releases/${release}`;
  return [
    prelude(),
    `cd ${q(base)} && [ -d ${q(target)} ] || fail "Release ${release} is no longer on the server"`,
    `ln -sfn ${q(target)} .current.new && mv -Tf .current.new current && echo "Now serving $(readlink current)"`,
  ].join('\n');
}

export function startScript(app: NxApplication, kind: AppKind, base: string, release: string): string {
  if (kind === 'process') {
    const name = q(managedName(app));
    const original = app.imported && app.pm2Name && !app.currentReleaseId ? q(app.pm2Name) : '';
    const memory = app.memoryLimitMb ? ` --max-memory-restart ${Math.floor(app.memoryLimitMb)}M` : '';
    return [
      prelude(app.nodeVersion),
      `cd ${q(base)}`,
      `${writeFile(q(`${base}/run.sh`), launcherFile(app, base), '700')} || exit 1`,
      // The original process of an imported app is only stopped, so it can be started again.
      ...(original ? [`pm2 stop ${original} >/dev/null || fail "Could not stop the existing process"`] : []),
      `pm2 delete ${name} >/dev/null 2>&1 || true`,
      `pm2 start ${q(`${base}/run.sh`)} --name ${name} --interpreter bash --time${memory} >/dev/null || fail "PM2 could not start the app"`,
      'pm2 save >/dev/null || echo "Warning: pm2 save failed"',
      `echo "Started ${managedName(app)}"`,
    ].join('\n');
  }
  if (kind === 'docker') {
    const name = managedName(app);
    const image = `${name}:${release}`;
    return [
      prelude(),
      dockerInnerPort(app, image),
      `$SUDO docker rm -f ${name} >/dev/null 2>&1 || true`,
      `$SUDO docker run -d --name ${name} --restart unless-stopped --env-file ${q(`${base}/env/${release}.docker`)} -e PORT="$INNER" -p "127.0.0.1:${app.port}:$INNER" ${image} >/dev/null || fail "The container did not start"`,
      `echo "Started container ${name}"`,
    ].join('\n');
  }
  if (kind === 'compose') {
    return [
      prelude(),
      `cd ${q(`${base}/releases/${release}${appSubdir(app)}`)} || fail "Release folder missing"`,
      `$SUDO env PORT=${app.port} docker compose --env-file ${q(`${base}/env/${release}.docker`)} -p ${managedName(app)} up -d --remove-orphans || fail "docker compose failed"`,
    ].join('\n');
  }
  return `${prelude()}\necho "No process to start"`;
}

/** Makes PM2 bring the app back after a reboot. Needs root, so it runs as the SSH user. */
export function pm2StartupScript(app: NxApplication, user: string): string {
  return [
    prelude(app.nodeVersion),
    `systemctl is-enabled ${q(`pm2-${user}`)} >/dev/null 2>&1 && exit 0`,
    `H=$(getent passwd ${q(user)} | cut -d: -f6)`,
    `$SUDO env PATH="$PATH" "$(command -v pm2)" startup systemd -u ${q(user)} --hp "$H" >/dev/null && echo "PM2 will start on boot"`,
  ].join('\n');
}

export function healthScript(app: NxApplication, kind: AppKind): string {
  if (usesPort(kind)) {
    return [
      prelude(app.nodeVersion),
      requireHttp(`"http://127.0.0.1:${app.port}${healthPath(app)}"`, maxStatus(app), 45, 'true', [
        ...(kind === 'process' ? [`pm2 logs ${q(managedName(app))} --lines 40 --nostream >&2 || true`] : []),
        `fail "The app is not answering on port ${app.port} (HTTP $CODE)"`,
      ]),
      `echo "Port ${app.port} answered with HTTP $CODE"`,
    ].join('\n');
  }
  if (!app.domain || app.webServer === 'none') return `${prelude()}\necho "No domain to check"`;
  // Ask the local web server directly, so this works before DNS points here.
  const local = [80, 443].map((p) => `--resolve ${q(`${app.domain}:${p}:127.0.0.1`)}`).join(' ');
  return [
    prelude(),
    requireHttp(`-L -k ${local} ${q(`http://${app.domain}${healthPath(app)}`)}`, 400, 10, 'true', [
      `fail "${app.domain} answered with HTTP $CODE on this server"`,
    ]),
    `echo "${app.domain} answered with HTTP $CODE"`,
  ].join('\n');
}

function siteFiles(app: NxApplication) {
  const nginx = app.webServer === 'nginx';
  const dir = `/etc/${nginx ? 'nginx' : 'apache2'}`;
  const file = `nx-${app.slug}${nginx ? '' : '.conf'}`;
  return { nginx, available: `${dir}/sites-available/${file}`, enabled: `${dir}/sites-enabled/${file}` };
}

/** Finds the PHP socket and any existing certificate, and refuses a domain another site already serves. */
export function webProbeScript(app: NxApplication): string {
  const domain = app.domain as string;
  const pattern = `^[[:space:]]*(ServerName|ServerAlias|server_name)([[:space:]]+[^;]*)?[[:space:]]${domain.replace(/\./g, '\\.')}([[:space:];]|$)`;
  return [
    prelude(),
    `OTHER=$(grep -lsE ${q(pattern)} /etc/apache2/sites-enabled/* /etc/nginx/sites-enabled/* /etc/nginx/conf.d/*.conf 2>/dev/null | grep -vxF ${q(siteFiles(app).enabled)} | head -n 1)`,
    `[ -z "$OTHER" ] || fail "${domain} is already served by $OTHER. Disable that site first, or use another domain."`,
    'SOCK=$(ls /run/php/php*-fpm.sock 2>/dev/null | sort -V | tail -n 1); echo "NX_PHP:$SOCK"',
    `C=${q(`/etc/letsencrypt/live/${domain}`)}`,
    'if $SUDO test -f "$C/fullchain.pem"; then echo "NX_CERT:$C"; fi',
  ].join('\n');
}

export function vhostFor(
  app: NxApplication,
  kind: AppKind,
  base: string,
  probe: { phpSocket?: string; certDir?: string }
): string {
  const opts: VhostOptions = {
    webServer: app.webServer === 'nginx' ? 'nginx' : 'apache',
    domain: app.domain as string,
    mode: kind === 'php' ? 'php' : usesPort(kind) ? 'proxy' : 'static',
    documentRoot: `${base}/current${publicSubdir(app, kind)}`,
    proxyPort: app.port,
    phpSocket: probe.phpSocket,
    spaFallback: app.framework !== 'static' && app.framework !== 'nextjs-static',
    sslCertPath: probe.certDir ? `${probe.certDir}/fullchain.pem` : undefined,
    sslKeyPath: probe.certDir ? `${probe.certDir}/privkey.pem` : undefined,
  };
  return `# Managed by NexDeploy. Changes are overwritten on the next deployment.\n${generateVhostConfig(opts)}`;
}

/** Installs the site config, validates it, and puts the old one back when validation fails. */
export function installVhostScript(app: NxApplication, config: string): string {
  const { nginx, available, enabled } = siteFiles(app);
  return [
    prelude(),
    `F=${q(available)}; E=${q(enabled)}`,
    ...(nginx
      ? []
      : [
          '$SUDO a2enmod -q proxy proxy_http proxy_wstunnel proxy_fcgi rewrite headers ssl setenvif >/dev/null || fail "Could not enable the Apache modules"',
        ]),
    'WAS_ENABLED=0; [ -L "$E" ] && WAS_ENABLED=1',
    '$SUDO rm -f "$F.nxbak"; [ ! -f "$F" ] || $SUDO cp -p "$F" "$F.nxbak"',
    `${writeFile('"$F.new"', config, '644', true)} || fail "Could not write $F"`,
    '$SUDO mv -f "$F.new" "$F" && $SUDO ln -sfn "$F" "$E"',
    `if ! OUT=$($SUDO ${nginx ? 'nginx -t' : 'apache2ctl configtest'} 2>&1); then`,
    '  if [ -f "$F.nxbak" ]; then $SUDO mv -f "$F.nxbak" "$F"; else $SUDO rm -f "$F"; fi',
    '  [ "$WAS_ENABLED" = 1 ] || $SUDO rm -f "$E"',
    '  echo "$OUT" >&2; fail "The web server rejected the new configuration; the previous one was restored"',
    'fi',
    'echo "Configuration for the site is valid"',
  ].join('\n');
}

export function restoreVhostScript(app: NxApplication): string {
  const { available, enabled } = siteFiles(app);
  return [
    prelude(),
    `F=${q(available)}; E=${q(enabled)}`,
    'if [ -f "$F.nxbak" ]; then $SUDO mv -f "$F.nxbak" "$F"; else $SUDO rm -f "$F" "$E"; fi',
  ].join('\n');
}

export function reloadWebServerScript(webServer: string): string {
  const nginx = webServer === 'nginx';
  return [
    prelude(),
    `$SUDO ${nginx ? 'nginx -t' : 'apache2ctl configtest'} 2>&1 || fail "The web server configuration is invalid, so it was not reloaded"`,
    `$SUDO systemctl reload-or-restart ${nginx ? 'nginx' : 'apache2'} && echo "Web server reloaded"`,
  ].join('\n');
}

export function phpPermissionsScript(app: NxApplication, base: string, release: string): string {
  const storage = q(`${base}/shared/storage`);
  return [
    prelude(),
    `cd ${q(`${base}/releases/${release}${appSubdir(app)}`)} || exit 1`,
    '[ ! -f .env ] || $SUDO chgrp www-data .env',
    ...(app.framework === 'laravel'
      ? [`$SUDO chgrp -R www-data ${storage} bootstrap/cache && $SUDO chmod -R g+rwX ${storage} bootstrap/cache || exit 1`]
      : []),
    // PHP caches compiled files by path, so it must notice the new release.
    'for s in /run/php/php*-fpm.sock; do [ -S "$s" ] && $SUDO systemctl reload "$(basename "$s" .sock)" 2>/dev/null; done',
    'echo "PHP permissions set"',
  ].join('\n');
}

/** Deletes releases that are neither live nor listed in `keep`. */
export function pruneScript(app: NxApplication, kind: AppKind, base: string, keep: string[]): string {
  return [
    prelude(),
    `BASE=${q(base)}; cd "$BASE/releases" || exit 0`,
    'LIVE=$(basename "$(readlink "$BASE/current")")',
    `KEEP=" $LIVE ${keep.join(' ')} "`,
    'for r in *; do',
    '  [ -d "$r" ] || continue',
    '  case "$KEEP" in *" $r "*) continue;; esac',
    '  $SUDO rm -rf -- "$BASE/releases/$r" "$BASE/env/$r.sh" "$BASE/env/$r.run" "$BASE/env/$r.docker"',
    ...(kind === 'docker' ? [`  $SUDO docker image rm "${managedName(app)}:$r" >/dev/null 2>&1 || true`] : []),
    '  echo "Removed old release $r"',
    'done',
  ].join('\n');
}

/** Undoes a first activation: nothing served this app through NexDeploy before it. */
export function undoFirstStartScript(app: NxApplication, kind: AppKind, base: string): string {
  const name = managedName(app);
  return [
    prelude(app.nodeVersion),
    `rm -f ${q(`${base}/current`)}`,
    ...(kind === 'process' ? [`pm2 delete ${q(name)} >/dev/null 2>&1; pm2 save --force >/dev/null 2>&1`] : []),
    ...(kind === 'process' && app.imported && app.pm2Name ? [`pm2 start ${q(app.pm2Name)} >/dev/null && pm2 save >/dev/null`] : []),
    ...(kind === 'docker' ? [`$SUDO docker rm -f ${name} >/dev/null 2>&1`] : []),
    ...(kind === 'compose' ? [`$SUDO docker compose -p ${name} down >/dev/null 2>&1`] : []),
    'exit 0',
  ].join('\n');
}

/** Turns the site on or off without touching its configuration file. */
export function toggleSiteScript(app: NxApplication, on: boolean): string {
  const { available, enabled } = siteFiles(app);
  return [
    prelude(),
    `[ -f ${q(available)} ] || fail "This site was not created by NexDeploy"`,
    on ? `$SUDO ln -sfn ${q(available)} ${q(enabled)}` : `$SUDO rm -f ${q(enabled)}`,
  ].join('\n');
}

/** Removes the site config that NexDeploy created. Other sites keep running. */
export function removeSiteScript(app: NxApplication): string {
  const { nginx, available, enabled } = siteFiles(app);
  return [
    prelude(),
    `[ -e ${q(available)} ] || exit 0`,
    `$SUDO rm -f ${q(enabled)} ${q(available)} ${q(`${available}.nxbak`)}`,
    `$SUDO ${nginx ? 'nginx -t' : 'apache2ctl configtest'} >/dev/null 2>&1 && $SUDO systemctl reload ${nginx ? 'nginx' : 'apache2'}`,
  ].join('\n');
}
export function processControlScript(app: NxApplication, kind: AppKind, action: 'start' | 'stop' | 'restart'): string {
  if (usesDocker(kind)) {
    const target = kind === 'docker' ? `docker ${action}` : `docker compose -p ${managedName(app)} ${action}`;
    return `${prelude()}\n$SUDO ${target}${kind === 'docker' ? ` ${managedName(app)}` : ''}`;
  }
  return `${prelude(app.nodeVersion)}\npm2 ${action} ${q(pm2Name(app))} && pm2 save >/dev/null`;
}

export function processLogsScript(app: NxApplication, kind: AppKind, lines: number): string {
  const n = Math.min(1000, Math.max(10, Math.floor(lines) || 200));
  if (kind === 'docker') return `${prelude()}\n$SUDO docker logs --tail ${n} ${managedName(app)} 2>&1`;
  if (kind === 'compose') return `${prelude()}\n$SUDO docker compose -p ${managedName(app)} logs --tail ${n} --no-color 2>&1`;
  if (kind === 'process') return `${prelude(app.nodeVersion)}\npm2 logs ${q(pm2Name(app))} --lines ${n} --nostream 2>&1`;
  const { nginx } = siteFiles(app);
  const file = nginx ? '/var/log/nginx/error.log' : `/var/log/apache2/${app.domain}-error.log`;
  return `${prelude()}\n$SUDO tail -n ${n} ${q(file)} 2>&1`;
}

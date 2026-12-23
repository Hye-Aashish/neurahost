export interface SoftwarePackageSpec {
  id: string;
  label: string;
  category: 'webserver' | 'runtime' | 'database' | 'tooling' | 'security';
  versions: string[];
  description: string;
  checkCmd: string;
  buildInstallCmd: (version?: string) => string;
  rollbackNote: string;
}

/** Installs apt packages unless a command already exists. `$SUDO` is set by the script prelude. */
const apt = (command: string, packages: string) =>
  `command -v ${command} >/dev/null 2>&1 || { $SUDO apt-get update -qq && $SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ${packages}; }`;

const npmGlobal = (name: string) =>
  `[ -s /opt/nvm/nvm.sh ] || { echo "Install Node.js first" >&2; exit 1; }; ` +
  `$SUDO bash -c '. /opt/nvm/nvm.sh && npm install -g ${name}' && ` +
  `$SUDO ln -sf "$($SUDO bash -c '. /opt/nvm/nvm.sh >/dev/null; command -v ${name}')" /usr/local/bin/${name}`;

/** Commands target Debian and Ubuntu. Each one is safe to run again. */
export const SOFTWARE_CATALOG: SoftwarePackageSpec[] = [
  {
    id: 'apache',
    label: 'Apache HTTP Server',
    category: 'webserver',
    versions: ['2.4 (apt)'],
    description: 'Web server and reverse proxy with the proxy, rewrite and SSL modules.',
    checkCmd: 'apache2 -v',
    buildInstallCmd: () =>
      `{ ${apt('apache2', 'apache2')}; } && $SUDO a2enmod -q proxy proxy_http proxy_wstunnel proxy_fcgi rewrite headers ssl setenvif && $SUDO systemctl enable --now apache2 && $SUDO systemctl reload apache2`,
    rollbackNote: 'Disable with `sudo systemctl disable --now apache2`. Site configuration stays in place.',
  },
  {
    id: 'nginx',
    label: 'Nginx',
    category: 'webserver',
    versions: ['stable (apt)'],
    description: 'High-concurrency web server and reverse proxy.',
    checkCmd: 'nginx -v',
    buildInstallCmd: () => `{ ${apt('nginx', 'nginx')}; } && $SUDO systemctl enable --now nginx`,
    rollbackNote: 'Disable with `sudo systemctl disable --now nginx`. Site configuration stays in place.',
  },
  {
    id: 'nodejs',
    label: 'Node.js (NVM)',
    category: 'runtime',
    versions: ['22', '24', '20'],
    description: 'Installs NVM in /opt/nvm for all users, so each app can use its own Node.js version.',
    checkCmd: 'node -v',
    buildInstallCmd: (ver = '22') => {
      const safeVer = /^(20|22|24)$/.test(ver) ? ver : '22';
      return [
        apt('curl', 'curl ca-certificates'),
        '$SUDO mkdir -p /opt/nvm',
        `[ -s /opt/nvm/nvm.sh ] || curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | $SUDO env NVM_DIR=/opt/nvm PROFILE=/dev/null bash`,
        `$SUDO bash -c 'export NVM_DIR=/opt/nvm; . /opt/nvm/nvm.sh && nvm install ${safeVer} && { [ -s /opt/nvm/alias/default ] || nvm alias default ${safeVer}; }'`,
        '$SUDO chmod -R a+rX /opt/nvm',
        `{ for b in node npm npx; do $SUDO ln -sf "$($SUDO bash -c ". /opt/nvm/nvm.sh >/dev/null; command -v $b")" /usr/local/bin/$b; done; }`,
      ].join(' && ');
    },
    rollbackNote: 'Remove a version with `nvm uninstall <version>`. Installed versions do not replace each other.',
  },
  {
    id: 'pm2',
    label: 'PM2 Process Manager',
    category: 'runtime',
    versions: ['latest'],
    description: 'Keeps Node.js, NestJS, Express, Next.js and Python apps running. Needs Node.js.',
    checkCmd: 'pm2 -v',
    buildInstallCmd: () => npmGlobal('pm2'),
    rollbackNote: 'Running PM2 processes are not touched.',
  },
  {
    id: 'php',
    label: 'PHP-FPM & Composer',
    category: 'runtime',
    versions: ['apt'],
    description: 'Runs PHP and Laravel apps.',
    checkCmd: 'php -v',
    buildInstallCmd: () =>
      `{ command -v composer >/dev/null 2>&1 && ls /run/php/php*-fpm.sock >/dev/null 2>&1; } || { $SUDO apt-get update -qq && $SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y -qq php-fpm php-cli php-mysql php-pgsql php-sqlite3 php-mbstring php-xml php-curl php-zip php-gd php-bcmath php-intl composer unzip; }`,
    rollbackNote: 'Remove with `sudo apt-get remove php-fpm composer`.',
  },
  {
    id: 'python',
    label: 'Python 3 & venv',
    category: 'runtime',
    versions: ['apt'],
    description: 'Runs Python apps in their own virtual environment.',
    checkCmd: 'python3 --version',
    buildInstallCmd: () =>
      `python3 -c 'import ensurepip' >/dev/null 2>&1 || { $SUDO apt-get update -qq && $SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y -qq python3 python3-venv python3-pip; }`,
    rollbackNote: 'The system uses Python itself, so do not remove it.',
  },
  {
    id: 'git',
    label: 'Git',
    category: 'tooling',
    versions: ['apt'],
    description: 'Fetches the code of each deployment.',
    checkCmd: 'git --version',
    buildInstallCmd: () => apt('git', 'git'),
    rollbackNote: 'Remove with `sudo apt-get remove git`.',
  },
  {
    id: 'pnpm',
    label: 'pnpm',
    category: 'tooling',
    versions: ['latest'],
    description: 'Package manager for projects with a pnpm lockfile. Needs Node.js.',
    checkCmd: 'pnpm -v',
    buildInstallCmd: () => npmGlobal('pnpm'),
    rollbackNote: 'Remove with `npm uninstall -g pnpm`.',
  },
  {
    id: 'yarn',
    label: 'Yarn',
    category: 'tooling',
    versions: ['latest'],
    description: 'Package manager for projects with a yarn lockfile. Needs Node.js.',
    checkCmd: 'yarn -v',
    buildInstallCmd: () => npmGlobal('yarn'),
    rollbackNote: 'Remove with `npm uninstall -g yarn`.',
  },
  {
    id: 'certbot',
    label: 'Certbot (Let’s Encrypt)',
    category: 'security',
    versions: ['apt'],
    description: 'Issues and renews SSL certificates.',
    checkCmd: 'certbot --version',
    buildInstallCmd: () => apt('certbot', 'certbot python3-certbot-apache python3-certbot-nginx'),
    rollbackNote: 'Existing certificates in /etc/letsencrypt stay in place.',
  },
  {
    id: 'postgresql',
    label: 'PostgreSQL',
    category: 'database',
    versions: ['apt'],
    description: 'Database server that listens on 127.0.0.1 only.',
    checkCmd: 'psql --version',
    buildInstallCmd: () => apt('psql', 'postgresql postgresql-contrib'),
    rollbackNote: 'Stop it with `sudo systemctl stop postgresql`. Data stays in place.',
  },
  {
    id: 'mariadb',
    label: 'MariaDB',
    category: 'database',
    versions: ['apt'],
    description: 'MySQL-compatible database server that listens on 127.0.0.1 only.',
    checkCmd: 'mariadb --version',
    buildInstallCmd: () => apt('mariadb', 'mariadb-server'),
    rollbackNote: 'Data stays in /var/lib/mysql.',
  },
  {
    id: 'redis',
    label: 'Redis',
    category: 'database',
    versions: ['apt'],
    description: 'Cache and queue server that listens on 127.0.0.1 only.',
    checkCmd: 'redis-server --version',
    buildInstallCmd: () => apt('redis-server', 'redis-server'),
    rollbackNote: 'Disable with `sudo systemctl disable --now redis-server`.',
  },
  {
    id: 'docker',
    label: 'Docker & Compose',
    category: 'runtime',
    versions: ['stable'],
    description: 'Runs apps that ship a Dockerfile or a Compose file.',
    checkCmd: 'docker --version',
    buildInstallCmd: () =>
      `command -v docker >/dev/null 2>&1 || { curl -fsSL https://get.docker.com -o /tmp/nx-get-docker.sh && $SUDO sh /tmp/nx-get-docker.sh; rc=$?; rm -f /tmp/nx-get-docker.sh; [ "$rc" = 0 ]; }`,
    rollbackNote: 'Containers run separately from Apache and PM2.',
  },
  {
    id: 'ufw',
    label: 'UFW Firewall',
    category: 'security',
    versions: ['apt'],
    description: 'Host firewall. Turn it on from the Firewall page, which always allows SSH first.',
    checkCmd: 'ufw version',
    buildInstallCmd: () => apt('ufw', 'ufw'),
    rollbackNote: 'Installing does not turn the firewall on.',
  },
];

/** Known packages in the order they must be installed: PM2, pnpm and Yarn need Node.js first. */
export function selectPackages(packageIds: string[]): SoftwarePackageSpec[] {
  return SOFTWARE_CATALOG.filter((p) => packageIds.includes(p.id));
}

export function previewSetupPlan(packageIds: string[], versions: Record<string, string> = {}) {
  const warnings: string[] = [];
  if (packageIds.includes('apache') && packageIds.includes('nginx')) {
    warnings.push('Apache and Nginx both use ports 80 and 443. Only one of them can run at a time.');
  }
  return {
    packages: selectPackages(packageIds).map((p) => ({
      id: p.id,
      label: p.label,
      category: p.category,
      version: versions[p.id] || p.versions[0],
      checkCmd: p.checkCmd,
      installPreview: p.buildInstallCmd(versions[p.id]),
      rollbackNote: p.rollbackNote,
    })),
    warnings,
    idempotent: true,
    note: 'Software that is already installed is left as it is. Commands are for Debian and Ubuntu.',
  };
}

import type { FrameworkType } from './types';

export interface DetectedAppSpec {
  name: string;
  rootDirectory: string;
  framework: FrameworkType;
  deploymentMode: 'static' | 'runtime' | 'container' | 'custom';
  packageManager: 'npm' | 'pnpm' | 'yarn' | 'none';
  installCommand: string;
  buildCommand: string;
  startCommand: string;
  outputDirectory: string;
}

export function detectFrameworkFromFiles(
  rootDir: string,
  files: string[],
  pkgJson?: {
    name?: string;
    scripts?: Record<string, string>;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  }
): DetectedAppSpec {
  const fileSet = new Set(files.map((f) => f.toLowerCase()));
  const deps = { ...(pkgJson?.dependencies || {}), ...(pkgJson?.devDependencies || {}) };
  const folderName = rootDir === '.' ? 'app' : rootDir.split('/').filter(Boolean).pop() || 'app';
  const appName = pkgJson?.name?.replace(/^@[^/]+\//, '') || folderName;

  const packageManager: DetectedAppSpec['packageManager'] = fileSet.has('pnpm-lock.yaml')
    ? 'pnpm'
    : fileSet.has('yarn.lock')
    ? 'yarn'
    : pkgJson
    ? 'npm'
    : 'none';

  const installCmd =
    packageManager === 'pnpm'
      ? 'pnpm install --frozen-lockfile'
      : packageManager === 'yarn'
      ? 'yarn install --frozen-lockfile'
      : packageManager === 'npm'
      ? 'npm ci || npm install'
      : '';

  if (fileSet.has('docker-compose.yml') || fileSet.has('docker-compose.yaml')) {
    return {
      name: appName,
      rootDirectory: rootDir,
      framework: 'docker-compose',
      deploymentMode: 'container',
      packageManager: 'none',
      installCommand: '',
      buildCommand: 'docker compose build',
      startCommand: 'docker compose up -d',
      outputDirectory: '',
    };
  }
  if (fileSet.has('dockerfile')) {
    return {
      name: appName,
      rootDirectory: rootDir,
      framework: 'docker',
      deploymentMode: 'container',
      packageManager: 'none',
      installCommand: '',
      buildCommand: 'docker build -t app .',
      startCommand: 'docker run -d app',
      outputDirectory: '',
    };
  }
  if (fileSet.has('nest-cli.json') || deps['@nestjs/core']) {
    return {
      name: appName,
      rootDirectory: rootDir,
      framework: 'nestjs',
      deploymentMode: 'runtime',
      packageManager,
      installCommand: installCmd,
      buildCommand: `${packageManager} run build`,
      startCommand: pkgJson?.scripts?.['start:prod'] || 'node dist/main.js',
      outputDirectory: 'dist',
    };
  }
  if (fileSet.has('next.config.js') || fileSet.has('next.config.mjs') || fileSet.has('next.config.ts') || deps.next) {
    return {
      name: appName,
      rootDirectory: rootDir,
      framework: 'nextjs',
      deploymentMode: 'runtime',
      packageManager,
      installCommand: installCmd,
      buildCommand: `${packageManager} run build`,
      startCommand: `${packageManager} run start`,
      outputDirectory: '.next',
    };
  }
  if (fileSet.has('vite.config.js') || fileSet.has('vite.config.ts') || deps.vite) {
    const isVue = Boolean(deps.vue);
    return {
      name: appName,
      rootDirectory: rootDir,
      framework: isVue ? 'vue-vite' : 'react-vite',
      deploymentMode: 'static',
      packageManager,
      installCommand: installCmd,
      buildCommand: `${packageManager} run build`,
      startCommand: '',
      outputDirectory: 'dist',
    };
  }
  if (fileSet.has('angular.json') || deps['@angular/core']) {
    return {
      name: appName,
      rootDirectory: rootDir,
      framework: 'angular',
      deploymentMode: 'static',
      packageManager,
      installCommand: installCmd,
      buildCommand: `${packageManager} run build`,
      startCommand: '',
      outputDirectory: 'dist',
    };
  }
  if (deps.express || deps.fastify || deps.koa) {
    return {
      name: appName,
      rootDirectory: rootDir,
      framework: 'express',
      deploymentMode: 'runtime',
      packageManager,
      installCommand: installCmd,
      buildCommand: pkgJson?.scripts?.build ? `${packageManager} run build` : '',
      startCommand: pkgJson?.scripts?.start || 'node index.js',
      outputDirectory: '',
    };
  }
  if (fileSet.has('artisan')) {
    return {
      name: appName,
      rootDirectory: rootDir,
      framework: 'laravel',
      deploymentMode: 'runtime',
      packageManager: 'none',
      installCommand: 'composer install --no-dev --optimize-autoloader',
      buildCommand: 'php artisan config:cache',
      startCommand: '',
      outputDirectory: 'public',
    };
  }
  if (fileSet.has('requirements.txt') || fileSet.has('pyproject.toml')) {
    return {
      name: appName,
      rootDirectory: rootDir,
      framework: 'python',
      deploymentMode: 'runtime',
      packageManager: 'none',
      installCommand: 'pip install -r requirements.txt',
      buildCommand: '',
      startCommand: 'python app.py',
      outputDirectory: '',
    };
  }
  if (pkgJson) {
    return {
      name: appName,
      rootDirectory: rootDir,
      framework: 'nodejs',
      deploymentMode: 'runtime',
      packageManager,
      installCommand: installCmd,
      buildCommand: pkgJson.scripts?.build ? `${packageManager} run build` : '',
      startCommand: pkgJson.scripts?.start || 'node index.js',
      outputDirectory: 'dist',
    };
  }
  return {
    name: appName,
    rootDirectory: rootDir,
    framework: 'static',
    deploymentMode: 'static',
    packageManager: 'none',
    installCommand: '',
    buildCommand: '',
    startCommand: '',
    outputDirectory: '.',
  };
}

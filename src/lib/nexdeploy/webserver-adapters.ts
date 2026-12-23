import { assertSafeDomain, assertSafePort } from './ssh-engine';

export interface VhostOptions {
  webServer: 'apache' | 'nginx';
  domain: string;
  aliases?: string[];
  mode: 'static' | 'proxy' | 'php';
  /** Required for static and php sites. */
  documentRoot?: string;
  proxyPort?: number;
  /** Required for php sites, for example /run/php/php8.3-fpm.sock. */
  phpSocket?: string;
  /** Serve index.html for unknown paths, as single page apps need. */
  spaFallback?: boolean;
  sslCertPath?: string;
  sslKeyPath?: string;
}

/** Paths go into web server configuration, so only plain characters are accepted. */
export function assertSafeConfigPath(value: string | undefined, label: string): string {
  if (!value || !/^\/[A-Za-z0-9._@+/-]+$/.test(value) || value.split('/').includes('..')) {
    throw new Error(`${label} must be an absolute path made of letters, digits, dot, dash and underscore`);
  }
  return value.replace(/\/+$/, '');
}

const indent = (lines: string[], by = '    ') => lines.map((l) => (l ? by + l : l)).join('\n');

function apacheBody(opts: VhostOptions): string[] {
  if (opts.mode === 'proxy') {
    const port = assertSafePort(opts.proxyPort as number);
    return [
      'ProxyRequests Off',
      'ProxyPreserveHost On',
      'RequestHeader set X-Forwarded-Proto expr=%{REQUEST_SCHEME}',
      // The rewrite must come first: ProxyPass alone would answer a websocket upgrade over plain HTTP.
      'RewriteEngine On',
      'RewriteCond %{HTTP:Upgrade} =websocket [NC]',
      `RewriteRule ^/?(.*) ws://127.0.0.1:${port}/$1 [P,L]`,
      `ProxyPass / http://127.0.0.1:${port}/`,
      `ProxyPassReverse / http://127.0.0.1:${port}/`,
    ];
  }
  const root = assertSafeConfigPath(opts.documentRoot, 'Document root');
  const php =
    opts.mode === 'php'
      ? [
          '<FilesMatch "\\.php$">',
          `    SetHandler "proxy:unix:${assertSafeConfigPath(opts.phpSocket, 'PHP socket')}|fcgi://localhost"`,
          '</FilesMatch>',
        ]
      : [];
  const index = opts.mode === 'php' ? 'index.php' : opts.spaFallback ? 'index.html' : '';
  return [
    `DocumentRoot ${root}`,
    `<Directory ${root}>`,
    '    Options -Indexes +FollowSymLinks',
    '    AllowOverride All',
    '    Require all granted',
    ...(opts.mode === 'php' ? ['    DirectoryIndex index.php index.html'] : []),
    ...(index ? [`    FallbackResource /${index}`] : []),
    '</Directory>',
    ...php,
    // Never serve repository data, environment files or other dotfiles. Certificates use .well-known.
    '<LocationMatch "/\\.(?!well-known/)">',
    '    Require all denied',
    '</LocationMatch>',
  ];
}

export function generateApacheVhost(opts: VhostOptions): string {
  const domain = assertSafeDomain(opts.domain);
  const aliases = (opts.aliases || []).map(assertSafeDomain);
  const names = [`ServerName ${domain}`, ...(aliases.length ? [`ServerAlias ${aliases.join(' ')}`] : [])];
  const logs = (suffix: string) => [
    `ErrorLog \${APACHE_LOG_DIR}/${domain}${suffix}-error.log`,
    `CustomLog \${APACHE_LOG_DIR}/${domain}${suffix}-access.log combined`,
  ];
  const vhost = (port: number, lines: string[]) => `<VirtualHost *:${port}>\n${indent(lines)}\n</VirtualHost>\n`;
  const body = apacheBody(opts);
  if (!opts.sslCertPath || !opts.sslKeyPath) return vhost(80, [...names, ...body, ...logs('')]);

  const redirect = [
    'RewriteEngine On',
    'RewriteCond %{REQUEST_URI} !^/\\.well-known/acme-challenge/',
    'RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301,NE]',
  ];
  return [
    vhost(80, [...names, ...redirect, ...logs('')]),
    vhost(443, [
      ...names,
      ...body,
      'SSLEngine on',
      `SSLCertificateFile ${assertSafeConfigPath(opts.sslCertPath, 'Certificate path')}`,
      `SSLCertificateKeyFile ${assertSafeConfigPath(opts.sslKeyPath, 'Key path')}`,
      'Header always set X-Content-Type-Options "nosniff"',
      'Header always set Referrer-Policy "strict-origin-when-cross-origin"',
      ...logs('-ssl'),
    ]),
  ].join('\n');
}

function nginxBody(opts: VhostOptions): string[] {
  if (opts.mode === 'proxy') {
    return [
      'client_max_body_size 50m;',
      'location / {',
      `    proxy_pass http://127.0.0.1:${assertSafePort(opts.proxyPort as number)};`,
      '    proxy_http_version 1.1;',
      '    proxy_set_header Upgrade $http_upgrade;',
      '    proxy_set_header Connection "upgrade";',
      '    proxy_set_header Host $host;',
      '    proxy_set_header X-Real-IP $remote_addr;',
      '    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;',
      '    proxy_set_header X-Forwarded-Proto $scheme;',
      '}',
    ];
  }
  const root = assertSafeConfigPath(opts.documentRoot, 'Document root');
  const denyDotfiles = ['location ~ /\\.(?!well-known/) {', '    deny all;', '}'];
  if (opts.mode === 'php') {
    return [
      `root ${root};`,
      'index index.php index.html;',
      'client_max_body_size 50m;',
      ...denyDotfiles,
      'location / {',
      '    try_files $uri $uri/ /index.php?$query_string;',
      '}',
      'location ~ \\.php$ {',
      '    include snippets/fastcgi-php.conf;',
      `    fastcgi_pass unix:${assertSafeConfigPath(opts.phpSocket, 'PHP socket')};`,
      '    fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;',
      '    fastcgi_param DOCUMENT_ROOT $realpath_root;',
      '}',
    ];
  }
  return [
    `root ${root};`,
    'index index.html;',
    ...denyDotfiles,
    'location / {',
    `    try_files $uri $uri/ ${opts.spaFallback ? '/index.html' : '=404'};`,
    '}',
  ];
}

export function generateNginxVhost(opts: VhostOptions): string {
  const names = [opts.domain, ...(opts.aliases || [])].map(assertSafeDomain).join(' ');
  const block = (lines: string[]) => `server {\n${indent(lines)}\n}\n`;
  const body = nginxBody(opts);
  if (!opts.sslCertPath || !opts.sslKeyPath) return block(['listen 80;', `server_name ${names};`, ...body]);
  return [
    block(['listen 80;', `server_name ${names};`, 'return 301 https://$host$request_uri;']),
    block([
      'listen 443 ssl;',
      `server_name ${names};`,
      `ssl_certificate ${assertSafeConfigPath(opts.sslCertPath, 'Certificate path')};`,
      `ssl_certificate_key ${assertSafeConfigPath(opts.sslKeyPath, 'Key path')};`,
      'ssl_protocols TLSv1.2 TLSv1.3;',
      ...body,
    ]),
  ].join('\n');
}

export function generateVhostConfig(opts: VhostOptions): string {
  return opts.webServer === 'nginx' ? generateNginxVhost(opts) : generateApacheVhost(opts);
}

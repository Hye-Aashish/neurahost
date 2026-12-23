export interface HelpArticle {
  title: string;
  steps: string[];
}

/** Answers on the support page. Steps describe what the customer portal really offers. */
export const HELP_ARTICLES: Record<'hosting' | 'wordpress' | 'servers' | 'billing', HelpArticle[]> = {
  hosting: [
    {
      title: 'How to connect your custom domain',
      steps: [
        'Open Dashboard > Services and copy the IP address of your service.',
        'At your domain registrar, open the DNS settings and create an A record for @ with this IP address.',
        'Create a second A record for www with the same IP address, or a CNAME from www to your domain.',
        'Wait for the change to spread. It often takes less than an hour, but it can take up to 48 hours.',
      ],
    },
    {
      title: 'Getting a free Let’s Encrypt SSL certificate',
      steps: [
        'First point the domain to your server. A certificate can be issued only when the domain already resolves to it.',
        'In cPanel, open SSL/TLS Status and run AutoSSL.',
        'If your service has no control panel, open a support ticket with the domain name and we issue the certificate.',
      ],
    },
    {
      title: 'Creating email addresses in cPanel',
      steps: [
        'Open Dashboard > Services, reveal the login details and sign in to the control panel.',
        'Choose Email Accounts > Create, then enter the address and a strong password.',
        'Set the MX, SPF and DKIM records that cPanel shows under Email Deliverability, otherwise mail may land in spam.',
      ],
    },
    {
      title: 'Uploading website files',
      steps: [
        'In cPanel, open File Manager and upload your files into public_html.',
        'For many files, upload one ZIP file and extract it there.',
        'Over SFTP, use the server address, user name and port shown in Dashboard > Services.',
      ],
    },
  ],
  wordpress: [
    {
      title: 'Turning on page and object caching',
      steps: [
        'Install the LiteSpeed Cache plugin if your server runs LiteSpeed.',
        'Under LiteSpeed Cache > Cache, switch on Enable Cache.',
        'For Redis, open the Object tab, choose Redis and test the connection. Ask support if the test fails.',
        'Keep cart, checkout and account pages out of the page cache.',
      ],
    },
    {
      title: 'Testing changes on a staging copy',
      steps: [
        'Create a subdomain such as staging.example.com.',
        'Copy the files and the database to it with a plugin such as WP Staging or Duplicator.',
        'Under Settings > Reading, discourage search engines on the copy.',
        'Test updates there first, then repeat them on the live site after a backup.',
      ],
    },
    {
      title: 'Fixing “Allowed memory size exhausted”',
      steps: [
        'Open wp-config.php and add this line above “That’s all, stop editing”: define(\'WP_MEMORY_LIMIT\', \'256M\');',
        'If the error stays, raise memory_limit in the PHP settings of your control panel.',
        'If it still returns, disable plugins one at a time. A single plugin is often the cause.',
      ],
    },
    {
      title: 'Cleaning up WooCommerce tables',
      steps: [
        'Take a backup first.',
        'Under WooCommerce > Status > Tools, clear transients and expired sessions.',
        'Under WooCommerce > Status > Scheduled Actions, check for a large number of failed or completed actions.',
        'Delete old post revisions with a clean-up plugin.',
      ],
    },
  ],
  servers: [
    {
      title: 'Signing in to your VPS with an SSH key',
      steps: [
        'On your computer, run: ssh-keygen -t ed25519',
        'Copy the public key to the server: ssh-copy-id -p PORT USER@SERVER_IP',
        'The address, user and port are shown in Dashboard > Services.',
        'Check that you can sign in with the key before you turn off password sign-in.',
      ],
    },
    {
      title: 'Setting up the UFW firewall and fail2ban',
      steps: [
        'Allow your SSH port first, otherwise you lock yourself out: ufw allow 22/tcp (use your own port).',
        'Allow web traffic: ufw allow 80,443/tcp',
        'Turn the firewall on: ufw enable',
        'Install fail2ban with apt install fail2ban. On Debian and Ubuntu it protects SSH by default.',
      ],
    },
    {
      title: 'Backups',
      steps: [
        'If the backup add-on is part of your service, its details are shown in Dashboard > Services.',
        'Backups that you may download or restore are listed under Dashboard > My Applications.',
        'Keep your own copy of important data as well, in another place.',
      ],
    },
    {
      title: 'Adding a storage volume',
      steps: [
        'Open a support ticket with the size you need. After it is attached, find the new disk with lsblk.',
        'Format it only if it is empty: mkfs.ext4 /dev/NAME',
        'Mount it, and add it to /etc/fstab by UUID (see blkid) so that it returns after a restart.',
      ],
    },
  ],
  billing: [
    {
      title: 'Downloading GST tax invoices',
      steps: [
        'Open Dashboard > Invoices.',
        'Choose View to print the invoice, or Download to save it.',
        'An invoice is issued only after the order has been paid.',
      ],
    },
    {
      title: 'Adding or changing your GSTIN',
      steps: [
        'Open Dashboard > Profile and save your company name, address and GSTIN before you order.',
        'You can also enter the GSTIN at checkout.',
        'Invoices that were already issued do not change. Open a ticket for the department “Billing & GST” if one is wrong.',
      ],
    },
    {
      title: 'Paying by UPI, card or net banking',
      steps: [
        'Choose the payment method at checkout. The payment window lists what your bank supports.',
        'You can also add money to your wallet under Dashboard > Billing & Wallet and pay renewals from it.',
      ],
    },
    {
      title: 'Asking for a refund',
      steps: [
        'Read the refund policy to see which plans are covered.',
        'Open a support ticket within 30 days, choose “Billing & GST” and give the order number.',
      ],
    },
  ],
};

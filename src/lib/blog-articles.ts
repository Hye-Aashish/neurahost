export interface BlogArticle {
  slug: string;
  title: string;
  image: string;
  excerpt: string;
  author: string;
  role: string;
  authorImage: string;
  date: string;
  readTime: string;
  tag: string;
  intro: string;
  sections: Array<{ heading: string; paragraphs: string[] }>;
  cta: { label: string; href: string };
}

const photo = (id: string, w: number) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

export const ARTICLES: BlogArticle[] = [
  {
    slug: 'why-we-chose-physical-bare-metal-over-cloud-vapor',
    title: 'Why we swapped public cloud hyper-scalers for physical bare metal in Mumbai',
    image: photo('1558494949-ef010cbdcc31', 1200),
    excerpt:
      'What shared vCPUs and bandwidth charges mean for a steady workload, and when a dedicated server is the better choice.',
    author: 'Arvind Sharma',
    role: 'Chief Systems Architect',
    authorImage: photo('1507003211169-0a1dd7228f2d', 150),
    date: 'November 2026',
    readTime: '3 min read',
    tag: 'ARCHITECTURE',
    intro:
      'For years, Indian engineering teams were told that production needs a foreign hyperscale cloud. For a workload that is steady and predictable, it is worth checking that claim against your own numbers.',
    sections: [
      {
        heading: '1. The hidden cost of steal time',
        paragraphs: [
          'A standard cloud instance rarely gives you a whole physical CPU core. You share it with other customers through a hypervisor. When they are busy, your virtual machine waits. Linux reports this as steal time.',
          'You can see it yourself: run top or vmstat 1 on the server during your busiest hour and watch the st column. A value that stays above a few percent means that your queries are waiting for a processor that somebody else is using.',
        ],
      },
      {
        heading: '2. Bandwidth charges and local peering',
        paragraphs: [
          'Large clouds usually charge for each gigabyte that leaves their network. Backups, video and large downloads can make this the biggest line on the bill. Before you compare server prices, add the traffic of a normal month.',
          'Distance matters as well. When your customers are in India, a server in India that exchanges traffic locally avoids a trip to another continent and back.',
        ],
      },
      {
        heading: '3. When to choose which',
        paragraphs: [
          'Choose cloud instances when your load changes a lot from hour to hour, or when you need many managed services from one provider.',
          'Choose a dedicated server when your load is steady, when a database needs constant performance, or when traffic charges dominate your bill. Many teams use both.',
        ],
      },
    ],
    cta: { label: 'View dedicated servers', href: '/dedicated' },
  },
  {
    slug: 'demystifying-indian-gst-on-web-hosting',
    title: 'Demystifying 18% GST and tax credit invoices for Indian developers',
    image: photo('1486406146926-c627a92ad1ab', 1200),
    excerpt: 'What a hosting invoice must contain, when IGST applies, and how a registered business claims input tax credit.',
    author: 'Rohan Deshmukh',
    role: 'Customer Reliability',
    authorImage: photo('1500648767791-00dcc994a43e', 150),
    date: 'October 2026',
    readTime: '3 min read',
    tag: 'BUSINESS & TAX',
    intro:
      'Web hosting is taxed at 18% GST. If your business is registered for GST, you can usually set this amount off against the GST that you collect. The invoice has to be right for that.',
    sections: [
      {
        heading: '1. CGST and SGST, or IGST',
        paragraphs: [
          'When supplier and customer are in the same state, the 18% is split into 9% CGST and 9% SGST. When they are in different states, the invoice shows 18% IGST. The total is the same.',
          'The first two digits of a GSTIN are the state code. 27, for example, is Maharashtra.',
        ],
      },
      {
        heading: '2. What the invoice needs',
        paragraphs: [
          'Check the name, address and GSTIN of both sides, the invoice number and date, the SAC code (998315 for hosting), the taxable value, and the tax rate and amount.',
          'Without your GSTIN, the invoice counts as a sale to a consumer, and the credit is lost. Save your GSTIN in your profile before you order.',
        ],
      },
      {
        heading: '3. Claiming the credit',
        paragraphs: [
          'After the supplier files its return, the invoice appears in your GSTR-2B. Compare it with your records and claim the credit in GSTR-3B.',
          'This article is general information. Rules change, so ask your accountant about your own case.',
        ],
      },
    ],
    cta: { label: 'See plans and prices', href: '/pricing' },
  },
  {
    slug: 'tuning-woocommerce-under-500ms',
    title: 'Tuning WooCommerce for pages under 500 ms',
    image: photo('1504639725590-34d0984388bd', 1200),
    excerpt: 'The order in which we look at a slow WooCommerce shop: measure, cache, database, then plugins.',
    author: 'Sneha Patel',
    role: 'Hardware & Storage Lead',
    authorImage: photo('1534528741775-53994a69daeb', 150),
    date: 'October 2026',
    readTime: '3 min read',
    tag: 'PERFORMANCE',
    intro:
      'A slow shop is seldom slow for one reason. This is the order that finds the big problems first and avoids changes that do not help.',
    sections: [
      {
        heading: '1. Measure before you change anything',
        paragraphs: [
          'Note the time to first byte of the home page, a category page, a product page and the checkout. Measure while signed out, and more than once.',
          'Install Query Monitor on a staging copy. It lists slow queries and shows which plugin runs them.',
        ],
      },
      {
        heading: '2. Cache what can be cached',
        paragraphs: [
          'A full page cache answers most visitors without running PHP. Keep the cart, checkout and account pages out of it.',
          'Those pages gain from an object cache such as Redis, because WordPress then stops repeating the same database reads.',
        ],
      },
      {
        heading: '3. Look after the database',
        paragraphs: [
          'Check the size of autoloaded options. WordPress reads them on every request, and removed plugins often leave large ones behind.',
          'Clear expired sessions and old scheduled actions. Turn on High-Performance Order Storage if all of your extensions support it.',
        ],
      },
      {
        heading: '4. Question every plugin and image',
        paragraphs: [
          'Each plugin can add queries, scripts and styles to every page. Remove the ones you do not need, and load the others only where they are used.',
          'Serve product images as WebP in the size in which they are shown. On phones this often matters more than the server.',
        ],
      },
    ],
    cta: { label: 'View WordPress plans', href: '/wordpress' },
  },
];

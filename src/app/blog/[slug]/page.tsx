import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import { ARTICLES } from '@/lib/blog-articles';

type Props = { params: { slug: string } };

const find = (slug: string) => ARTICLES.find((a) => a.slug === slug);

export function generateMetadata({ params }: Props): Metadata {
  const article = find(params.slug);
  return article ? { title: `${article.title} | NeuraHost`, description: article.excerpt } : {};
}

export default function SingleArticlePage({ params }: Props) {
  const article = find(params.slug);
  if (!article) notFound();

  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      <article className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline">
        <div className="max-w-3xl mx-auto">
          <Link href="/blog" className="inline-flex items-center gap-1.5 text-sm font-medium text-crimson hover:underline mb-8">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to the blog
          </Link>

          <p className="text-sm text-ink-muted mb-4">
            {article.date} &bull; {article.readTime}
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl leading-[1.08] tracking-[-0.03em] mb-6">{article.title}</h1>

          <div className="flex items-center gap-3.5 mb-8">
            <div className="relative w-11 h-11 rounded-full overflow-hidden border border-hairline shrink-0">
              <Image src={article.authorImage} alt="" fill sizes="44px" className="object-cover" />
            </div>
            <div className="text-sm">
              <div className="font-bold">{article.author}</div>
              <div className="text-ink-muted">{article.role}</div>
            </div>
          </div>

          <div className="relative h-72 sm:h-96 w-full rounded-lg overflow-hidden border border-hairline mb-10">
            <Image src={article.image} alt="" fill priority sizes="(max-width: 768px) 100vw, 768px" className="object-cover" />
          </div>

          <div className="text-base leading-relaxed space-y-6">
            <p className="text-lg font-medium">{article.intro}</p>
            {article.sections.map((section) => (
              <section key={section.heading} className="space-y-4">
                <h2 className="font-display font-bold text-2xl tracking-tight pt-4">{section.heading}</h2>
                {section.paragraphs.map((p) => <p key={p}>{p}</p>)}
              </section>
            ))}
          </div>

          <div className="mt-12 pt-8 border-t border-hairline flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link href={article.cta.href} className="btn-primary">
              <span>{article.cta.label}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link href="/blog" className="btn-secondary">
              <span>All articles</span>
            </Link>
          </div>
        </div>
      </article>

      <Footer />
      <CartDrawer />
    </div>
  );
}

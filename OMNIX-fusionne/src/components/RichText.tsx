import Link from 'next/link';

/** Transforme #hashtags en liens vers /tag/[tag]. */
export default function RichText({ text }: { text: string }) {
  const parts = text.split(/(#[\p{L}\p{N}_]+)/gu);
  return <>{parts.map((p, i) => /^#[\p{L}\p{N}_]+$/u.test(p) ? <Link key={i} href={`/tag/${encodeURIComponent(p.slice(1))}`} className="ht">{p}</Link> : <span key={i}>{p}</span>)}</>;
}

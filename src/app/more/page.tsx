'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth, useRequireAuth } from '@/lib/auth';
import { NAV_GROUPS } from '@/lib/navigation';
import { useAdminAccess } from '@/lib/admin-access';
import Icon from '@/components/Icons';
import { BRAND } from '@/lib/brand';

export default function More() {
  const { user } = useRequireAuth();
  const { logout: signOut } = useAuth();
  const router = useRouter(); const pathname = usePathname();
  const isAdmin = useAdminAccess(!!user);
  if (!user) return null;
  const groups = isAdmin ? [...NAV_GROUPS, { label: 'Administration', items: [{ href: '/admin', label: 'Administration', icon: 'shield' }] }] : NAV_GROUPS;
  return (
    <section className="menu-page" aria-labelledby="menu-title">
      <header className="menu-page-heading">
        <span className="plans-eyebrow"><Icon n="menu" size={16} /> NAVIGATION</span>
        <h1 id="menu-title">Tous les modules</h1>
        <p>Retrouvez les services regroupés par usage.</p>
      </header>
      <section className="card menu menu-directory" aria-label="Tous les services OMNIX">
        {groups.map((group, index) => (
          <details className="menu-group" key={group.label} open={group.items.some((item) => pathname.startsWith(item.href) && item.href !== '/') || index === 0}>
            <summary>{group.label}<Icon n="down" size={16} /></summary>
            <div className="menu-group-items">
              {group.items.map((item) => (
                <Link key={item.href} href={item.href} className={'row' + (pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href)) ? ' on' : '')}>
                  <span className="mi"><Icon n={item.icon} size={20} /></span><b>{item.label}</b><Icon n="chevron" size={18} />
                </Link>
              ))}
            </div>
          </details>
        ))}
        <div className="menu-group menu-account">
          <h2>Session</h2>
          <button className="row" onClick={async () => { await signOut(); router.replace('/login'); }}><span className="mi"><Icon n="out" size={20} /></span><b>Se déconnecter</b></button>
        </div>
      </section>
      <p className="foot">{BRAND.name}<br />Auteur : {BRAND.author}</p>
    </section>
  );
}

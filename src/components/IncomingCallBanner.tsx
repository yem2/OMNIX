'use client';
import { useCalls } from '@/lib/calls';
import { useI18n } from '@/lib/i18n';

/** Bandeau simple pour un appel entrant — pas d'écran vidéo complet, voir src/lib/calls.ts. */
export default function IncomingCallBanner() {
  const { state, accept, decline } = useCalls();
  const { t } = useI18n();
  if (state.phase !== 'incoming') return null;
  return (
    <div style={{ position: 'fixed', top: 'env(safe-area-inset-top, 0px)', left: 0, right: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 16px', background: 'var(--surface, #1c1830)', color: 'var(--text, #fff)' }}>
      <span>{t('calls.incoming', { name: state.from.name })}</span>
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={accept}>{t('calls.accept')}</button>
        <button onClick={decline}>{t('calls.decline')}</button>
      </div>
    </div>
  );
}

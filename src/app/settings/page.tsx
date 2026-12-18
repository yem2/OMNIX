import type { Metadata } from 'next';
import SettingsClient from './SettingsClient';

export const metadata: Metadata = { title: 'Paramètres — OMNIX', robots: { index: false, follow: false, noarchive: true } };
export default function SettingsPage() { return <SettingsClient />; }

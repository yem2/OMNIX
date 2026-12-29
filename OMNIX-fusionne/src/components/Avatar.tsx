import { fullName, media } from '@/lib/api';
import type { User } from '@/lib/types';
export default function Avatar({ user, size = 40 }: { user?: Partial<User> | null; size?: number }) {
  const name = fullName(user as User);
  const src = name.trim().toUpperCase() === 'OMNIX' ? '/icon-192' : media(user?.avatarUrl);
  const s = { width: size, height: size, fontSize: size * 0.4 };
  return src ? <img className="avatar" style={s} src={src} alt="" /> : <div className="avatar ph" style={s}>{name[0]}</div>;
}

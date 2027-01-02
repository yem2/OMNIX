export type PublicProfile = {
  id: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  bio?: string | null;
  followersCount?: number;
  followingCount?: number;
  verified?: boolean;
};

/** Fetch only fields safe to expose on a public profile; never serialize account/security data. */
export async function getPublicProfile(id: string): Promise<PublicProfile | null> {
  if (!id || id === 'me' || !/^[\w.-]{1,128}$/.test(id)) return null;
  const origin = (process.env.API_ORIGIN || 'https://unie.space').replace(/\/+$/, '');
  try {
    const response = await fetch(`${origin}/api/users/${encodeURIComponent(id)}`, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 120 },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const raw: any = await response.json();
    const user = raw?.user ?? raw?.data ?? raw;
    if (!user || typeof user !== 'object' || !(user.id ?? user.userId)) return null;
    const count = (value: unknown) => { const n = Number(value); return Number.isFinite(n) && n >= 0 ? n : undefined; };
    return {
      id: String(user.id ?? user.userId),
      firstName: typeof (user.firstName ?? user.first_name) === 'string' ? (user.firstName ?? user.first_name) : undefined,
      lastName: typeof (user.lastName ?? user.last_name) === 'string' ? (user.lastName ?? user.last_name) : undefined,
      username: typeof user.username === 'string' ? user.username : undefined,
      avatarUrl: typeof (user.avatarUrl ?? user.avatar_url) === 'string' ? (user.avatarUrl ?? user.avatar_url) : null,
      coverUrl: typeof (user.coverUrl ?? user.cover_url) === 'string' ? (user.coverUrl ?? user.cover_url) : null,
      bio: typeof user.bio === 'string' ? user.bio.slice(0, 500) : null,
      followersCount: count(user.followersCount ?? user.followers_count),
      followingCount: count(user.followingCount ?? user.following_count),
      verified: user.verified === true,
    };
  } catch {
    return null;
  }
}

// OMNIX — forme JSON d'un utilisateur (identique pour le front, quel que soit le module).

/** SELECT de base des comptes avec compteurs d'abonnés / abonnements. */
export const ACCOUNT_SELECT = `SELECT a.*,
  (SELECT count(*) FROM omnix_follows f WHERE f.followee_id = a.id)::int AS followers_count,
  (SELECT count(*) FROM omnix_follows f WHERE f.follower_id = a.id)::int AS following_count
  FROM omnix_accounts a`;

export function toUser(row, { privateView = false } = {}) {
  const u = {
    id: row.id,
    username: row.username ?? undefined,
    firstName: row.first_name ?? undefined,
    lastName: row.last_name ?? undefined,
    bio: row.bio ?? undefined,
    city: row.city ?? undefined,
    country: row.country ?? undefined,
    avatarUrl: row.avatar_media_id ? `/omnix/media/${row.avatar_media_id}` : null,
    coverUrl: row.cover_media_id ? `/omnix/media/${row.cover_media_id}` : null,
  };
  if (row.followers_count !== undefined) {
    u.followersCount = Number(row.followers_count);
    u.followingCount = Number(row.following_count);
  }
  if (privateView) {
    u.email = row.email;
    u.phone = row.phone ?? undefined;
    u.createdAt = row.created_at;
  }
  return u;
}

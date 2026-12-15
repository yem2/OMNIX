// Chemins et verbes HTTP extraits des annotations Retrofit de l'APK (vérifiés), sauf mention « ? ».
export const E = {
  login: 'auth/login', mfa: 'auth/totp/challenge', logout: 'auth/logout', register: 'auth/register',
  me: 'users/me',
  feed: 'feed',                                         // GET ?limit&cursor&scope&seed
  createPost: 'posts',                                  // POST multipart (champs ? voir README)
  postLike: (id: string) => `posts/${id}/likes`,        // POST / DELETE
  userPosts: (id: string) => `posts/user/${id}`,        // GET ?page&limit
  user: (id: string) => `users/${id}`,
  follow: (id: string) => `users/${id}/follow`,         // POST / DELETE
  conversations: 'messages/conversations',
  conversation: (id: string) => `messages/conversations/${id}`,        // GET ?page&limit | POST {content,replyToId}
  attachment: (id: string) => `messages/conversations/${id}/attachment`, // POST multipart (file ?, content, replyToId)
  reels: 'reels/feed',                                  // GET ?page&limit&seed
  createReel: 'reels',                                  // POST multipart (media ?, caption ?)
  reelLike: (id: string) => `reels/${id}/like`,         // POST / DELETE
  stories: 'stories',                                   // GET (rail) | POST multipart (media ?)
  storyView: (id: string) => `stories/${id}/view`,      // POST
  requestCode: 'auth/request-code', confirmCode: 'auth/confirm-code',   // POST {destination, purpose | code}
  checkResetCode: 'auth/check-reset-code', resetCode: 'auth/reset-code', // POST {destination, code[, password]}
  account: 'users/me/account', updateMe: 'users/me', password: 'users/me/password', email: 'users/me/email',
  privacy: 'users/me/privacy', messaging: 'users/me/messaging-settings', notifPrefs: 'users/me/notification-preferences',
  blocked: 'users/me/blocked', unblock: (id: string) => `users/${id}/block`,
  avatar: 'users/me/avatar', cover: 'users/me/cover',                  // POST multipart (champ ? voir README)
  totpStatus: 'auth/me-totp/status', totpSetup: 'auth/me-totp/setup', totpVerify: 'auth/me-totp/verify', totpDisable: 'auth/me-totp/disable',
  dataExport: 'users/me/data-export', deletion: 'users/me/deletion-request', // GET / POST / DELETE
  tvChannels: 'tv/live/channels', tvResolve: 'tv/live/resolve',       // GET ?group -> {items:[{name,group,logo,playUrl}]} | POST {playUrl,quality} -> {url}
  suggestions: 'users/suggestions',
  notifications: 'notifications',                       // GET ?page&limit
  readAll: 'notifications/read-all',                    // PATCH
};

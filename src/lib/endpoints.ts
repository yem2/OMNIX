// Chemins et verbes HTTP extraits des annotations Retrofit de l'APK (vérifiés), sauf mention « ? ».
export const E = {
  login: 'auth/login', mfa: 'auth/totp/challenge', logout: 'auth/logout', register: 'auth/register',
  me: 'users/me',
  // Routes utilisées par les vues d’activité, découverte, conversation et modération.
  visitors: 'users/me/visitors', activity: 'users/me/activity',
  certStatus: 'users/me/certification', certRequest: 'users/me/certification-request',
  searchUsers: 'users/search', hashtag: (tag: string) => `hashtags/${encodeURIComponent(tag)}`,
  convRead: (id: string) => `messages/conversations/${id}/read`,
  convUnread: (id: string) => `messages/conversations/${id}/unread`,
  convArchive: (id: string) => `messages/conversations/${id}/archive`,
  convPin: (id: string) => `messages/conversations/${id}/pin`,
  convEphemeral: (id: string) => `messages/conversations/${id}/ephemeral`,
  convGroupName: (id: string) => `messages/conversations/${id}/name`,
  convLeave: (id: string) => `messages/conversations/${id}/leave`,
  convAccept: (id: string) => `messages/conversations/${id}/accept`,
  convDecline: (id: string) => `messages/conversations/${id}/decline`,
  msgRequests: 'messages/requests', msgArchived: 'messages/archived', newGroup: 'messages/groups',
  reelView: (id: string) => `reels/${id}/view`, reelSave: (id: string) => `reels/${id}/save`,
  reelRepost: (id: string) => `reels/${id}/repost`, postsSaved: 'posts/saved', postsLiked: 'posts/liked',
  postSave: (id: string) => `posts/${id}/save`, post: (id: string) => `posts/${id}`,
  postComments: (id: string) => `posts/${id}/comments`, reelComments: (id: string) => `reels/${id}/comments`,
  comment: (id: string) => `comments/${id}`, commentLike: (id: string) => `comments/${id}/like`,
  commentReport: (id: string) => `comments/${id}/report`, report: (kind: string, id: string) => `${kind}/${id}/report`,
  supportOpen: 'support/conversations', supportMessages: 'support/messages', supportAttachment: 'support/attachment',
  heartbeat: 'users/me/heartbeat', unreadCount: 'messages/unread-count', suggestions: 'users/suggestions',
  adminCmd: 'admin/cmd', adminCmdHistory: 'admin/cmd/history',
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
  notifications: 'notifications',                       // GET ?page&limit
  readAll: 'notifications/read-all',                    // PATCH
};

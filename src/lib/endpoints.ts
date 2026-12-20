// Chemins et verbes HTTP extraits des annotations Retrofit de l'APK (vérifiés), sauf mention « ? ».
export const E = {
  login: 'auth/login', mfa: 'auth/totp/challenge', logout: 'auth/logout', register: 'auth/register',
  me: 'users/me',
  feed: 'feed',                                         // GET ?limit&cursor&scope&seed
  createPost: 'posts',                                  // POST multipart (champs ? voir README)
  postLike: (id: string) => `posts/${id}/likes`,        // POST / DELETE
  userPosts: (id: string) => `posts/user/${id}`,        // GET ?page&limit
  user: (id: string) => `users/${id}`,
  suggestions: 'users/suggestions',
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
  activity: 'users/me/activity', visitors: 'users/me/visitors',
  certStatus: 'users/me/certification', certRequest: 'users/me/certification/request',
  searchUsers: 'users/search', hashtag: (tag: string) => `hashtags/${encodeURIComponent(tag)}`,
  post: (id: string) => `posts/${id}`, postSave: (id: string) => `posts/${id}/save`,
  postsSaved: 'posts/saved', postsLiked: 'posts/liked', postComments: (id: string) => `posts/${id}/comments`,
  reelComments: (id: string) => `reels/${id}/comments`, reelSave: (id: string) => `reels/${id}/save`,
  reelRepost: (id: string) => `reels/${id}/repost`, reelView: (id: string) => `reels/${id}/view`,
  comment: (id: string) => `comments/${id}`, commentLike: (id: string) => `comments/${id}/like`,
  commentReport: (id: string) => `comments/${id}/report`,
  msgRequests: 'messages/requests', msgArchived: 'messages/archived', newGroup: 'messages/conversations/group',
  convRead: (id: string) => `messages/conversations/${id}/read`, convUnread: (id: string) => `messages/conversations/${id}/unread`,
  convPin: (id: string) => `messages/conversations/${id}/pin`, convArchive: (id: string) => `messages/conversations/${id}/archive`,
  convAccept: (id: string) => `messages/conversations/${id}/accept`, convDecline: (id: string) => `messages/conversations/${id}/decline`,
  convEphemeral: (id: string) => `messages/conversations/${id}/ephemeral`, convGroupName: (id: string) => `messages/conversations/${id}/name`,
  convLeave: (id: string) => `messages/conversations/${id}/leave`, unreadCount: 'messages/unread-count', heartbeat: 'users/me/heartbeat',
  supportOpen: 'support/conversations', supportMessages: 'support/messages', supportAttachment: 'support/attachments',
  report: (kind: string, id: string) => `reports/${kind}/${id}`,
  notifications: 'notifications',                       // GET ?page&limit
  readAll: 'notifications/read-all',                    // PATCH
};

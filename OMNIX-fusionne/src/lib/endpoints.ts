// Chemins et verbes HTTP extraits des annotations Retrofit de l'APK (vérifiés), sauf mention « ? ».
export const E = {
  login: 'auth/login', mfa: 'auth/totp/challenge', logout: 'auth/logout', register: 'auth/register',
  me: 'users/me', accountDeviceHeartbeat: 'account/device-heartbeat',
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
  storyViews: (id: string) => `stories/${id}/views`,    // GET (liste des personnes ayant vu)
  storyReply: (id: string) => `stories/${id}/reply`,    // POST {content}
  requestCode: 'auth/request-code', confirmCode: 'auth/confirm-code',   // POST {destination, purpose | code}
  checkResetCode: 'auth/check-reset-code', resetCode: 'auth/reset-code', // POST {destination, code[, password]}
  account: 'users/me/account', updateMe: 'users/me', password: 'users/me/password', email: 'users/me/email',
  privacy: 'users/me/privacy', messaging: 'users/me/messaging-settings', notifPrefs: 'users/me/notification-preferences',
  blocked: 'users/me/blocked', unblock: (id: string) => `users/${id}/block`,
  avatar: 'users/me/avatar', cover: 'users/me/cover',                  // POST multipart (champ ? voir README)
  totpStatus: 'auth/me-totp/status', totpSetup: 'auth/me-totp/setup', totpVerify: 'auth/me-totp/verify', totpDisable: 'auth/me-totp/disable',
  dataExport: 'users/me/data-export', deletion: 'users/me/deletion-request', // GET / POST / DELETE
  tvChannels: 'tv/live/channels', tvResolve: 'tv/live/resolve',       // GET ?group -> {items:[{name,group,logo,playUrl}]} | POST {playUrl,quality} -> {url}
  vodItems: 'vod/items',                                             // GET ?category&q -> {categories,items}
  vodResolve: (id: string) => `vod/items/${id}/resolve`,             // POST {episode?} -> {url, episodes?}
  adminVod: 'admin/vod', adminVodItem: (id: string) => `admin/vod/${id}`, adminVodProbe: 'admin/vod/probe',
  suggestions: 'users/suggestions',
  notifications: 'notifications',                       // GET ?page&limit
  readAll: 'notifications/read-all',                    // PATCH
  // --- Ajouts (chemins vérifiés dans le dex ; « ? » = verbe ou champs déduits) ---
  post: (id: string) => `posts/${id}`,                  // DELETE
  postComments: (id: string) => `posts/${id}/comments`, // ? GET ?page&limit | POST {content}
  postSave: (id: string) => `posts/${id}/save`,         // ? POST / DELETE
  postsSaved: 'posts/saved', postsLiked: 'posts/liked', // GET ?page&limit
  comment: (id: string) => `comments/${id}`,            // DELETE
  commentLike: (id: string) => `comments/${id}/like`,   // POST / DELETE
  commentReport: (id: string) => `comments/${id}/report`,
  report: (kind: string, id: string) => `report/${kind}/${id}`, // ? POST {reason}
  searchUsers: 'search/users',                          // GET ?q
  hashtag: (t: string) => `hashtags/${encodeURIComponent(t)}`, // GET ?page&limit
  reelComments: (id: string) => `reels/${id}/comments`, // GET | POST {content}
  reelSave: (id: string) => `reels/${id}/save`, reelRepost: (id: string) => `reels/${id}/repost`, reelView: (id: string) => `reels/${id}/view`,
  unreadCount: 'messages/unread-count',
  msgRequests: 'messages/requests', msgArchived: 'messages/conversations/archived',
  newGroup: 'messages/conversations/group',             // ? POST {name, memberIds}
  convPin: (id: string) => `messages/conversations/${id}/pin`, convArchive: (id: string) => `messages/conversations/${id}/archive`,
  convRead: (id: string) => `messages/conversations/${id}/read`, convUnread: (id: string) => `messages/conversations/${id}/unread`,
  convAccept: (id: string) => `messages/conversations/${id}/request/accept`, convDecline: (id: string) => `messages/conversations/${id}/request/decline`,
  convEphemeral: (id: string) => `messages/conversations/${id}/ephemeral`, // ? PUT {seconds}
  convGroupName: (id: string) => `messages/conversations/${id}/group/name`, // ? PATCH {name}
  convLeave: (id: string) => `messages/conversations/${id}/group/leave`,    // ? POST
  heartbeat: 'users/me/heartbeat',                      // ? POST
  visitors: 'users/me/visitors', activity: 'users/me/activity', links: 'users/me/links',
  certStatus: 'users/me/certification-status', certRequest: 'users/me/certification-request',
  supportOpen: 'support/thread/open', supportMessages: 'support/thread/messages', supportAttachment: 'support/thread/attachment',
  notifRead: (id: string) => `notifications/${id}/read`,
  // --- Super Admin OMNIX (backend auto-hébergé server/api.mjs) ---
  plusStatus: 'plus/status', plusCheckout: 'plus/checkout', plusPortal: 'plus/portal', plusInvoices: 'plus/invoices',
  adminAccess: 'admin/access', adminPlans: 'admin/plans', publicPlans: 'plans',
  adminStats: 'admin/stats', adminUsers: 'admin/users', adminUser: (id: string) => `admin/users/${encodeURIComponent(id)}`,
  adminUserControl: (id: string) => `admin/users/${encodeURIComponent(id)}/control`, adminPayments: 'admin/payments',
  adminActivity: 'admin/activity', adminMetrics: 'admin/metrics',
  adminChannels: 'admin/channels', adminChannelsBulk: 'admin/channels/bulk',
  adminChannel: (id: string) => `admin/channels/${id}`,
  adminChannelRequests: 'admin/channel-requests',
  adminChannelRequest: (id: string) => `admin/channel-requests/${id}`,
  publicChannelCatalog: 'tv/status',
  publicVodStatus: 'vod/status',
  adminChannelHealthCheck: (id: string) => `admin/channels/${id}/check`,
  adminChannelHealthCheckAll: 'admin/channels/check-all',
  adminChannelCatalog: 'admin/channel-catalog',
  adminChannelCatalogItem: (id: string) => `admin/channel-catalog/${id}`,
  adminChannelCatalogCheck: (id: string) => `admin/channel-catalog/${id}/check`,
  adminChannelCatalogCheckAll: 'admin/channel-catalog/check-all',
  adminBroadcasts: 'admin/broadcasts', adminSettings: 'admin/settings',
  adminCmd: 'admin/cmd', adminCmdHistory: 'admin/cmd/history', adminCmdInbox: 'admin/cmd/inbox',
  aiAsk: 'ai/ask',
  // --- Chat au repos (chaînes personnelles) + demandes utilisateur ---
  tvRequests: 'tv/requests', tvMyChannels: 'tv/my-channels', tvMyChannelsCheck: 'tv/my-channels/check',
  iptvPlans: 'iptv/plans', iptvMe: 'iptv/me',                        // GET -> {items:[...]} | GET -> {subscription, devices} (sans paiement pour l'instant)
  adminIptvPackages: 'admin/iptv/packages', adminIptvPackageItem: (id: string) => `admin/iptv/packages/${id}`,
  adminIptvLicenses: 'admin/iptv/licenses', adminIptvLicenseItem: (id: string) => `admin/iptv/licenses/${id}`, // admin uniquement
  // --- Musique (streaming légal archive.org : Musopen, Live Music Archive, LibriVox) ---
  musicItems: 'music/items',
  musicTracks: (id: string) => `music/items/${id}/tracks`,
  musicResolve: (id: string) => `music/items/${id}/resolve`,
  adminMusic: 'admin/music', adminMusicItem: (id: string) => `admin/music/${id}`,
  // --- Actualités (flux RSS publics agrégés) ---
  newsItems: 'news/items',
  // --- Marketplace, communautés, stockage personnel ---
  marketListings: 'market/listings',
  marketListing: (id: string) => `market/listings/${id}`,
  communities: 'communities/items',
  community: (id: string) => `communities/items/${id}`,
  communityJoin: (id: string) => `communities/items/${id}/join`,
  communityPosts: (id: string) => `communities/items/${id}/posts`,
  files: 'files/items',
  file: (id: string) => `files/items/${id}`,
  fileDownload: (id: string) => `files/items/${id}/download`,
  // --- Signalisation d'appels par polling (repli sans WebSocket) ---
  callsStart: 'calls/start', callsIncoming: 'calls/incoming',
  call: (id: string) => `calls/${id}`,
  callAccept: (id: string) => `calls/${id}/accept`,
  callAnswer: (id: string) => `calls/${id}/answer`,
  callIce: (id: string) => `calls/${id}/ice`,
  callDecline: (id: string) => `calls/${id}/decline`,
  callHangup: (id: string) => `calls/${id}/hangup`,
};

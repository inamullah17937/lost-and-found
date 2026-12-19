export const selfUserSerializer = (user) => {
  if (!user) return null;
  const u = user.toObject ? user.toObject() : user;
  return {
    id: String(u._id),
    displayName: u.displayName,
    email: u.email,
    role: u.role,
    status: u.status,
    emailVerified: Boolean(u.emailVerified),
    mustChangePassword: Boolean(u.mustChangePassword),
    profile: {
      bio: u.profile?.bio || '',
      city: u.profile?.city || '',
      avatarUrl: u.profile?.avatarUrl || '',
      phone: u.profile?.phone || '',
    },
    privacy: {
      showDisplayName: u.privacy?.showDisplayName !== false,
      allowMessages: u.privacy?.allowMessages !== false,
      notify: {
        claims: u.privacy?.notify?.claims !== false,
        messages: u.privacy?.notify?.messages !== false,
        matches: u.privacy?.notify?.matches !== false,
        listings: u.privacy?.notify?.listings !== false,
        emailAlerts: Boolean(u.privacy?.notify?.emailAlerts),
      },
    },
    lastLoginAt: u.lastLoginAt || null,
    createdAt: u.createdAt,
  };
};

export const publicUserCardSerializer = (user, resolvedCount = 0) => {
  if (!user) return null;
  const u = user.toObject ? user.toObject() : user;
  const d = new Date(u.createdAt);
  const showName = u.privacy?.showDisplayName !== false;
  return {
    id: String(u._id),
    displayName: showName ? u.displayName : 'Anonymous member',
    avatarUrl: u.profile?.avatarUrl || '',
    bio: u.profile?.bio || '',
    city: u.profile?.city || '',
    memberSince: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`,
    resolvedCount,
  };
};

export const adminUserSerializer = (user, counts = null) => {
  if (!user) return null;
  const u = user.toObject ? user.toObject() : user;
  return {
    id: String(u._id),
    displayName: u.displayName,
    email: u.email,
    role: u.role,
    status: u.status,
    suspension: u.suspension || {},
    emailVerified: Boolean(u.emailVerified),
    profile: {
      bio: u.profile?.bio || '',
      city: u.profile?.city || '',
      avatarUrl: u.profile?.avatarUrl || '',
    },
    lastLoginAt: u.lastLoginAt || null,
    createdAt: u.createdAt,
    ...(counts ? { counts } : {}),
  };
};

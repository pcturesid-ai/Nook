// Peran akun yang sedang masuk: 'owner' atau 'kasir'.
export const me = { role: null };
export const isOwner = () => me.role === 'owner';

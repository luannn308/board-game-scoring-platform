export const getAvatarSrc = (avatarUrl?: string): string | null => {
    if (!avatarUrl) return null;
    return avatarUrl.includes("http") ? avatarUrl : `https://lh3.googleusercontent.com/d/${avatarUrl}`;
};

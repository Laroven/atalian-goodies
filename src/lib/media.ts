/** URL privée d'un visuel : servie par /api/media après contrôle de session. */
export const mediaUrl = (path: string | null | undefined, width: 160 | 480 | 960 | 1600 = 480) =>
  path ? `/api/media/${path.split("/").map(encodeURIComponent).join("/")}?w=${width}` : "/api/media/placeholder";

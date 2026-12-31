/** The address of a hero photo in another size or shape, for example "c_limit,w_1280". Cloudinary makes and caches it. */
export const heroPhotoUrl = (url: string, size: string) => url.replace('/image/upload/', `/image/upload/${size}/`);

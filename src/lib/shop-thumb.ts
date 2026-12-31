/**
 * Small copies of the shop's original product pictures (`public/wp-content/uploads/…`, 1000px
 * squares) for the product cards, made by /api/media/thumb. Pictures uploaded from the admin live
 * in /products/ and already have a `-thumb` file. Anything else is returned unchanged.
 */
export const SHOP_PICTURE = /^\/wp-content\/uploads\/\d{4}\/\d{2}\/[\w-][\w.-]*\.(?:webp|jpe?g|png)$/i;

export const shopThumbUrl = (url: string) =>
  SHOP_PICTURE.test(url) ? `/api/media/thumb?w=640&u=${encodeURIComponent(url)}` : url;

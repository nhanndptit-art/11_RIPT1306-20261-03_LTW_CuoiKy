import { API_BASE_URL } from './apiClient.js';
import { getCardImageUrl } from './cardImage.js';

export const getBannerImageUrl = (imageUrl) => {
  if (!imageUrl) return '';
  if (/^https?:\/\//i.test(imageUrl)) return imageUrl;
  if (imageUrl.startsWith('/uploads/banners/')) {
    const apiOrigin = new URL(API_BASE_URL, window.location.href).origin;
    return new URL(imageUrl, apiOrigin).toString();
  }
  return getCardImageUrl(imageUrl);
};

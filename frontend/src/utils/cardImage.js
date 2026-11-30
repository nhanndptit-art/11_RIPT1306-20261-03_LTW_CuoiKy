import { API_BASE_URL } from './apiClient.js';

const cardAssetUrls = import.meta.glob('../assets/cards/*', {
  eager: true,
  import: 'default',
  query: '?url',
});

export const getCardImageUrl = (imageUrl) => {
  if (!imageUrl) return '';

  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
    return imageUrl;
  }

  if (imageUrl.startsWith('/uploads/cards/')) {
    const apiOrigin = new URL(API_BASE_URL, window.location.href).origin;
    return new URL(imageUrl, apiOrigin).toString();
  }

  const fileName = imageUrl.split('/').pop();
  const assetPath = `../assets/cards/${fileName}`;
  return cardAssetUrls[assetPath] || imageUrl;
};

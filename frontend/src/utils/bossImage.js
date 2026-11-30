// File: frontend/src/utils/bossImage.js
const bossAssetUrls = import.meta.glob('../assets/bosses/*', {
  eager: true,
  import: 'default',
  query: '?url',
});

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
const SUPPORTED_EXTS = ['webp', 'png', 'jpg', 'jpeg', 'gif'];

export const getBossImageUrl = (boss) => {
  if (!boss) return '';

  const rawUrl = typeof boss === 'string' ? boss : boss.image_url;
  const floorNumber = typeof boss === 'object' ? Number(boss.floor_number) : null;

  // 1. Ưu tiên ảnh từ Database Aiven (nếu cột image_url đã có giá trị)
  if (rawUrl) {
    if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
      return rawUrl;
    }

    if (rawUrl.startsWith('/uploads/')) {
      const apiOrigin = new URL(API_BASE_URL, window.location.href).origin;
      return new URL(rawUrl, apiOrigin).toString();
    }

    const fileName = rawUrl.split('/').pop();
    const matchedLocal = bossAssetUrls[`../assets/bosses/${fileName}`];
    if (matchedLocal) return matchedLocal;
  }

  // 2. Tự động dò ảnh cục bộ theo số tầng (VD: boss_1.webp, boss_01.png)
  if (floorNumber) {
    const padded = String(floorNumber).padStart(2, '0');
    const prefixes = [`boss_${floorNumber}`, `boss_${padded}`];

    for (const prefix of prefixes) {
      for (const ext of SUPPORTED_EXTS) {
        const candidate = bossAssetUrls[`../assets/bosses/${prefix}.${ext}`];
        if (candidate) return candidate;
      }
    }
  }

  // 3. Trả về rỗng để UI tự bật khung đồ họa dự phòng (Fallback)
  return '';
};
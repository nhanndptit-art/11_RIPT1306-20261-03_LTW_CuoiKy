import pool from '../config/db.js';
import { removeBannerImage, storeBannerImage } from '../middleware/cardUpload.js';

const bannerTypes = new Set(['BEGINNER', 'LIMITED', 'STANDARD', 'ELEMENTAL']);
const bannerStatuses = new Set(['DRAFT', 'ACTIVE', 'ARCHIVED']);
const bannerFields = `id, code, name, subtitle, description, banner_type, pity_group,
  featured_card_id, image_url, cost_per_roll, discount_percent, soft_pity_start,
  hard_pity_limit, epic_pity_limit, rate_up_chance, rate_legendary, rate_epic,
  rate_rare, rate_common, max_rolls_per_user, status, is_active, sort_order,
  start_at, end_at, created_at, updated_at`;

const parseInteger = (value, { optional = false, min = 0, max = 2147483647 } = {}) => {
  if (optional && (value === '' || value === null || value === undefined)) return null;
  if (typeof value !== 'string' && typeof value !== 'number') return Number.NaN;
  const normalized = String(value).trim();
  if (!/^\d+$/.test(normalized)) return Number.NaN;
  const parsed = Number(normalized);
  return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max ? parsed : Number.NaN;
};

const parseRate = (value) => {
  if (value === '' || value === null || value === undefined) return Number.NaN;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) return Number.NaN;
  const decimalPlaces = String(value).split('.')[1]?.length || 0;
  return decimalPlaces <= 4 ? parsed : Number.NaN;
};

const parseDate = (value) => {
  if (value === '' || value === null || value === undefined) return null;
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) return undefined;
  return value.replace('T', ' ').slice(0, 19);
};

const parseBannerInput = (body) => {
  const source = body || {};
  const code = typeof source.code === 'string' ? source.code.trim() : '';
  const name = typeof source.name === 'string' ? source.name.trim() : '';
  const subtitle = typeof source.subtitle === 'string' ? source.subtitle.trim() : '';
  const description = typeof source.description === 'string' ? source.description.trim() : '';
  const bannerType = typeof source.banner_type === 'string' ? source.banner_type : '';
  const pityGroup = typeof source.pity_group === 'string' ? source.pity_group.trim() : '';
  const status = typeof source.status === 'string' ? source.status : '';
  const imageUrl = typeof source.image_url === 'string' ? source.image_url.trim() : '';
  const isActive = source.is_active === true || source.is_active === 'true' || source.is_active === '1';

  if (!/^[A-Za-z0-9_-]{1,64}$/.test(code)) {
    return { error: 'Mã banner chỉ được gồm chữ, số, gạch ngang hoặc gạch dưới (tối đa 64 ký tự).' };
  }
  if (!name || name.length > 120) return { error: 'Tên banner là bắt buộc và tối đa 120 ký tự.' };
  if (subtitle.length > 180) return { error: 'Phụ đề không được vượt quá 180 ký tự.' };
  if (!bannerTypes.has(bannerType)) return { error: 'Loại banner không hợp lệ.' };
  if (!pityGroup || pityGroup.length > 50) return { error: 'Nhóm pity là bắt buộc và tối đa 50 ký tự.' };
  if (!bannerStatuses.has(status)) return { error: 'Trạng thái banner không hợp lệ.' };
  if (imageUrl && (imageUrl.length > 255 || !/^https?:\/\//i.test(imageUrl))) {
    return { error: 'URL ảnh phải bắt đầu bằng http:// hoặc https:// và tối đa 255 ký tự.' };
  }

  const costPerRoll = parseInteger(source.cost_per_roll, { min: 1 });
  const discountPercent = parseInteger(source.discount_percent, { max: 100 });
  const softPityStart = parseInteger(source.soft_pity_start);
  const hardPityLimit = parseInteger(source.hard_pity_limit, { min: 1 });
  const epicPityLimit = parseInteger(source.epic_pity_limit);
  const maxRolls = parseInteger(source.max_rolls_per_user, { optional: true, min: 1 });
  const sortOrder = parseInteger(source.sort_order);
  const featuredCardId = parseInteger(source.featured_card_id, { optional: true, min: 1 });
  const rateUpChance = parseRate(source.rate_up_chance);
  const rates = ['rate_legendary', 'rate_epic', 'rate_rare', 'rate_common']
    .map((field) => parseRate(source[field]));
  const startAt = parseDate(source.start_at);
  const endAt = parseDate(source.end_at);
  if ([costPerRoll, discountPercent, softPityStart, hardPityLimit, epicPityLimit, sortOrder]
    .some(Number.isNaN) || Number.isNaN(maxRolls) || Number.isNaN(featuredCardId)
    || Number.isNaN(rateUpChance) || rates.some(Number.isNaN)) {
    return { error: 'Một hoặc nhiều giá trị số không hợp lệ.' };
  }
  if (startAt === undefined || endAt === undefined) return { error: 'Thời gian bắt đầu/kết thúc không hợp lệ.' };
  if (softPityStart > 0 && softPityStart > hardPityLimit) {
    return { error: 'Mốc soft pity phải nhỏ hơn hoặc bằng hard pity.' };
  }
  if (startAt && endAt && new Date(startAt) > new Date(endAt)) {
    return { error: 'Thời gian kết thúc phải sau thời gian bắt đầu.' };
  }

  return {
    value: {
      code, name, subtitle: subtitle || null, description: description || null,
      banner_type: bannerType, pity_group, status,
      is_active: status === 'ARCHIVED' ? 0 : (isActive ? 1 : 0),
      image_url: imageUrl || null,
      cost_per_roll: costPerRoll,
      discount_percent: discountPercent,
      soft_pity_start: softPityStart,
      hard_pity_limit: hardPityLimit,
      epic_pity_limit: epicPityLimit,
      rate_up_chance: rateUpChance,
      rate_legendary: rates[0],
      rate_epic: rates[1],
      rate_rare: rates[2],
      rate_common: rates[3],
      max_rolls_per_user: maxRolls,
      sort_order: sortOrder,
      featured_card_id: featuredCardId,
      start_at: startAt,
      end_at: endAt,
    },
  };
};

const parsePool = (rawPool) => {
  let poolCards = rawPool;
  if (typeof poolCards === 'string') {
    try {
      poolCards = JSON.parse(poolCards);
    } catch {
      return { error: 'Danh sách thẻ trong pool không hợp lệ.' };
    }
  }
  if (!Array.isArray(poolCards)) return { error: 'Danh sách thẻ trong pool không hợp lệ.' };

  const parsedCards = [];
  const cardIds = new Set();
  for (const item of poolCards) {
    const cardId = parseInteger(item?.card_id, { min: 1 });
    const weightOverride = parseInteger(item?.weight_override, { optional: true, min: 1 });
    if (!Number.isSafeInteger(cardId) || Number.isNaN(weightOverride)) {
      return { error: 'Mã thẻ hoặc trọng số tùy chỉnh trong pool không hợp lệ.' };
    }
    if (cardIds.has(cardId)) return { error: 'Pool không được chứa thẻ trùng lặp.' };
    if (typeof item.is_rate_up !== 'boolean') return { error: 'Trạng thái rate-up không hợp lệ.' };
    cardIds.add(cardId);
    parsedCards.push({ card_id: cardId, weight_override: weightOverride, is_rate_up: item.is_rate_up });
  }
  return { value: parsedCards };
};

const validateReferences = async (executor, banner, poolCards) => {
  const ids = [...new Set([
    ...poolCards.map((item) => item.card_id),
    ...(banner.featured_card_id ? [banner.featured_card_id] : []),
  ])];
  let cards = [];
  if (ids.length > 0) {
    [cards] = await executor.execute(
      `SELECT id, rarity, is_active FROM cards WHERE id IN (${ids.map(() => '?').join(', ')})`,
      ids
    );
  }
  const cardsById = new Map(cards.map((card) => [Number(card.id), card]));
  if (ids.some((id) => !cardsById.has(id))) return 'Không tìm thấy một hoặc nhiều thẻ đã chọn.';
  if (poolCards.some((item) => item.is_rate_up && cardsById.get(item.card_id).rarity !== 'Legendary')) {
    return 'Chỉ thẻ Legendary mới có thể được đánh dấu rate-up.';
  }
  if (banner.status === 'ACTIVE' && banner.is_active) {
    const hasPlayableCard = poolCards.some((item) => {
      const card = cardsById.get(item.card_id);
      return card && Number(card.is_active) === 1
        && ['Legendary', 'Epic', 'Rare', 'Common'].includes(card.rarity);
    });
    if (!hasPlayableCard) return 'Banner đang hoạt động cần có ít nhất một thẻ hợp lệ trong pool.';
  }
  return null;
};

export const getAdminBanners = async (_req, res) => {
  try {
    const [banners] = await pool.execute(
      `SELECT b.*, c.name AS featured_card_name,
         (SELECT COUNT(*) FROM gacha_banner_pool bp WHERE bp.banner_id = b.id) AS pool_size
       FROM gacha_banners b
       LEFT JOIN cards c ON c.id = b.featured_card_id
       ORDER BY b.sort_order ASC, b.id ASC`
    );
    return res.status(200).json({ banners });
  } catch (error) {
    console.error('Get Admin Banners Error:', error);
    return res.status(500).json({ message: 'Không thể tải danh sách banner.' });
  }
};

export const getAdminBannerOptions = async (_req, res) => {
  try {
    const [cards] = await pool.execute(
      `SELECT id, name, title, rarity, image_url, is_active, weight
       FROM cards
       ORDER BY FIELD(rarity, 'Legendary', 'Epic', 'Rare', 'Common', 'Secret'), name`
    );
    return res.status(200).json({ cards });
  } catch (error) {
    console.error('Get Admin Banner Options Error:', error);
    return res.status(500).json({ message: 'Không thể tải danh sách thẻ cho banner.' });
  }
};

export const getAdminBanner = async (req, res) => {
  const bannerId = parseInteger(req.params.bannerId, { min: 1 });
  if (!Number.isSafeInteger(bannerId)) {
    return res.status(400).json({ message: 'Mã banner không hợp lệ.' });
  }
  try {
    const [banners] = await pool.execute(
      `SELECT ${bannerFields} FROM gacha_banners WHERE id = ?`,
      [bannerId]
    );
    if (banners.length === 0) return res.status(404).json({ message: 'Không tìm thấy banner.' });
    const [poolCards] = await pool.execute(
      `SELECT card_id, is_rate_up, weight_override
       FROM gacha_banner_pool WHERE banner_id = ? ORDER BY id ASC`,
      [bannerId]
    );
    return res.status(200).json({ banner: banners[0], pool: poolCards });
  } catch (error) {
    console.error('Get Admin Banner Error:', error);
    return res.status(500).json({ message: 'Không thể tải thông tin banner.' });
  }
};

const saveBanner = async (req, res, isUpdate) => {
  const bannerId = isUpdate ? parseInteger(req.params.bannerId, { min: 1 }) : null;
  if (isUpdate && !Number.isSafeInteger(bannerId)) {
    return res.status(400).json({ message: 'Mã banner không hợp lệ.' });
  }

  const parsed = parseBannerInput(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const parsedPool = parsePool(req.body.pool);
  if (parsedPool.error) return res.status(400).json({ message: parsedPool.error });
  if (!isUpdate && !req.file && !parsed.value.image_url) {
    return res.status(400).json({ message: 'Vui lòng tải ảnh banner lên hoặc nhập URL ảnh.' });
  }
  if (req.file && !isValidImage(req.file)) {
    return res.status(400).json({ message: 'Nội dung tệp không khớp định dạng ảnh đã chọn.' });
  }

  let savedUpload = false;
  let uploadedImageUrl = null;
  let replacedImageUrl = null;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    let current = null;
    if (isUpdate) {
      const [rows] = await connection.execute(
        `SELECT id, image_url FROM gacha_banners WHERE id = ? FOR UPDATE`,
        [bannerId]
      );
      if (rows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ message: 'Không tìm thấy banner.' });
      }
      [current] = rows;
    }

    const duplicateSql = isUpdate
      ? 'SELECT id FROM gacha_banners WHERE code = ? AND id <> ? LIMIT 1'
      : 'SELECT id FROM gacha_banners WHERE code = ? LIMIT 1';
    const duplicateValues = isUpdate ? [parsed.value.code, bannerId] : [parsed.value.code];
    const [duplicateRows] = await connection.execute(duplicateSql, duplicateValues);
    if (duplicateRows.length > 0) {
      await connection.rollback();
      return res.status(409).json({ message: 'Mã banner đã tồn tại.' });
    }

    const referenceError = await validateReferences(connection, parsed.value, parsedPool.value);
    if (referenceError) {
      await connection.rollback();
      return res.status(400).json({ message: referenceError });
    }

    const imageUrl = req.file ? await storeBannerImage(req.file) : (parsed.value.image_url || current?.image_url || null);
    uploadedImageUrl = req.file ? imageUrl : null;
    const values = [
      parsed.value.code, parsed.value.name, parsed.value.subtitle, parsed.value.description,
      parsed.value.banner_type, parsed.value.pity_group, parsed.value.featured_card_id, imageUrl,
      parsed.value.cost_per_roll, parsed.value.discount_percent, parsed.value.soft_pity_start,
      parsed.value.hard_pity_limit, parsed.value.epic_pity_limit, parsed.value.rate_up_chance,
      parsed.value.rate_legendary, parsed.value.rate_epic, parsed.value.rate_rare,
      parsed.value.rate_common, parsed.value.max_rolls_per_user, parsed.value.status,
      parsed.value.is_active, parsed.value.sort_order, parsed.value.start_at, parsed.value.end_at,
    ];

    let savedBannerId = bannerId;
    if (isUpdate) {
      await connection.execute(
        `UPDATE gacha_banners SET
           code = ?, name = ?, subtitle = ?, description = ?, banner_type = ?, pity_group = ?,
           featured_card_id = ?, image_url = ?, cost_per_roll = ?, discount_percent = ?,
           soft_pity_start = ?, hard_pity_limit = ?, epic_pity_limit = ?, rate_up_chance = ?,
           rate_legendary = ?, rate_epic = ?, rate_rare = ?, rate_common = ?,
           max_rolls_per_user = ?, status = ?, is_active = ?, sort_order = ?, start_at = ?, end_at = ?
         WHERE id = ?`,
        [...values, bannerId]
      );
      if (req.file) replacedImageUrl = current.image_url;
    } else {
      const [result] = await connection.execute(
        `INSERT INTO gacha_banners (
           code, name, subtitle, description, banner_type, pity_group, featured_card_id, image_url,
           cost_per_roll, discount_percent, soft_pity_start, hard_pity_limit, epic_pity_limit,
           rate_up_chance, rate_legendary, rate_epic, rate_rare, rate_common, max_rolls_per_user,
           status, is_active, sort_order, start_at, end_at
         ) VALUES (${values.map(() => '?').join(', ')})`,
        values
      );
      savedBannerId = result.insertId;
    }

    await connection.execute('DELETE FROM gacha_banner_pool WHERE banner_id = ?', [savedBannerId]);
    for (const item of parsedPool.value) {
      await connection.execute(
        `INSERT INTO gacha_banner_pool (banner_id, card_id, is_rate_up, weight_override)
         VALUES (?, ?, ?, ?)`,
        [savedBannerId, item.card_id, item.is_rate_up ? 1 : 0, item.weight_override]
      );
    }

    const [rows] = await connection.execute(
      `SELECT ${bannerFields} FROM gacha_banners WHERE id = ?`,
      [savedBannerId]
    );
    await connection.commit();
    savedUpload = Boolean(req.file);
    await removeBannerImage(replacedImageUrl);
    return res.status(isUpdate ? 200 : 201).json({
      message: isUpdate ? 'Đã cập nhật banner.' : 'Đã tạo banner.',
      banner: rows[0],
    });
  } catch (error) {
    await connection.rollback();
    if (error.code === 'BANNER_IMAGE_STORAGE_NOT_CONFIGURED') {
      return res.status(503).json({ message: error.message });
    }
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Mã banner đã tồn tại.' });
    }
    console.error(`${isUpdate ? 'Update' : 'Create'} Admin Banner Error:`, error);
    return res.status(500).json({ message: 'Không thể lưu banner.' });
  } finally {
    connection.release();
    if (!savedUpload) await removeBannerImage(uploadedImageUrl);
  }
};

const isValidImage = (file) => {
  const contents = file.buffer;
  const isPng = contents.length >= 8
    && contents.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isJpeg = contents.length >= 3 && contents[0] === 0xff && contents[1] === 0xd8 && contents[2] === 0xff;
  const isWebp = contents.length >= 12
    && contents.toString('ascii', 0, 4) === 'RIFF'
    && contents.toString('ascii', 8, 12) === 'WEBP';
  return (isPng && file.mimetype === 'image/png')
    || (isJpeg && file.mimetype === 'image/jpeg')
    || (isWebp && file.mimetype === 'image/webp');
};

export const createAdminBanner = (req, res) => saveBanner(req, res, false);
export const updateAdminBanner = (req, res) => saveBanner(req, res, true);

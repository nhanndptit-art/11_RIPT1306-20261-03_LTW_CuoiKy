import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { authFetch } from '../utils/apiClient.js';
import { getBannerImageUrl } from '../utils/bannerImage.js';
import useDialogFocus from '../hooks/useDialogFocus.js';
import './AdminBannersPage.css';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const INITIAL_DRAFT = {
  code: '',
  name: '',
  subtitle: '',
  description: '',
  banner_type: 'LIMITED',
  pity_group: 'LIMITED',
  featured_card_id: '',
  cost_per_roll: '160',
  discount_percent: '0',
  soft_pity_start: '60',
  hard_pity_limit: '90',
  epic_pity_limit: '10',
  rate_up_chance: '50',
  rate_legendary: '1.5',
  rate_epic: '8.5',
  rate_rare: '30',
  rate_common: '60',
  max_rolls_per_user: '',
  status: 'DRAFT',
  is_active: false,
  sort_order: '0',
  start_at: '',
  end_at: '',
};

const toDateInput = (value) => (value ? String(value).replace(' ', 'T').slice(0, 16) : '');
const createDraft = (banner) => (banner ? {
  code: banner.code,
  name: banner.name,
  subtitle: banner.subtitle || '',
  description: banner.description || '',
  banner_type: banner.banner_type,
  pity_group: banner.pity_group,
  featured_card_id: banner.featured_card_id || '',
  cost_per_roll: String(banner.cost_per_roll),
  discount_percent: String(banner.discount_percent),
  soft_pity_start: String(banner.soft_pity_start),
  hard_pity_limit: String(banner.hard_pity_limit),
  epic_pity_limit: String(banner.epic_pity_limit),
  rate_up_chance: String(Number(banner.rate_up_chance) * 100),
  rate_legendary: String(Number(banner.rate_legendary) * 100),
  rate_epic: String(Number(banner.rate_epic) * 100),
  rate_rare: String(Number(banner.rate_rare) * 100),
  rate_common: String(Number(banner.rate_common) * 100),
  max_rolls_per_user: banner.max_rolls_per_user ?? '',
  status: banner.status,
  is_active: Boolean(Number(banner.is_active)),
  sort_order: String(banner.sort_order),
  start_at: toDateInput(banner.start_at),
  end_at: toDateInput(banner.end_at),
} : { ...INITIAL_DRAFT });

const BannerField = ({ id, label, wide = false, children }) => (
  <div className={`admin-banner-field${wide ? ' admin-banner-field-wide' : ''}`}>
    <label htmlFor={id}>{label}</label>
    {children}
  </div>
);

const AdminBannersPage = () => {
  const [banners, setBanners] = useState([]);
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [pageError, setPageError] = useState('');
  const [notice, setNotice] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState(null);
  const [draft, setDraft] = useState(INITIAL_DRAFT);
  const [pool, setPool] = useState([]);
  const [imageFile, setImageFile] = useState(null);
  const [dialogError, setDialogError] = useState('');
  const [saving, setSaving] = useState(false);
  const [loadingEditor, setLoadingEditor] = useState(false);
  const [imagePreview, setImagePreview] = useState('');
  const dialogRef = useRef(null);
  const dialogTriggerRef = useRef(null);

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      setLoading(true);
      setPageError('');
      try {
        const [bannerData, cardData] = await Promise.all([
          authFetch('/admin/banners'),
          authFetch('/admin/banners/options'),
        ]);
        if (active) {
          setBanners(bannerData.banners);
          setCards(cardData.cards);
        }
      } catch (error) {
        if (active) setPageError(error.message || 'Không thể tải dữ liệu banner.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadData();
    return () => { active = false; };
  }, [refreshKey]);

  useEffect(() => {
    if (imageFile) {
      const objectUrl = URL.createObjectURL(imageFile);
      setImagePreview(objectUrl);
      return () => URL.revokeObjectURL(objectUrl);
    }
    setImagePreview(getBannerImageUrl(editingBanner?.image_url));
    return undefined;
  }, [editingBanner, imageFile]);

  const closeDialog = useCallback(() => {
    if (saving || loadingEditor) return;
    setIsDialogOpen(false);
    setEditingBanner(null);
    setDraft(INITIAL_DRAFT);
    setPool([]);
    setImageFile(null);
    setDialogError('');
  }, [loadingEditor, saving]);

  useDialogFocus(isDialogOpen, dialogRef, dialogTriggerRef, closeDialog);

  const filteredBanners = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return banners.filter((banner) => {
      const matchesSearch = !query
        || [banner.code, banner.name, banner.subtitle || '']
          .some((value) => value.toLocaleLowerCase().includes(query));
      return matchesSearch
        && (typeFilter === 'all' || banner.banner_type === typeFilter)
        && (statusFilter === 'all' || banner.status === statusFilter);
    });
  }, [banners, search, statusFilter, typeFilter]);

  const openEditor = async (banner, event) => {
    dialogTriggerRef.current = event.currentTarget;
    setPageError('');
    setNotice('');
    setDialogError('');
    setEditingBanner(banner);
    setDraft(createDraft(banner));
    setPool([]);
    setImageFile(null);
    setLoadingEditor(Boolean(banner));
    setIsDialogOpen(true);
    if (!banner) return;

    try {
      const data = await authFetch(`/admin/banners/${banner.id}`);
      setEditingBanner(data.banner);
      setDraft(createDraft(data.banner));
      setPool(data.pool.map((item) => ({
        card_id: Number(item.card_id),
        is_rate_up: Boolean(Number(item.is_rate_up)),
        weight_override: item.weight_override ?? '',
      })));
    } catch (error) {
      setDialogError(error.message || 'Không thể tải thông tin banner.');
    } finally {
      setLoadingEditor(false);
    }
  };

  const handleDraftChange = (event) => {
    const { name, value, type, checked } = event.target;
    setDraft((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
    setDialogError('');
  };

  const handleImageChange = (event) => {
    const file = event.target.files?.[0] || null;
    if (!file) {
      setImageFile(null);
      return;
    }
    if (!IMAGE_TYPES.includes(file.type)) {
      setDialogError('Ảnh phải có định dạng JPEG, PNG hoặc WebP.');
      event.target.value = '';
      setImageFile(null);
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setDialogError('Ảnh tải lên không được vượt quá 5 MB.');
      event.target.value = '';
      setImageFile(null);
      return;
    }
    setDialogError('');
    setImageFile(file);
  };

  const togglePoolCard = (card, checked) => {
    setPool((current) => {
      if (!checked) return current.filter((item) => item.card_id !== Number(card.id));
      return [...current, { card_id: Number(card.id), is_rate_up: false, weight_override: '' }];
    });
    setDialogError('');
  };

  const updatePoolCard = (cardId, key, value) => {
    setPool((current) => current.map((item) => (
      item.card_id === cardId
        ? { ...item, [key]: value }
        : item
    )));
    setDialogError('');
  };

  const saveBanner = async (event) => {
    event.preventDefault();
    if (!editingBanner && !imageFile) {
      setDialogError('Vui lòng chọn ảnh banner.');
      return;
    }
    if (!pool.length && draft.status === 'ACTIVE' && draft.is_active) {
      setDialogError('Banner đang hoạt động cần có ít nhất một thẻ trong pool.');
      return;
    }
    setSaving(true);
    setDialogError('');
    const formData = new FormData();
    Object.entries(draft).forEach(([key, value]) => {
      if (key === 'rate_up_chance' || key.startsWith('rate_')) {
        formData.append(key, String(Number(value) / 100));
      } else {
        formData.append(key, String(value));
      }
    });
    formData.append('pool', JSON.stringify(pool.map((item) => ({
      ...item,
      weight_override: item.weight_override === '' ? null : Number(item.weight_override),
    }))));
    if (imageFile) formData.append('image', imageFile);
    try {
      const endpoint = editingBanner ? `/admin/banners/${editingBanner.id}` : '/admin/banners';
      const data = await authFetch(endpoint, {
        method: editingBanner ? 'PATCH' : 'POST',
        body: formData,
      });
      setNotice(data.message);
      setIsDialogOpen(false);
      setEditingBanner(null);
      setDraft(INITIAL_DRAFT);
      setPool([]);
      setImageFile(null);
      setRefreshKey((key) => key + 1);
    } catch (error) {
      setDialogError(error.message || 'Không thể lưu banner.');
    } finally {
      setSaving(false);
    }
  };

  const activeCount = banners.filter((banner) => banner.status === 'ACTIVE' && Number(banner.is_active)).length;
  const archivedCount = banners.filter((banner) => banner.status === 'ARCHIVED').length;
  const selectableCards = cards.filter((card) => card.rarity !== 'Secret');

  return (
    <section className="admin-banners">
      <header className="admin-banners-header">
        <div>
          <p className="admin-banners-eyebrow">ADMIN // GACHA BANNERS</p>
          <h1>QUẢN LÝ BANNER</h1>
          <p className="admin-banners-description">
            Quản lí banner triệu hồi, lịch phát hành, cấu hình pity và pool thẻ.
          </p>
        </div>
        <button type="button" className="admin-banner-primary-btn" onClick={(event) => openEditor(null, event)}>
          + THÊM BANNER
        </button>
      </header>

      <div className="admin-banners-summary" aria-live="polite">
        <div><span>TỔNG BANNER</span><strong>{loading ? '...' : banners.length}</strong></div>
        <div><span>ĐANG PHÁT HÀNH</span><strong>{loading ? '...' : activeCount}</strong></div>
        <div><span>ĐÃ LƯU TRỮ</span><strong>{loading ? '...' : archivedCount}</strong></div>
      </div>

      {notice && <p className="admin-banners-notice" role="status">{notice}</p>}
      {pageError && <p className="admin-banners-error" role="alert">{pageError}</p>}

      <form className="admin-banner-filters" onSubmit={(event) => event.preventDefault()}>
        <label className="admin-banner-search">
          <span>Tìm banner</span>
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Mã, tên hoặc phụ đề" />
        </label>
        <label>
          <span>Loại banner</span>
          <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
            <option value="all">Tất cả</option>
            {['BEGINNER', 'LIMITED', 'STANDARD', 'ELEMENTAL'].map((type) => <option key={type}>{type}</option>)}
          </select>
        </label>
        <label>
          <span>Trạng thái</span>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="all">Tất cả</option>
            {['DRAFT', 'ACTIVE', 'ARCHIVED'].map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>
      </form>

      <div className="admin-banner-table-wrap">
        <table className="admin-banner-table">
          <thead><tr><th>BANNER</th><th>LOẠI / POOL</th><th>THỜI GIAN</th><th>TRẠNG THÁI</th><th>THAO TÁC</th></tr></thead>
          <tbody>
            {loading && <tr><td colSpan="5" className="admin-banner-empty">ĐANG TẢI DANH SÁCH BANNER...</td></tr>}
            {!loading && !pageError && filteredBanners.length === 0 && (
              <tr><td colSpan="5" className="admin-banner-empty">KHÔNG TÌM THẤY BANNER PHÙ HỢP.</td></tr>
            )}
            {!loading && filteredBanners.map((banner) => (
              <tr key={banner.id} className={banner.status === 'ARCHIVED' ? 'is-archived' : ''}>
                <td data-label="BANNER">
                  <div className="admin-banner-identity">
                    {banner.image_url && <img src={getBannerImageUrl(banner.image_url)} alt="" loading="lazy" />}
                    <div><strong>{banner.name}</strong><span>{banner.subtitle || banner.code}</span><small>{banner.code}</small></div>
                  </div>
                </td>
                <td data-label="LOẠI / POOL"><strong>{banner.banner_type}</strong><span className="admin-banner-meta">{banner.pool_size} thẻ · Ưu tiên {banner.sort_order}</span></td>
                <td data-label="THỜI GIAN">
                  <span>{banner.start_at ? new Date(banner.start_at).toLocaleString() : 'Không giới hạn bắt đầu'}</span>
                  <span className="admin-banner-meta">{banner.end_at ? new Date(banner.end_at).toLocaleString() : 'Không giới hạn kết thúc'}</span>
                </td>
                <td data-label="TRẠNG THÁI">
                  <span className={`admin-banner-status ${banner.status.toLowerCase()}`}>{banner.status}</span>
                  <span className="admin-banner-meta">{Number(banner.is_active) ? 'Đang bật' : 'Đang tắt'}</span>
                </td>
                <td data-label="THAO TÁC">
                  <button type="button" className="admin-banner-secondary-btn" onClick={(event) => openEditor(banner, event)}>
                    CHỈNH SỬA
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isDialogOpen && (
        <div className="admin-banner-dialog-overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeDialog();
        }}>
          <section ref={dialogRef} className="admin-banner-dialog" tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="admin-banner-dialog-title">
            <header className="admin-banner-dialog-header">
              <div><p className="admin-banners-eyebrow">GACHA BANNER // EDITOR</p><h2 id="admin-banner-dialog-title">{editingBanner ? 'CHỈNH SỬA BANNER' : 'TẠO BANNER'}</h2></div>
              <button type="button" className="admin-banner-secondary-btn" onClick={closeDialog} disabled={saving || loadingEditor}>ĐÓNG</button>
            </header>
            {loadingEditor && <p className="admin-banner-loading">ĐANG TẢI THÔNG TIN BANNER...</p>}
            {dialogError && <p className="admin-banners-error" role="alert">{dialogError}</p>}
            {!loadingEditor && (
              <form className="admin-banner-form" onSubmit={saveBanner}>
                <div className="admin-banner-form-grid">
                  <BannerField id="banner-code" label="Mã banner"><input id="banner-code" name="code" value={draft.code} onChange={handleDraftChange} maxLength="64" required /></BannerField>
                  <BannerField id="banner-name" label="Tên banner"><input id="banner-name" name="name" value={draft.name} onChange={handleDraftChange} maxLength="120" required /></BannerField>
                  <BannerField id="banner-subtitle" label="Phụ đề"><input id="banner-subtitle" name="subtitle" value={draft.subtitle} onChange={handleDraftChange} maxLength="180" /></BannerField>
                  <BannerField id="banner-type" label="Loại banner">
                    <select id="banner-type" name="banner_type" value={draft.banner_type} onChange={handleDraftChange}>
                      {['BEGINNER', 'LIMITED', 'STANDARD', 'ELEMENTAL'].map((type) => <option key={type}>{type}</option>)}
                    </select>
                  </BannerField>
                  <BannerField id="banner-pity-group" label="Nhóm pity"><input id="banner-pity-group" name="pity_group" value={draft.pity_group} onChange={handleDraftChange} maxLength="50" required /></BannerField>
                  <BannerField id="banner-featured-card" label="Thẻ nổi bật">
                    <select id="banner-featured-card" name="featured_card_id" value={draft.featured_card_id} onChange={handleDraftChange}>
                      <option value="">Không chọn</option>
                      {selectableCards.map((card) => <option key={card.id} value={card.id}>{card.name} · {card.rarity}</option>)}
                    </select>
                  </BannerField>
                  <BannerField id="banner-description" label="Mô tả" wide><textarea id="banner-description" name="description" rows="3" value={draft.description} onChange={handleDraftChange} /></BannerField>
                  {!editingBanner && (
                    <>
                      <BannerField id="banner-cost" label="Giá mỗi lượt"><input id="banner-cost" name="cost_per_roll" type="number" min="1" step="1" value={draft.cost_per_roll} onChange={handleDraftChange} required /></BannerField>
                      <BannerField id="banner-soft-pity" label="Bắt đầu soft pity"><input id="banner-soft-pity" name="soft_pity_start" type="number" min="0" step="1" value={draft.soft_pity_start} onChange={handleDraftChange} required /></BannerField>
                      <BannerField id="banner-hard-pity" label="Hard pity"><input id="banner-hard-pity" name="hard_pity_limit" type="number" min="1" step="1" value={draft.hard_pity_limit} onChange={handleDraftChange} required /></BannerField>
                      <BannerField id="banner-epic-pity" label="Epic pity"><input id="banner-epic-pity" name="epic_pity_limit" type="number" min="0" step="1" value={draft.epic_pity_limit} onChange={handleDraftChange} required /></BannerField>
                      <BannerField id="banner-max-rolls" label="Giới hạn lượt / người"><input id="banner-max-rolls" name="max_rolls_per_user" type="number" min="1" step="1" value={draft.max_rolls_per_user} onChange={handleDraftChange} placeholder="Không giới hạn" /></BannerField>
                      <BannerField id="banner-rate-up" label="Tỉ lệ rate-up (%)"><input id="banner-rate-up" name="rate_up_chance" type="number" min="0" max="100" step="0.01" value={draft.rate_up_chance} onChange={handleDraftChange} required /></BannerField>
                      {[
                        ['rate_legendary', 'Tỉ lệ Legendary (%)'],
                        ['rate_epic', 'Tỉ lệ Epic (%)'],
                        ['rate_rare', 'Tỉ lệ Rare (%)'],
                        ['rate_common', 'Tỉ lệ Common (%)'],
                      ].map(([name, label]) => (
                        <BannerField key={name} id={`banner-${name}`} label={label}>
                          <input id={`banner-${name}`} name={name} type="number" min="0" max="100" step="0.01" value={draft[name]} onChange={handleDraftChange} required />
                        </BannerField>
                      ))}
                    </>
                  )}
                  <BannerField id="banner-discount" label="Giảm giá (%)"><input id="banner-discount" name="discount_percent" type="number" min="0" max="100" step="1" value={draft.discount_percent} onChange={handleDraftChange} required /></BannerField>
                  <BannerField id="banner-sort" label="Thứ tự hiển thị"><input id="banner-sort" name="sort_order" type="number" min="0" step="1" value={draft.sort_order} onChange={handleDraftChange} required /></BannerField>
                  <BannerField id="banner-status" label="Trạng thái">
                    <select id="banner-status" name="status" value={draft.status} onChange={handleDraftChange}>
                      {['DRAFT', 'ACTIVE', 'ARCHIVED'].map((status) => <option key={status}>{status}</option>)}
                    </select>
                  </BannerField>
                  <BannerField id="banner-start" label="Bắt đầu lúc"><input id="banner-start" name="start_at" type="datetime-local" value={draft.start_at} onChange={handleDraftChange} /></BannerField>
                  <BannerField id="banner-end" label="Kết thúc lúc"><input id="banner-end" name="end_at" type="datetime-local" value={draft.end_at} onChange={handleDraftChange} /></BannerField>
                  <label className="admin-banner-active-toggle"><input name="is_active" type="checkbox" checked={draft.is_active} onChange={handleDraftChange} disabled={draft.status === 'ARCHIVED'} /> Cho phép hiển thị với người chơi</label>
                  <BannerField id="banner-image" label={editingBanner ? 'Thay ảnh banner (không bắt buộc)' : 'Ảnh banner'} wide>
                    <input id="banner-image" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={handleImageChange} required={!editingBanner} />
                    <small>JPEG, PNG hoặc WebP · tối đa 5 MB. Banner đã lưu trữ không bị xóa cứng.</small>
                  </BannerField>
                </div>
                {imagePreview && <div className="admin-banner-image-preview"><img src={imagePreview} alt="Xem trước banner" /><span>XEM TRƯỚC ẢNH</span></div>}

                <fieldset className="admin-banner-pool">
                  <legend>POOL THẺ TRIỆU HỒI</legend>
                  <p>Chọn các thẻ có thể xuất hiện trong banner. RATE-UP đánh dấu Legendary thuộc nhóm thẻ nổi bật; khi ra Legendary, nhóm này được chọn theo tỉ lệ rate-up của banner. Nếu trượt rate-up, lượt Legendary kế tiếp sẽ được bảo đảm rate-up.</p>
                  {selectableCards.length === 0 && <p className="admin-banner-empty-pool">Chưa có thẻ phù hợp để thêm vào pool.</p>}
                  <div className="admin-banner-pool-list">
                    {selectableCards.map((card) => {
                      const selected = pool.find((item) => item.card_id === Number(card.id));
                      return (
                        <div className={`admin-banner-pool-row${selected ? ' selected' : ''}`} key={card.id}>
                          <label>
                            <input type="checkbox" checked={Boolean(selected)} onChange={(event) => togglePoolCard(card, event.target.checked)} />
                            <span>{card.name}<small>{card.rarity}{Number(card.is_active) ? '' : ' · ĐÃ NGỪNG PHÁT HÀNH'}</small></span>
                          </label>
                          {selected && (
                            <div className="admin-banner-pool-options">
                              {card.rarity === 'Legendary' && (
                                <label className="admin-banner-rate-up-control">
                                  <span><input type="checkbox" checked={selected.is_rate_up} onChange={(event) => updatePoolCard(Number(card.id), 'is_rate_up', event.target.checked)} /> RATE-UP</span>
                                  <small>Đánh dấu thẻ thuộc nhóm nổi bật của banner.</small>
                                </label>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </fieldset>
                <div className="admin-banner-form-actions">
                  <button type="button" className="admin-banner-secondary-btn" onClick={closeDialog} disabled={saving}>HỦY</button>
                  <button type="submit" className="admin-banner-primary-btn" disabled={saving}>{saving ? 'ĐANG LƯU...' : 'LƯU BANNER'}</button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </section>
  );
};

export default AdminBannersPage;

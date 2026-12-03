
import React, { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';

import {
  fetchInventoryThunk,
  upgradeCardThunk,
} from '../store/gachaSlice.js';
import { fetchAchievementsThunk } from '../store/achievementSlice.js';

import CardItem from '../components/CardItem.jsx';
import UpgradeModal from '../components/UpgradeModal.jsx';

import './InventoryPage.css';

const RARITY_FILTERS = [
  'ALL',
  'Secret',
  'Legendary',
  'Epic',
  'Rare',
  'Common',
];

const InventoryPage = () => {
  const dispatch = useDispatch();

  const { user } = useSelector((state) => state.auth);

  const {
    inventory: storedInventory,
    inventoryUserId,
    isUpgrading,
  } = useSelector((state) => state.gacha);
  const {
    achievements,
    error: achievementsError,
  } = useSelector((state) => state.achievement);

  const [selectedRarity, setSelectedRarity] = useState('ALL');

  // Mục 9: Nhân vật được chọn để nâng sao
  const [selectedCardId, setSelectedCardId] = useState(null);

  const inventory =
    user?.id && Number(inventoryUserId) === Number(user.id)
      ? storedInventory
      : [];

  // Đóng modal và reset bộ lọc khi đổi tài khoản
  useEffect(() => {
    setSelectedRarity('ALL');
    setSelectedCardId(null);
  }, [user?.id]);

  // Tải kho thẻ
  useEffect(() => {
    if (user?.id) {
      dispatch(fetchInventoryThunk(user.id));
      dispatch(fetchAchievementsThunk());
    }
  }, [dispatch, user?.id]);

  // Lấy dữ liệu mới nhất của nhân vật từ Redux
  const selectedCard = inventory.find(
    (card) => Number(card.id) === Number(selectedCardId)
  );

  // Mở cửa sổ nâng sao
  const handleOpenUpgrade = (card) => {
    if (!isUpgrading) {
      setSelectedCardId(card.id);
    }
  };

  // Đóng cửa sổ nâng sao
  const handleCloseUpgrade = () => {
    if (!isUpgrading) {
      setSelectedCardId(null);
    }
  };

  // Gửi yêu cầu nâng sao đến Backend
  const handleUpgrade = async (cardId) => {
    if (!user?.id) {
      throw new Error('Bạn cần đăng nhập.');
    }

    const result = await dispatch(
      upgradeCardThunk({
        cardId: Number(cardId),
        userId: user.id,
      })
    ).unwrap();
    dispatch(fetchAchievementsThunk());
    return result;
  };

  // Bộ lọc độ hiếm
  const hasSecretCards = inventory.some(
    (item) => item.rarity === 'Secret'
  );

  const activeRarity =
    !hasSecretCards && selectedRarity === 'Secret'
      ? 'ALL'
      : selectedRarity;

  const rarityFilters = hasSecretCards
    ? RARITY_FILTERS
    : RARITY_FILTERS.filter(
        (rarity) => rarity !== 'Secret'
      );

  const filteredCards =
    activeRarity === 'ALL'
      ? inventory
      : inventory.filter(
          (item) => item.rarity === activeRarity
        );

  const totalOwnedCopies = inventory.reduce(
    (sum, item) => sum + Number(item.quantity),
    0
  );
  const claimableAchievements = achievements.filter(
    (item) => item.status === 'available'
  ).length;

  return (
    <section className="inventory-page">
      <div className="inventory-top-bar">
        <div>
          <h1 className="inventory-title">
            KHO LƯU TRỮ THẺ BÀI NHÂN VẬT
          </h1>

          <p className="inventory-subtitle">
            Sở hữu <strong>{inventory.length}</strong> nhân vật
            độc bản // Tổng cộng{' '}
            <strong>{totalOwnedCopies}</strong> thẻ bài đã giải mã
          </p>
        </div>

        <Link
          to="/achievements"
          className="inventory-achievements-link"
          aria-label={`Thành tựu${claimableAchievements > 0 ? `, ${claimableAchievements} thành tựu có thể nhận` : ''}`}
        >
          <span>THÀNH TỰU</span>
          {claimableAchievements > 0 && (
            <span className="inventory-achievements-badge" aria-hidden="true">
              {claimableAchievements}
            </span>
          )}
        </Link>

        <div className="rarity-filter-group">
          {rarityFilters.map((rarity) => (
            <button
              key={rarity}
              type="button"
              onClick={() => setSelectedRarity(rarity)}
              className={
                activeRarity === rarity
                  ? 'filter-btn active'
                  : 'filter-btn'
              }
            >
              {rarity.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {achievementsError && (
        <p className="inventory-achievement-error" role="alert">
          Không thể cập nhật thành tựu: {achievementsError}
        </p>
      )}

      {filteredCards.length === 0 ? (
        <div className="inventory-empty-box">
          <p>
            Không tìm thấy thẻ bài nào trong phân vùng bộ nhớ này.
          </p>

          <Link to="/gacha" className="goto-gacha-link">
            DI CHUYỂN TỚI TRẠM TRIỆU HỒI
          </Link>
        </div>
      ) : (
        <div className="inventory-grid">
          {filteredCards.map((card) => (
            <CardItem
              key={card.id}
              card={card}
              showQuantity
              showUpgrade={user?.role === 'user'}
              onUpgrade={handleOpenUpgrade}
              isUpgrading={isUpgrading}
            />
          ))}
        </div>
      )}

      {/* Mục 9: Cửa sổ nâng sao nhân vật */}
      {selectedCard && user?.role === 'user' && (
        <UpgradeModal
          key={`${user.id}-${selectedCard.id}`}
          card={selectedCard}
          onClose={handleCloseUpgrade}
          onUpgrade={handleUpgrade}
          isUpgrading={isUpgrading}
        />
      )}
    </section>
  );
};

export default InventoryPage;

import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchBossFloorsThunk, clearBattleResult } from '../store/bossSlice';
import { authFetch } from '../utils/apiClient.js';
import './BossPage.css';
import BossFloorList from '../components/BossFloorList';
import BossIntelPanel from '../components/BossIntelPanel';
import SquadBuilder from '../components/SquadBuilder';
import BattleLogConsole from '../components/BattleLogConsole';

const BossPage = () => {
  const { floorNumber } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  // Lấy state từ Redux
  const { user } = useSelector((state) => state.auth);
  const { bosses, isLoading, isBattling, error } = useSelector((state) => state.boss);
  const [ownedCards, setOwnedCards] = useState([]);
  const [isLoadingCards, setIsLoadingCards] = useState(true);
  const [inventoryError, setInventoryError] = useState(null);

  // Tải danh sách tầng và kho thẻ song song để tránh chờ tuần tự hai API.
  useEffect(() => {
    if (user?.id) {
      dispatch(fetchBossFloorsThunk(user.id));
    }
  }, [dispatch, user?.id]);

  useEffect(() => {
    if (!user?.id) {
      setOwnedCards([]);
      setInventoryError(null);
      setIsLoadingCards(false);
      return undefined;
    }

    let active = true;
    setIsLoadingCards(true);
    setInventoryError(null);

    authFetch(`/inventory/${user.id}`)
      .then((data) => {
        const inventory = Array.isArray(data)
          ? data
          : Array.isArray(data?.inventory)
          ? data.inventory
          : Array.isArray(data?.data)
          ? data.data
          : null;

        if (!inventory) throw new Error('Dữ liệu kho thẻ không hợp lệ.');
        if (active) setOwnedCards(inventory);
      })
      .catch((fetchError) => {
        if (active) {
          setOwnedCards([]);
          setInventoryError(fetchError.message || 'Không thể tải kho thẻ.');
        }
      })
      .finally(() => {
        if (active) setIsLoadingCards(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    dispatch(clearBattleResult());
  }, [floorNumber, dispatch]);

  // Tìm thông tin của tầng hiện tại đang được chọn trên URL
  const activeBoss = bosses.find((b) => b.floor_number === Number(floorNumber));

  if (isLoading) {
    return <main className="boss-page-container"><h2 style={{textAlign: 'center', color: '#00f0ff'}}>ĐANG TẢI DỮ LIỆU THÁP BOSS...</h2></main>;
  }

  return (
    <main className="boss-page-container">
      <header className="boss-header">
        <h1>THÁP BOSS {activeBoss ? `// TẦNG ${activeBoss.floor_number}` : ''}</h1>
      </header>

      {error && <p role="alert" style={{ color: '#ff003c' }}>LỖI: {error}</p>}

      <div className="boss-layout">
        {/* CỘT TRÁI: Danh sách tầng */}
        <aside className="boss-sidebar">
           <BossFloorList />
        </aside>

        {/* CỘT PHẢI: Thông tin Boss & Xếp đội hình */}
        <section className="boss-main-area">
          {activeBoss ? (
            <>
              <BossIntelPanel boss={activeBoss} />
              
              <SquadBuilder
                activeBoss={activeBoss}
                ownedCards={ownedCards}
                isLoadingCards={isLoadingCards}
                inventoryError={inventoryError}
              />

              <BattleLogConsole />
            </>
          ) : (
            <div className="cyber-panel" style={{ textAlign: 'center', marginTop: '50px' }}>
              <h2 style={{ color: '#aaa' }}>HÃY CHỌN MỘT TẦNG BÊN TRÁI ĐỂ XEM THÔNG TIN</h2>
            </div>
          )}
        </section>
      </div>
    </main>
  );
};

export default BossPage;
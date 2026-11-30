import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { authFetch, SOCKET_BASE_URL } from '../utils/apiClient.js';
import './GachaLiveFeed.css';

const MAX_NOTICES = 10;
const rollTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const isValidNotice = (notice) =>
  notice
  && typeof notice.id === 'string'
  && typeof notice.username === 'string'
  && Array.isArray(notice.legendaryCards)
  && notice.legendaryCards.length > 0
  && notice.legendaryCards.every((card) =>
    typeof card.cardName === 'string'
    && (card.pityAtPull === null
      || (typeof card.pityAtPull === 'number' && Number.isFinite(card.pityAtPull))))
  && typeof notice.rolledAt === 'string'
  && Number.isFinite(Date.parse(notice.rolledAt));

const mergeNotices = (current, incoming) => {
  const noticesById = new Map();
  [...current, ...incoming].forEach((notice) => {
    if (isValidNotice(notice) && !noticesById.has(notice.id)) {
      noticesById.set(notice.id, notice);
    }
  });

  return [...noticesById.values()]
    .sort((first, second) => {
      const timeDifference = Date.parse(first.rolledAt) - Date.parse(second.rolledAt);
      if (timeDifference !== 0) return timeDifference;
      return first.id.localeCompare(second.id, undefined, { numeric: true });
    })
    .slice(-MAX_NOTICES);
};

const formatRollTime = (rolledAt) => rollTimeFormatter.format(new Date(rolledAt));
const formatPity = (pityAtPull) => Number.isFinite(pityAtPull) ? pityAtPull : '—';

const formatNotice = ({ username, legendaryCards, rolledAt }) => {
  const cards = legendaryCards
    .map(({ cardName, pityAtPull }) => `${cardName} (pity ${formatPity(pityAtPull)})`)
    .join(', ');
  return `${username}: đã roll ra thẻ legend: ${cards} • ${formatRollTime(rolledAt)}`;
};

const getConnectionLabel = (connectionState) => {
  if (connectionState === 'connected') return 'LIVE LEGENDARY';
  if (connectionState === 'error') return 'OFFLINE';
  return 'ĐANG KẾT NỐI';
};

const GachaLiveFeed = () => {
  const [notices, setNotices] = useState([]);
  const [connectionState, setConnectionState] = useState('connecting');
  const [loadError, setLoadError] = useState('');
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const token = localStorage.getItem('cyber_token');
    setConnectionState('connecting');
    setLoadError('');

    authFetch('/gacha/legendary-feed', { signal: controller.signal })
      .then((data) => {
        if (!Array.isArray(data.events)) {
          throw new Error('Dữ liệu thông báo Legendary không hợp lệ.');
        }
        setNotices((current) => mergeNotices(current, data.events));
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setLoadError(error.message || 'Không thể tải thông báo Legendary gần đây.');
        }
      });

    const socket = io(SOCKET_BASE_URL, { auth: { token } });
    const handleNewBatch = (notice) => {
      if (!isValidNotice(notice)) {
        console.error('Received an invalid Legendary batch notification:', notice);
        return;
      }
      setNotices((current) => mergeNotices(current, [notice]));
    };

    socket.on('connect', () => setConnectionState('connected'));
    socket.on('disconnect', () => setConnectionState('reconnecting'));
    socket.on('connect_error', () => setConnectionState('error'));
    socket.on('gacha:legendary-batch', handleNewBatch);

    return () => {
      controller.abort();
      socket.disconnect();
    };
  }, []);

  const latestNotice = notices[notices.length - 1];
  const visibleNotices = notices.length > 0
    ? notices
    : [{ id: 'empty', username: '', legendaryCards: [], rolledAt: '' }];
  const renderNoticeGroup = (groupName) => visibleNotices.map((notice) => (
    <span className="gacha-live-message" key={`${groupName}-${notice.id}`}>
      {latestNotice
        ? (
          <>
            <strong>{notice.username}</strong>: đã roll ra thẻ legend:{' '}
            {notice.legendaryCards.map((card, index) => (
              <React.Fragment key={`${notice.id}-${index}`}>
                {index > 0 ? ', ' : ''}
                <strong className="gacha-live-card-name">{card.cardName}</strong>{' '}
                <span className="gacha-live-pity">(pity {formatPity(card.pityAtPull)})</span>
              </React.Fragment>
            ))}{' '}
            <span className="gacha-live-time">• {formatRollTime(notice.rolledAt)}</span>
          </>
        )
        : loadError || 'Đang chờ lượt quay Legendary mới...'}
    </span>
  ));

  return (
    <section
      className={`gacha-live-feed${isPaused ? ' is-paused' : ''}${notices.length === 0 ? ' is-empty' : ''}`}
      aria-label="Thông báo lượt quay Legendary"
    >
      <div className="gacha-live-label" aria-hidden="true">
        <span className={`gacha-live-indicator is-${connectionState}`} />
        <span>{getConnectionLabel(connectionState)}</span>
      </div>

      <div className="gacha-live-window">
        <div className="gacha-live-track" aria-hidden="true">
          <div className="gacha-live-group">{renderNoticeGroup('first')}</div>
          <div className="gacha-live-group">{renderNoticeGroup('second')}</div>
        </div>
        <span className="gacha-live-static" aria-hidden="true">
          {latestNotice
            ? formatNotice(latestNotice)
            : loadError || 'Đang chờ lượt quay Legendary mới...'}
        </span>
      </div>

      <span className="gacha-live-sr-only" role="status" aria-live="polite" aria-atomic="true">
        {latestNotice ? `Thông báo mới nhất: ${formatNotice(latestNotice)}` : ''}
      </span>

      <button
        type="button"
        className="gacha-live-pause"
        onClick={() => setIsPaused((paused) => !paused)}
        disabled={notices.length === 0}
        aria-label={isPaused ? 'Tiếp tục chạy thông báo' : 'Tạm dừng thông báo đang chạy'}
        aria-pressed={isPaused}
      >
        {isPaused ? 'TIẾP TỤC' : 'TẠM DỪNG'}
      </button>
    </section>
  );
};

export default GachaLiveFeed;

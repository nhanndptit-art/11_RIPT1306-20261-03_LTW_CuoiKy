// File: frontend/src/store/gachaSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { updateUserTelemetry } from './authSlice.js';
import { authFetch } from '../utils/apiClient.js';

export const fetchInventoryThunk = createAsyncThunk(
  'gacha/fetchInventory',
  async (userId, { rejectWithValue }) => {
    try {
      const data = await authFetch(`/inventory/${userId}`);
      return data.inventory;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);


export const upgradeCardThunk = createAsyncThunk(
  'gacha/upgradeCard',

  async ({ cardId, userId }, { rejectWithValue }) => {
    try {
      const data = await authFetch('/inventory/upgrade', {
        method: 'POST',
        body: JSON.stringify({ cardId }),
      });

      return data;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  },

  {
    condition: ({ userId }, { getState }) => {
      const { auth, gacha } = getState();

      return (
        !gacha.isUpgrading &&
        auth.user?.role === 'user' &&
        Number(auth.user?.id) === Number(userId) &&
        Number(gacha.inventoryUserId) === Number(userId)
      );
    },
  }
);


export const fetchGachaBannersThunk = createAsyncThunk(
  'gacha/fetchBanners',
  async (userId, { rejectWithValue }) => {
    try {
      const data = await authFetch(`/gacha/banners/${userId}`);
      return data.banners || [];
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const performGachaRollThunk = createAsyncThunk(
  'gacha/performRoll',
  async ({ userId, pullCount, bannerId }, { dispatch, rejectWithValue }) => {
    try {
      const data = await authFetch('/gacha/roll', {
        method: 'POST',
        body: JSON.stringify({ userId, pullCount, bannerId }),
      });

      // Đồng bộ ngay số dư Gems và Pity Count sang authSlice
      if (data.userState) {
        dispatch(updateUserTelemetry(data.userState));
      }
      return data;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const fetchGachaHistoryThunk = createAsyncThunk(
  'gacha/fetchHistory',
  async ({ userId, page = 1, bannerId = null }, { rejectWithValue }) => {
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (bannerId !== null && bannerId !== undefined && bannerId !== 'all') {
        params.set('filterId', String(bannerId));
      }
      const data = await authFetch(`/gacha/history/${userId}?${params.toString()}`);
      return data;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

const gachaSlice = createSlice({
  name: 'gacha',
  initialState: {
    banners: [],
    selectedBannerId: null,
    isBannersLoading: false,
    bannersError: null,
    inventory: [],
    inventoryUserId: null,
    inventoryRequestId: null,
    lastPullResults: [],
    lastPullBannerName: '',
    history: [],
    historyPagination: { page: 1, pageSize: 10, total: 0, totalPages: 1 },
    isHistoryLoading: false,
    historyRequestId: null,
    historyError: null,
    isRolling: false,
    // Mục 9: Quản lý nâng sao
    isUpgrading: false,
    upgradeError: null,
    upgradeRequestId: null,
    error: null,
  },
  reducers: {
    setSelectedBannerId: (state, action) => {
      state.selectedBannerId = action.payload;
      state.error = null;
    },
    clearPullResults: (state) => {
      state.lastPullResults = [];
      state.lastPullBannerName = '';
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder

      // Mục 9: Xử lý trạng thái nâng sao
      .addCase(upgradeCardThunk.pending, (state, action) => {
        state.isUpgrading = true;
        state.upgradeError = null;
        state.upgradeRequestId = action.meta.requestId;
      })

      .addCase(upgradeCardThunk.fulfilled, (state, action) => {
        if (state.upgradeRequestId !== action.meta.requestId) {
          return;
        }

        state.isUpgrading = false;
        state.upgradeRequestId = null;

        const updatedCard = action.payload.card;
        const { userId } = action.meta.arg;

        if (
          Number(state.inventoryUserId) === Number(userId) &&
          updatedCard
        ) {
          state.inventory = state.inventory.map((card) =>
            Number(card.id) === Number(updatedCard.id)
              ? { ...card, ...updatedCard }
              : card
          );
        }
      })

      .addCase(upgradeCardThunk.rejected, (state, action) => {
        if (state.upgradeRequestId !== action.meta.requestId) {
          return;
        }

        state.isUpgrading = false;
        state.upgradeRequestId = null;
        state.upgradeError =
          action.payload || 'Không thể nâng cấp nhân vật.';
      })

      .addCase(fetchGachaBannersThunk.pending, (state) => {
        state.isBannersLoading = true;
        state.bannersError = null;
      })
      .addCase(fetchGachaBannersThunk.fulfilled, (state, action) => {
        state.isBannersLoading = false;
        state.banners = action.payload;

        const hasCurrentSelection = state.banners.some(
          (b) => b.id === state.selectedBannerId
        );
        if (!hasCurrentSelection && state.banners.length > 0) {
          const firstOpen =
            state.banners.find((b) => !b.progress?.is_closed) || state.banners[0];
          state.selectedBannerId = firstOpen.id;
        }
      })
      .addCase(fetchGachaBannersThunk.rejected, (state, action) => {
        state.isBannersLoading = false;
        state.bannersError = action.payload;
      })
      .addCase(fetchInventoryThunk.pending, (state, action) => {
        state.inventory = [];
        state.inventoryUserId = null;
        state.inventoryRequestId = action.meta.requestId;
      })
      .addCase(fetchInventoryThunk.fulfilled, (state, action) => {
        if (state.inventoryRequestId !== action.meta.requestId) return;
        state.inventory = action.payload;
        state.inventoryUserId = action.meta.arg;
        state.inventoryRequestId = null;
      })
      .addCase(fetchInventoryThunk.rejected, (state, action) => {
        if (state.inventoryRequestId !== action.meta.requestId) return;
        state.inventory = [];
        state.inventoryUserId = null;
        state.inventoryRequestId = null;
      })
      .addCase(fetchGachaHistoryThunk.pending, (state, action) => {
        state.isHistoryLoading = true;
        state.historyRequestId = action.meta.requestId;
        state.historyError = null;
      })
      .addCase(fetchGachaHistoryThunk.fulfilled, (state, action) => {
        if (state.historyRequestId !== action.meta.requestId) return;

        state.isHistoryLoading = false;
        state.historyRequestId = null;
        state.history = action.payload.history;
        state.historyPagination = action.payload.pagination;
      })
      .addCase(fetchGachaHistoryThunk.rejected, (state, action) => {
        if (state.historyRequestId !== action.meta.requestId) return;

        state.isHistoryLoading = false;
        state.historyRequestId = null;
        state.historyError = action.payload;
      })
      .addCase(performGachaRollThunk.pending, (state) => {
        state.isRolling = true;
        state.error = null;
      })
      .addCase(performGachaRollThunk.fulfilled, (state, action) => {
        state.isRolling = false;
        state.lastPullResults = action.payload.results || [];
        state.lastPullBannerName = action.payload.bannerName || '';
        state.inventory = action.payload.inventory || state.inventory;
        state.inventoryUserId = action.meta.arg.userId;
        state.inventoryRequestId = null;

        const nextBannerState = action.payload.bannerState;
        if (nextBannerState) {
          state.banners = state.banners.map((banner) => {
            let updated = banner;

            // Đồng bộ Pity cho toàn bộ Banner cùng pity_group
            if (banner.pity_group === nextBannerState.pity_group) {
              const hardLimit = Number(banner.hard_pity_limit) || 90;
              const softStart = Number(banner.soft_pity_start) || 0;
              updated = {
                ...updated,
                pity: {
                  pity_count: nextBannerState.pity_count,
                  epic_pity_count: nextBannerState.epic_pity_count,
                  guaranteed_rate_up: nextBannerState.guaranteed_rate_up,
                  pulls_to_hard_pity: Math.max(1, hardLimit - nextBannerState.pity_count),
                  is_in_soft_pity:
                    softStart > 0 && nextBannerState.pity_count + 1 >= softStart,
                },
              };
            }

            // Cập nhật tiến độ số lượt cho đúng Banner vừa quay (phục vụ Banner Tân thủ 30 lượt)
            if (banner.id === nextBannerState.banner_id) {
              updated = {
                ...updated,
                progress: {
                  total_rolls: nextBannerState.total_rolls,
                  legendary_hits: nextBannerState.legendary_hits,
                  remaining_rolls: nextBannerState.remaining_rolls,
                  is_closed: nextBannerState.is_closed,
                },
              };
            }

            return updated;
          });
        }
      })
      .addCase(performGachaRollThunk.rejected, (state, action) => {
        state.isRolling = false;
        state.error = action.payload;
      });
  },
});

export const { setSelectedBannerId, clearPullResults } = gachaSlice.actions;
export default gachaSlice.reducer;
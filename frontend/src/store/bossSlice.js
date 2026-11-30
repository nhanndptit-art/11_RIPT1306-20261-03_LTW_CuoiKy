// File: frontend/src/store/bossSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { updateUserTelemetry } from './authSlice.js';
import { authFetch } from '../utils/apiClient.js';

try {
  localStorage.removeItem('cyber_boss_expedition_v1');
} catch {
  // Bỏ qua nếu trình duyệt chặn truy cập localStorage
}

const calcServerOffset = (serverNowMs) =>
  typeof serverNowMs === 'number' && Number.isFinite(serverNowMs)
    ? serverNowMs - Date.now()
    : 0;

export const fetchBossFloorsThunk = createAsyncThunk(
  'boss/fetchFloors',
  async (userId, { dispatch, rejectWithValue }) => {
    try {
      const data = await authFetch(`/bosses/${userId}`);
      dispatch(updateUserTelemetry(data));
      return {
        ...data,
        serverTimeOffsetMs: calcServerOffset(data.server_now_ms),
      };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const battleBossThunk = createAsyncThunk(
  'boss/battle',
  async ({ userId, floorNumber, cardIds }, { dispatch, rejectWithValue }) => {
    try {
      const data = await authFetch(`/bosses/${floorNumber}/battle`, {
        method: 'POST',
        body: JSON.stringify({ userId, cardIds }),
      });

      dispatch(updateUserTelemetry(data.userState));
      return data;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const startExpeditionThunk = createAsyncThunk(
  'boss/startExpedition',
  async ({ userId, floorNumber, runsCount }, { dispatch, rejectWithValue }) => {
    try {
      const data = await authFetch(`/bosses/${floorNumber}/expedition/start`, {
        method: 'POST',
        body: JSON.stringify({ userId, runsCount }),
      });

      if (data.userState) {
        dispatch(updateUserTelemetry(data.userState));
      }

      return {
        ...data,
        serverTimeOffsetMs: calcServerOffset(data.server_now_ms),
      };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const claimExpeditionThunk = createAsyncThunk(
  'boss/claimExpedition',
  async (userId, { dispatch, rejectWithValue }) => {
    try {
      const data = await authFetch('/bosses/expedition/claim', {
        method: 'POST',
        body: JSON.stringify({ userId }),
      });

      if (data.userState) {
        dispatch(updateUserTelemetry(data.userState));
      }

      return data;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const cancelExpeditionThunk = createAsyncThunk(
  'boss/cancelExpedition',
  async (userId, { dispatch, rejectWithValue }) => {
    try {
      const data = await authFetch('/bosses/expedition/cancel', {
        method: 'POST',
        body: JSON.stringify({ userId }),
      });

      if (data.userState) {
        dispatch(updateUserTelemetry(data.userState));
      }

      return data;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

const bossSlice = createSlice({
  name: 'boss',
  initialState: {
    bosses: [],
    highestFloor: 0,
    isLoading: false,
    isBattling: false,
    error: null,
    lastBattleResult: null,
    lastBattleMeta: null,
    isBattleModalOpen: false,
    expedition: null,
    expeditionSecondsPerRun: 60,
    serverTimeOffsetMs: 0,
    isExpeditionLoading: false,
    expeditionError: null,
    expeditionPopup: null,
    expeditionToast: null,
  },
  reducers: {
    clearBattleResult: (state) => {
      state.lastBattleResult = null;
      state.lastBattleMeta = null;
      state.isBattleModalOpen = false;
    },
    closeBattleModal: (state) => {
      state.isBattleModalOpen = false;
    },
    clearExpeditionError: (state) => {
      state.expeditionError = null;
    },
    clearExpeditionPopup: (state) => {
      state.expeditionPopup = null;
    },
    clearExpeditionToast: (state) => {
      state.expeditionToast = null;
    },
    showExpeditionToast: (state, action) => {
      const { type = 'ERROR', title = 'THÔNG BÁO', message = '' } = action.payload || {};
      state.expeditionToast = {
        id: Date.now(),
        type,
        title,
        message,
      };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchBossFloorsThunk.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchBossFloorsThunk.fulfilled, (state, action) => {
        state.isLoading = false;
        state.bosses = action.payload.bosses;
        state.highestFloor = action.payload.highest_boss_floor;
        state.expedition = action.payload.activeExpedition || null;
        state.expeditionSecondsPerRun = action.payload.expedition_seconds_per_run || 60;
        state.serverTimeOffsetMs = action.payload.serverTimeOffsetMs ?? 0;
      })
      .addCase(fetchBossFloorsThunk.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      })
      .addCase(battleBossThunk.pending, (state) => {
        state.isBattling = true;
        state.error = null;
        state.isBattleModalOpen = false;
      })
      .addCase(battleBossThunk.fulfilled, (state, action) => {
        state.isBattling = false;
        state.lastBattleResult = action.payload;
        state.lastBattleMeta = {
          floorNumber: action.meta.arg?.floorNumber ?? null,
          cardIds: Array.isArray(action.meta.arg?.cardIds) ? action.meta.arg.cardIds : [],
        };
        state.isBattleModalOpen = true;
        state.highestFloor = action.payload.userState.highest_boss_floor;

        state.bosses = state.bosses.map((b) => {
          if (b.floor_number <= state.highestFloor) {
            return { ...b, status: 'CLEARED', next_reward_gems: b.repeat_gems };
          }
          if (b.floor_number === state.highestFloor + 1) {
            return { ...b, status: 'AVAILABLE', next_reward_gems: b.first_clear_gems };
          }
          return b;
        });
      })
      .addCase(battleBossThunk.rejected, (state, action) => {
        state.isBattling = false;
        state.error = action.payload;
        state.lastBattleResult = null;
        state.lastBattleMeta = null;
        state.isBattleModalOpen = false;
        state.expeditionToast = {
          id: Date.now(),
          type: 'ERROR',
          title: 'KHÔNG THỂ KHIÊU CHIẾN',
          message: action.payload || 'Không thể thực hiện trận đánh.',
        };
      })
      .addCase(startExpeditionThunk.pending, (state) => {
        state.isExpeditionLoading = true;
        state.expeditionError = null;
      })
      .addCase(startExpeditionThunk.fulfilled, (state, action) => {
        state.isExpeditionLoading = false;
        state.expedition = action.payload.activeExpedition || null;
        if (typeof action.payload.serverTimeOffsetMs === 'number') {
          state.serverTimeOffsetMs = action.payload.serverTimeOffsetMs;
        }
        state.expeditionToast = {
          id: Date.now(),
          type: 'SUCCESS',
          title: 'ĐÃ KHỞI CHẠY VIỄN CHINH',
          message: action.payload.message || 'Phiên treo ải viễn chinh đã bắt đầu.',
        };
      })
      .addCase(startExpeditionThunk.rejected, (state, action) => {
        state.isExpeditionLoading = false;
        state.expeditionError = action.payload;
      })
      .addCase(claimExpeditionThunk.pending, (state) => {
        state.isExpeditionLoading = true;
        state.expeditionError = null;
      })
      .addCase(claimExpeditionThunk.fulfilled, (state, action) => {
        const prev = state.expedition;
        state.isExpeditionLoading = false;
        state.expedition = null;
        state.expeditionPopup = {
          type: 'CLAIMED',
          floorNumber: prev?.floorNumber ?? null,
          bossName: prev?.bossName ?? '',
          completedRuns: action.payload.completedRuns ?? prev?.runsCount ?? 0,
          totalRuns: action.payload.totalRuns ?? prev?.runsCount ?? 0,
          remainingRuns: 0,
          gemsAwarded: action.payload.gemsAwarded ?? 0,
          staminaRefunded: 0,
          message: action.payload.message || '',
        };
      })
      .addCase(claimExpeditionThunk.rejected, (state, action) => {
        state.isExpeditionLoading = false;
        state.expeditionToast = {
          id: Date.now(),
          type: 'ERROR',
          title: 'LỖI NHẬN THƯỞNG',
          message: action.payload || 'Không thể nhận thưởng viễn chinh.',
        };
      })
      .addCase(cancelExpeditionThunk.pending, (state) => {
        state.isExpeditionLoading = true;
        state.expeditionError = null;
      })
      .addCase(cancelExpeditionThunk.fulfilled, (state, action) => {
        const prev = state.expedition;
        const remainingRuns = action.payload.remainingRuns ?? 0;
        state.isExpeditionLoading = false;
        state.expedition = null;
        state.expeditionPopup = {
          type: remainingRuns === 0 ? 'CLAIMED' : 'CANCELLED',
          floorNumber: prev?.floorNumber ?? null,
          bossName: prev?.bossName ?? '',
          completedRuns: action.payload.completedRuns ?? 0,
          totalRuns: action.payload.totalRuns ?? prev?.runsCount ?? 0,
          remainingRuns,
          gemsAwarded: action.payload.gemsAwarded ?? 0,
          staminaRefunded: action.payload.staminaRefunded ?? 0,
          message: action.payload.message || '',
        };
      })
      .addCase(cancelExpeditionThunk.rejected, (state, action) => {
        state.isExpeditionLoading = false;
        state.expeditionToast = {
          id: Date.now(),
          type: 'ERROR',
          title: 'LỖI VIỄN CHINH',
          message: action.payload || 'Không thể dừng phiên viễn chinh.',
        };
      });
  },
});

export const {
  clearBattleResult,
  closeBattleModal,
  clearExpeditionError,
  clearExpeditionPopup,
  clearExpeditionToast,
  showExpeditionToast,
} = bossSlice.actions;

export default bossSlice.reducer;
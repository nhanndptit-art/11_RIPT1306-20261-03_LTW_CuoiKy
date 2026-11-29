// File: frontend/src/store/bossSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { updateUserTelemetry } from './authSlice.js';
import { authFetch } from '../utils/apiClient.js';

// Dọn dữ liệu nháp localStorage của bản cũ (nếu còn sót)
try {
  localStorage.removeItem('cyber_boss_expedition_v1');
} catch {
  // Bỏ qua nếu trình duyệt chặn truy cập localStorage
}

const calcServerOffset = (serverNowMs) =>
  typeof serverNowMs === 'number' && Number.isFinite(serverNowMs)
    ? serverNowMs - Date.now()
    : 0;

// Gọi API lấy danh sách tầng & phiên Viễn chinh đang chạy (nếu có)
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

// Gọi API đánh Boss
export const battleBossThunk = createAsyncThunk(
  'boss/battle',
  async ({ userId, floorNumber, cardIds }, { dispatch, rejectWithValue }) => {
    try {
      const data = await authFetch(`/bosses/${floorNumber}/battle`, {
        method: 'POST',
        body: JSON.stringify({ userId, cardIds }),
      });

      // Cập nhật số Gem, Thể lực và Tiến độ tầng lên góc phải màn hình
      dispatch(updateUserTelemetry(data.userState));
      return data;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

// Gọi API bắt đầu Treo ải Viễn chinh theo số lượt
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

// Gọi API nhận thưởng khi Viễn chinh hoàn tất đủ giờ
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

// Gọi API Dừng & Thu hoạch sớm (nhận Gems lượt đã xong + hoàn STA lượt còn lại)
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
    expedition: null,
    expeditionSecondsPerRun: 60,
    serverTimeOffsetMs: 0,
    isExpeditionLoading: false,
    expeditionError: null,
    expeditionNotice: null,
  },
  reducers: {
    clearBattleResult: (state) => {
      state.lastBattleResult = null;
    },
    clearExpeditionNotice: (state) => {
      state.expeditionNotice = null;
    },
    clearExpeditionError: (state) => {
      state.expeditionError = null;
    },
    // Giữ tạm 3 action cũ để không lỗi import ở SquadBuilder/BossPage trước Bước 4
    startExpedition: () => {},
    cancelExpedition: () => {},
    claimExpeditionPreview: () => {},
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
      })
      .addCase(battleBossThunk.fulfilled, (state, action) => {
        state.isBattling = false;
        state.lastBattleResult = action.payload;
        state.highestFloor = action.payload.userState.highest_boss_floor;

        // Tự động mở khóa tầng tiếp theo trên UI sau khi thắng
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
        state.expeditionNotice = action.payload.message || null;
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
        state.isExpeditionLoading = false;
        state.expedition = null;
        state.expeditionNotice = action.payload.message || null;
      })
      .addCase(claimExpeditionThunk.rejected, (state, action) => {
        state.isExpeditionLoading = false;
        state.expeditionError = action.payload;
      })
      .addCase(cancelExpeditionThunk.pending, (state) => {
        state.isExpeditionLoading = true;
        state.expeditionError = null;
      })
      .addCase(cancelExpeditionThunk.fulfilled, (state, action) => {
        state.isExpeditionLoading = false;
        state.expedition = null;
        state.expeditionNotice = action.payload.message || null;
      })
      .addCase(cancelExpeditionThunk.rejected, (state, action) => {
        state.isExpeditionLoading = false;
        state.expeditionError = action.payload;
      });
  },
});

export const {
  clearBattleResult,
  clearExpeditionNotice,
  clearExpeditionError,
  startExpedition,
  cancelExpedition,
  claimExpeditionPreview,
} = bossSlice.actions;

export default bossSlice.reducer;
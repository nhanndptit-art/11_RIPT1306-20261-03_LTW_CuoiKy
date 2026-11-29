// File: frontend/src/store/bossSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { updateUserTelemetry } from './authSlice.js';
import { authFetch } from '../utils/apiClient.js';

const EXPEDITION_STORAGE_KEY = 'cyber_boss_expedition_v1';

const loadSavedExpedition = () => {
  try {
    const raw = localStorage.getItem(EXPEDITION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.floorNumber || !parsed.startedAt || !parsed.durationMs) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

const saveExpedition = (expedition) => {
  try {
    if (!expedition) {
      localStorage.removeItem(EXPEDITION_STORAGE_KEY);
    } else {
      localStorage.setItem(EXPEDITION_STORAGE_KEY, JSON.stringify(expedition));
    }
  } catch {
    // Bỏ qua nếu trình duyệt chặn lưu localStorage
  }
};

// Gọi API lấy danh sách tầng
export const fetchBossFloorsThunk = createAsyncThunk(
  'boss/fetchFloors',
  async (userId, { dispatch, rejectWithValue }) => {
    try {
      const data = await authFetch(`/bosses/${userId}`);
      dispatch(updateUserTelemetry(data));
      return data;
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

const bossSlice = createSlice({
  name: 'boss',
  initialState: {
    bosses: [],
    highestFloor: 0,
    isLoading: false,
    isBattling: false,
    error: null,
    lastBattleResult: null,
    // Nền tảng state dọn đường cho tính năng Treo ải viễn chinh (chưa đụng DB Cloud)
    expedition: loadSavedExpedition(),
    expeditionNotice: null,
  },
  reducers: {
    clearBattleResult: (state) => {
      state.lastBattleResult = null;
    },
    // Bắt đầu treo viễn chinh (sau này sẽ thay bằng createAsyncThunk gọi API Backend)
    startExpedition: (state, action) => {
      const {
        userId,
        floorNumber,
        bossName,
        bossElement,
        squadCardIds = [],
        durationMs = 30 * 60 * 1000, // Mặc định 30 phút
        estimatedGems = 0,
      } = action.payload;

      const nextExpedition = {
        userId,
        floorNumber,
        bossName,
        bossElement,
        squadCardIds,
        startedAt: Date.now(),
        durationMs,
        estimatedGems,
      };

      state.expedition = nextExpedition;
      state.expeditionNotice = null;
      saveExpedition(nextExpedition);
    },
    cancelExpedition: (state) => {
      state.expedition = null;
      state.expeditionNotice = 'Đã hủy phiên treo ải viễn chinh hiện tại.';
      saveExpedition(null);
    },
    // Placeholder thu hoạch viễn chinh (chờ nối API cộng Gems thật lên Aiven sau)
    claimExpeditionPreview: (state) => {
      if (!state.expedition) return;
      const finished = state.expedition;
      state.expedition = null;
      state.expeditionNotice = `Hoàn tất viễn chinh Tầng ${String(finished.floorNumber).padStart(2, '0')} (${finished.bossName}). Chờ đồng bộ API thưởng +${finished.estimatedGems} GEMS.`;
      saveExpedition(null);
    },
    clearExpeditionNotice: (state) => {
      state.expeditionNotice = null;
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
      });
  },
});

export const {
  clearBattleResult,
  startExpedition,
  cancelExpedition,
  claimExpeditionPreview,
  clearExpeditionNotice,
} = bossSlice.actions;

export default bossSlice.reducer;
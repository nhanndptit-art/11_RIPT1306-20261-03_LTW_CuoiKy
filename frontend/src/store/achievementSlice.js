import {
  createSlice,
  createAsyncThunk,
} from '@reduxjs/toolkit';

import { authFetch } from '../utils/apiClient.js';
import {
  updateUserTelemetry,
  logoutUser,
} from './authSlice.js';

import {
  fetchInventoryThunk,
} from './gachaSlice.js';

// Lấy danh sách thành tựu
export const fetchAchievementsThunk = createAsyncThunk(
  'achievement/fetch',

  async (_, { rejectWithValue }) => {
    try {
      const data = await authFetch('/achievements');

      return data.achievements;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

// Nhận hộp quà
export const claimAchievementThunk = createAsyncThunk(
  'achievement/claim',

  async (achievementKey, { rejectWithValue }) => {
    try {
      return await authFetch(
        `/achievements/${achievementKey}/claim`,
        {
          method: 'POST',
        }
      );
    } catch (error) {
      return rejectWithValue(error.message);
    }
  },

  {
    condition: (_, { getState }) =>
      !getState().achievement.isProcessing,
  }
);

// Mở hộp quà
export const openAchievementChestThunk = createAsyncThunk(
  'achievement/open',

  async (
    achievementKey,
    { dispatch, getState, rejectWithValue }
  ) => {
    try {
      const userId = getState().auth.user?.id;
      const token = getState().auth.token;

      const data = await authFetch(
        `/achievements/${achievementKey}/open`,
        {
          method: 'POST',
        }
      );

      const currentAuth = getState().auth;

      if (
        currentAuth.token !== token ||
        currentAuth.user?.id !== userId
      ) {
        return rejectWithValue('Phiên đăng nhập đã thay đổi.');
      }

      dispatch(
        updateUserTelemetry({
          gems: data.remainingGems,
        })
      );

      dispatch(fetchInventoryThunk(userId));

      return data;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  },

  {
    condition: (_, { getState }) =>
      !getState().achievement.isProcessing,
  }
);

const createInitialState = () => ({
  achievements: [],
  isLoading: false,
  isProcessing: false,
  activeKey: null,
  requestId: null,
  fetchRequestId: null,
  rewardResults: null,
  error: null,
});

const achievementSlice = createSlice({
  name: 'achievement',

  initialState: createInitialState(),

  reducers: {
    clearRewardResults: (state) => {
      state.rewardResults = null;
    },

    clearAchievementError: (state) => {
      state.error = null;
    },
  },

  extraReducers: (builder) => {
    builder

      // FETCH
      .addCase(fetchAchievementsThunk.pending, (state, action) => {
        state.isLoading = true;
        state.error = null;
        state.fetchRequestId = action.meta.requestId;
      })

      .addCase(fetchAchievementsThunk.fulfilled, (state, action) => {
        if (
          state.fetchRequestId !== action.meta.requestId
        ) return;

        state.isLoading = false;
        state.fetchRequestId = null;
        state.achievements = action.payload;
      })

      .addCase(fetchAchievementsThunk.rejected, (state, action) => {
        if (
          state.fetchRequestId !== action.meta.requestId
        ) return;

        state.isLoading = false;
        state.fetchRequestId = null;
        state.error = action.payload || 'Không thể tải thành tựu.';
      })

      // CLAIM
      .addCase(claimAchievementThunk.pending, (state, action) => {
        state.isProcessing = true;
        state.activeKey = action.meta.arg;
        state.requestId = action.meta.requestId;
        state.error = null;
      })

      .addCase(claimAchievementThunk.fulfilled, (state, action) => {
        if (
          state.requestId !== action.meta.requestId
        ) return;

        state.isProcessing = false;
        state.activeKey = null;
        state.requestId = null;

        const achievement = state.achievements.find(
          (item) => item.key === action.payload.achievementKey
        );

        if (achievement) {
          achievement.status = 'claimed';
        }
      })

      .addCase(claimAchievementThunk.rejected, (state, action) => {
        if (
          state.requestId !== action.meta.requestId
        ) return;

        state.isProcessing = false;
        state.activeKey = null;
        state.requestId = null;
        state.error = action.payload || 'Không thể nhận hộp quà.';
      })

      // OPEN
      .addCase(openAchievementChestThunk.pending, (state, action) => {
        state.isProcessing = true;
        state.activeKey = action.meta.arg;
        state.requestId = action.meta.requestId;
        state.error = null;
        state.rewardResults = null;
      })

      .addCase(openAchievementChestThunk.fulfilled, (state, action) => {
        if (
          state.requestId !== action.meta.requestId
        ) return;

        state.isProcessing = false;
        state.activeKey = null;
        state.requestId = null;

        state.rewardResults = {
          chest: action.payload.chest,
          ...action.payload.rewards,
        };

        const achievement = state.achievements.find(
          (item) => item.key === action.payload.achievementKey
        );

        if (achievement) {
          achievement.status = 'opened';
          achievement.rewardResults = action.payload.rewards;
        }
      })

      .addCase(openAchievementChestThunk.rejected, (state, action) => {
        if (
          state.requestId !== action.meta.requestId
        ) return;

        state.isProcessing = false;
        state.activeKey = null;
        state.requestId = null;
        state.error = action.payload || 'Không thể mở hộp quà.';
      })

      // LOGOUT
      .addCase(logoutUser, () => createInitialState());
  },
});

export const {
  clearRewardResults,
  clearAchievementError,
} = achievementSlice.actions;

export default achievementSlice.reducer;
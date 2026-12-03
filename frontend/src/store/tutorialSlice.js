// File: frontend/src/store/tutorialSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { authFetch } from '../utils/apiClient.js';
import { TUTORIAL_STEPS } from '../data/tutorialSteps.js';

const MAX_STEP = TUTORIAL_STEPS.length - 1;

export const fetchTutorialThunk = createAsyncThunk(
  'tutorial/fetchState',
  async (userId, { rejectWithValue }) => {
    try {
      const data = await authFetch(`/tutorial/${userId}`);
      return {
        userId,
        tutorial: data.tutorial || { status: 'COMPLETED', current_step: 0 },
      };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const updateTutorialThunk = createAsyncThunk(
  'tutorial/updateState',
  async ({ userId, status, current_step }, { rejectWithValue }) => {
    try {
      const payload = {};
      if (status !== undefined) payload.status = status;
      if (current_step !== undefined) payload.current_step = current_step;

      const data = await authFetch(`/tutorial/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      return data.tutorial;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

const initialState = {
  loadedUserId: null,
  status: 'COMPLETED', // 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED'
  currentStep: 0,
  mode: 'interactive', // 'interactive' | 'replay'
  isActive: false,
  waitingForBattleModalClose: false,
  isLoading: false,
  error: null,
};

const tutorialSlice = createSlice({
  name: 'tutorial',
  initialState,
  reducers: {
    startTutorialReplay: (state) => {
      state.mode = 'replay';
      state.currentStep = 0;
      state.isActive = true;
      state.waitingForBattleModalClose = false;
    },
    closeTutorialReplay: (state) => {
      if (state.mode === 'replay') {
        state.isActive = false;
        state.waitingForBattleModalClose = false;
      }
    },
    setTutorialStepLocal: (state, action) => {
      const nextStep = Number(action.payload);
      if (Number.isInteger(nextStep) && nextStep >= 0 && nextStep <= MAX_STEP) {
        state.currentStep = nextStep;
      }
    },
    markBattleCompletedInTutorial: (state) => {
      if (state.isActive && state.mode === 'interactive' && state.currentStep === 11) {
        state.currentStep = 12;
        state.waitingForBattleModalClose = true;
      }
    },
    resumeAfterBattleModal: (state) => {
      state.waitingForBattleModalClose = false;
    },
    finishTutorialLocal: (state, action) => {
      const finalStatus = action.payload === 'SKIPPED' ? 'SKIPPED' : 'COMPLETED';
      if (state.mode === 'interactive') {
        state.status = finalStatus;
      }
      state.isActive = false;
      state.waitingForBattleModalClose = false;
    },
    resetTutorialState: () => ({ ...initialState }),
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTutorialThunk.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchTutorialThunk.fulfilled, (state, action) => {
        const { userId, tutorial } = action.payload;
        state.isLoading = false;
        state.loadedUserId = userId;
        state.status = tutorial.status || 'COMPLETED';

        const safeStep = Math.min(
          MAX_STEP,
          Math.max(0, Number(tutorial.current_step) || 0)
        );
        // Nếu người chơi F5 khi đang ở trong modal chọn thẻ (Bước 9), lùi nhẹ về Bước 8 để mở lại modal
        const recoveredStep = safeStep === 9 ? 8 : safeStep;

        if (state.status === 'IN_PROGRESS') {
          state.mode = 'interactive';
          state.currentStep = recoveredStep;
          state.isActive = true;
          state.waitingForBattleModalClose = false;
        } else {
          state.isActive = false;
          state.waitingForBattleModalClose = false;
        }
      })
      .addCase(fetchTutorialThunk.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || null;
      })
      .addCase(updateTutorialThunk.fulfilled, (state, action) => {
        if (action.payload?.status) {
          state.status = action.payload.status;
        }
      });
  },
});

export const {
  startTutorialReplay,
  closeTutorialReplay,
  setTutorialStepLocal,
  markBattleCompletedInTutorial,
  resumeAfterBattleModal,
  finishTutorialLocal,
  resetTutorialState,
} = tutorialSlice.actions;

export default tutorialSlice.reducer;
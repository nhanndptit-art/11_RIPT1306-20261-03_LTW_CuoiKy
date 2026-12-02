// File: frontend/src/components/TutorialOverlay.jsx
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { TUTORIAL_STEPS } from '../data/tutorialSteps.js';
import {
  closeTutorialReplay,
  finishTutorialLocal,
  markBattleCompletedInTutorial,
  resumeAfterBattleModal,
  setTutorialStepLocal,
  updateTutorialThunk,
} from '../store/tutorialSlice.js';
import './TutorialOverlay.css';

const SPOTLIGHT_PADDING = 8;
const VIEWPORT_MARGIN = 12;
const POPOVER_GAP = 14;

const TutorialOverlay = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const { user } = useSelector((state) => state.auth);
  const {
    currentStep,
    mode,
    isActive,
    waitingForBattleModalClose,
  } = useSelector((state) => state.tutorial);
  const { isRolling, lastPullResults, error: gachaError } = useSelector((state) => state.gacha);
  const { isBattling, isBattleModalOpen } = useSelector((state) => state.boss);

  const [targetRect, setTargetRect] = useState(null);
  const [popoverSize, setPopoverSize] = useState({ width: 400, height: 220 });
  const [showSkipConfirm, setShowSkipConfirm] = useState(false);

  const popoverRef = useRef(null);
  const wasRollingRef = useRef(false);
  const wasBattlingRef = useRef(false);
  const lastScrolledStepRef = useRef(-1);

  const isInteractiveMode = mode === 'interactive';
  const stepConfig = TUTORIAL_STEPS[currentStep] || null;

  // Các bước hiển thị cho chế độ Replay (bỏ qua bước nằm bên trong modal chọn thẻ)
  const replaySteps = useMemo(
    () => TUTORIAL_STEPS.filter((item) => !item.skipInReplay),
    []
  );

  const goToStep = useCallback(
    (nextStep, persist = true) => {
      dispatch(setTutorialStepLocal(nextStep));
      if (persist && isInteractiveMode && user?.id) {
        dispatch(updateTutorialThunk({ userId: user.id, current_step: nextStep }));
      }
    },
    [dispatch, isInteractiveMode, user?.id]
  );

  const handleComplete = useCallback(() => {
    if (isInteractiveMode && user?.id) {
      dispatch(finishTutorialLocal('COMPLETED'));
      dispatch(
        updateTutorialThunk({
          userId: user.id,
          status: 'COMPLETED',
          current_step: TUTORIAL_STEPS.length - 1,
        })
      );
    } else {
      dispatch(closeTutorialReplay());
    }
  }, [dispatch, isInteractiveMode, user?.id]);

  const handleConfirmSkip = useCallback(() => {
    setShowSkipConfirm(false);
    if (isInteractiveMode && user?.id) {
      dispatch(finishTutorialLocal('SKIPPED'));
      dispatch(
        updateTutorialThunk({
          userId: user.id,
          status: 'SKIPPED',
          current_step: currentStep,
        })
      );
    } else {
      dispatch(closeTutorialReplay());
    }
  }, [dispatch, isInteractiveMode, user?.id, currentStep]);

  const handleNextButton = useCallback(() => {
    if (!stepConfig) return;
    if (stepConfig.isFinal) {
      handleComplete();
      return;
    }

    if (isInteractiveMode) {
      const nextStep = Math.min(TUTORIAL_STEPS.length - 1, currentStep + 1);
      goToStep(nextStep, true);
      return;
    }

    // Chế độ Replay: chuyển sang bước hợp lệ tiếp theo & tự điều hướng route nếu cần
    const currentReplayIdx = replaySteps.findIndex((item) => item.step === currentStep);
    const nextItem = replaySteps[currentReplayIdx + 1];
    if (!nextItem) {
      dispatch(closeTutorialReplay());
      return;
    }
    if (nextItem.route && location.pathname !== nextItem.route) {
      navigate(nextItem.route);
    }
    dispatch(setTutorialStepLocal(nextItem.step));
  }, [
    stepConfig,
    handleComplete,
    isInteractiveMode,
    currentStep,
    goToStep,
    replaySteps,
    dispatch,
    location.pathname,
    navigate,
  ]);

  const handlePrevReplay = useCallback(() => {
    if (isInteractiveMode) return;
    const currentReplayIdx = replaySteps.findIndex((item) => item.step === currentStep);
    const prevItem = replaySteps[currentReplayIdx - 1];
    if (!prevItem) return;
    if (prevItem.route && location.pathname !== prevItem.route) {
      navigate(prevItem.route);
    }
    dispatch(setTutorialStepLocal(prevItem.step));
  }, [isInteractiveMode, replaySteps, currentStep, location.pathname, navigate, dispatch]);

  // Đặt lại hộp xác nhận bỏ qua mỗi khi sang bước mới
  useEffect(() => {
    setShowSkipConfirm(false);
  }, [currentStep, isActive]);

  // 1. Theo dõi điều hướng tự động ở các bước chuyển trang & khóa lệch route ở chế độ Interactive
  useEffect(() => {
    if (!isActive || !stepConfig) return;
    if (waitingForBattleModalClose || isBattleModalOpen) return;

    const path = location.pathname;

    if (isInteractiveMode) {
      // Đang ở bước bấm sang Kho Thẻ Bài -> người chơi đã sang /inventory
      if (currentStep === 4 && path === '/inventory') {
        goToStep(5, true);
        return;
      }
      // Đang ở bước bấm sang Tháp Boss -> người chơi đã sang /bosses
      if (currentStep === 6 && path.startsWith('/bosses')) {
        goToStep(7, true);
        return;
      }
      // Đang ở bước chọn Tầng 01 -> người chơi đã vào /bosses/1
      if (currentStep === 7 && path === '/bosses/1') {
        goToStep(8, true);
        return;
      }
      // Nếu người chơi tự đổi URL / bấm Back lệch trang -> kéo về đúng trang của bước hiện tại
      if (stepConfig.route && path !== stepConfig.route) {
        navigate(stepConfig.route, { replace: true });
      }
    } else if (stepConfig.route && path !== stepConfig.route) {
      // Chế độ Replay: tự đưa sang đúng trang tương ứng với bước đang xem
      navigate(stepConfig.route);
    }
  }, [
    isActive,
    stepConfig,
    isInteractiveMode,
    currentStep,
    location.pathname,
    navigate,
    goToStep,
    waitingForBattleModalClose,
    isBattleModalOpen,
  ]);

  // 2. Bước 2 (Interactive): Tự động qua Bước 3 ngay khi quay x10 thành công
  useEffect(() => {
    if (!isActive || !isInteractiveMode || currentStep !== 2) {
      wasRollingRef.current = isRolling;
      return;
    }

    if (wasRollingRef.current && !isRolling && !gachaError && lastPullResults.length > 0) {
      goToStep(3, true);
    }
    wasRollingRef.current = isRolling;
  }, [isActive, isInteractiveMode, currentStep, isRolling, gachaError, lastPullResults, goToStep]);

  // 3. Bước 11 (Interactive): Khi trận đánh Boss Tầng 1 hoàn tất -> lưu Bước 12 & tạm ẩn đợi đóng BattleResultModal
  useEffect(() => {
    if (!isActive || !isInteractiveMode) {
      wasBattlingRef.current = isBattling;
      return;
    }

    if (currentStep === 11 && wasBattlingRef.current && !isBattling && isBattleModalOpen) {
      dispatch(markBattleCompletedInTutorial());
      if (user?.id) {
        dispatch(updateTutorialThunk({ userId: user.id, current_step: 12 }));
      }
    }
    wasBattlingRef.current = isBattling;
  }, [isActive, isInteractiveMode, currentStep, isBattling, isBattleModalOpen, dispatch, user?.id]);

  // 4. Khi người chơi đóng BattleResultModal (hoặc bấm sang Tầng 02) -> hiện bước Hoàn tất
  useEffect(() => {
    if (isActive && waitingForBattleModalClose && !isBattleModalOpen) {
      dispatch(resumeAfterBattleModal());
    }
  }, [isActive, waitingForBattleModalClose, isBattleModalOpen, dispatch]);

  // 5. An toàn chống kẹt: nếu ở Bước 9 (trong modal chọn thẻ) mà modal không mở -> lùi về Bước 8
  useEffect(() => {
    if (!isActive || !isInteractiveMode || currentStep !== 9) return undefined;

    const timer = window.setTimeout(() => {
      const pickerCard = document.querySelector('[data-tutorial="picker-first-card"]');
      if (!pickerCard) {
        goToStep(8, true);
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [isActive, isInteractiveMode, currentStep, goToStep]);

  // 6. Phím Esc: đóng nhanh ở chế độ Replay, hoặc đóng hộp xác nhận Bỏ qua ở Interactive
  useEffect(() => {
    if (!isActive) return undefined;

    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (showSkipConfirm) {
        setShowSkipConfirm(false);
      } else if (!isInteractiveMode) {
        dispatch(closeTutorialReplay());
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isActive, isInteractiveMode, showSkipConfirm, dispatch]);

  const isPaused = waitingForBattleModalClose || (isInteractiveMode && isBattleModalOpen);

  // 7. Đo tọa độ phần tử mục tiêu & tự cuộn vào tầm nhìn
  useEffect(() => {
    if (!isActive || isPaused || !stepConfig?.selector) {
      setTargetRect(null);
      return undefined;
    }

    let frameId = null;

    const measureTarget = () => {
      const element = document.querySelector(stepConfig.selector);
      if (!element) {
        setTargetRect(null);
        return;
      }

      if (lastScrolledStepRef.current !== currentStep) {
        lastScrolledStepRef.current = currentStep;
        element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }

      const raw = element.getBoundingClientRect();
      if (raw.width === 0 && raw.height === 0) {
        setTargetRect(null);
        return;
      }

      const top = Math.max(0, raw.top - SPOTLIGHT_PADDING);
      const left = Math.max(0, raw.left - SPOTLIGHT_PADDING);
      const right = Math.min(window.innerWidth, raw.right + SPOTLIGHT_PADDING);
      const bottom = Math.min(window.innerHeight, raw.bottom + SPOTLIGHT_PADDING);

      setTargetRect({
        top,
        left,
        right,
        bottom,
        width: Math.max(0, right - left),
        height: Math.max(0, bottom - top),
      });
    };

    const scheduleMeasure = () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(measureTarget);
    };

    lastScrolledStepRef.current = -1;
    measureTarget();

    const observer = new MutationObserver(scheduleMeasure);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });

    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('scroll', scheduleMeasure, true);
    const settleTimer = window.setTimeout(measureTarget, 260);

    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      window.clearTimeout(settleTimer);
      observer.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
    };
  }, [isActive, isPaused, stepConfig?.selector, currentStep, location.pathname]);

  // Đo kích thước thực của hộp thoại để định vị không tràn mép
  useLayoutEffect(() => {
    if (!isActive || isPaused || !popoverRef.current) return;
    const { width, height } = popoverRef.current.getBoundingClientRect();
    if (width > 0 && height > 0) {
      setPopoverSize((prev) =>
        Math.abs(prev.width - width) > 2 || Math.abs(prev.height - height) > 2
          ? { width, height }
          : prev
      );
    }
  }, [isActive, isPaused, currentStep, showSkipConfirm, targetRect]);

  if (!isActive || isPaused || !stepConfig || !user || user.role !== 'user') {
    return null;
  }

  const requiresDirectAction = isInteractiveMode && Boolean(stepConfig.interactive);
  const displayDescription =
    !isInteractiveMode && stepConfig.replayDescription
      ? stepConfig.replayDescription
      : stepConfig.description;

  const displaySteps = isInteractiveMode ? TUTORIAL_STEPS : replaySteps;
  const displayIndex = Math.max(
    0,
    displaySteps.findIndex((item) => item.step === currentStep)
  );
  const totalSteps = displaySteps.length;
  const progressPct = Math.round(((displayIndex + 1) / totalSteps) * 100);

  // Tính tọa độ hộp thoại theo vị trí vùng sáng
  let popoverStyle = undefined;
  if (targetRect) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const popW = Math.min(popoverSize.width || 400, vw - VIEWPORT_MARGIN * 2);
    const popH = popoverSize.height || 220;

    let top;
    const spaceBelow = vh - targetRect.bottom;
    const spaceAbove = targetRect.top;

    if (spaceBelow >= popH + POPOVER_GAP + VIEWPORT_MARGIN) {
      top = targetRect.bottom + POPOVER_GAP;
    } else if (spaceAbove >= popH + POPOVER_GAP + VIEWPORT_MARGIN) {
      top = targetRect.top - popH - POPOVER_GAP;
    } else {
      top = Math.max(VIEWPORT_MARGIN, Math.min(vh - popH - VIEWPORT_MARGIN, (vh - popH) / 2));
    }

    const centeredLeft = targetRect.left + targetRect.width / 2 - popW / 2;
    const left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(vw - popW - VIEWPORT_MARGIN, centeredLeft)
    );

    popoverStyle = { top: `${top}px`, left: `${left}px` };
  }

  return (
    <div className="tutorial-overlay-root" role="presentation">
      {targetRect ? (
        <>
          {/* 4 mảng nền tối khoét lỗ sáng đúng quanh mục tiêu */}
          <div
            className="tutorial-backdrop-piece"
            style={{ top: 0, left: 0, right: 0, height: `${targetRect.top}px` }}
          />
          <div
            className="tutorial-backdrop-piece"
            style={{ top: `${targetRect.bottom}px`, left: 0, right: 0, bottom: 0 }}
          />
          <div
            className="tutorial-backdrop-piece"
            style={{
              top: `${targetRect.top}px`,
              left: 0,
              width: `${targetRect.left}px`,
              height: `${targetRect.height}px`,
            }}
          />
          <div
            className="tutorial-backdrop-piece"
            style={{
              top: `${targetRect.top}px`,
              left: `${targetRect.right}px`,
              right: 0,
              height: `${targetRect.height}px`,
            }}
          />

          {/* Nếu bước này chỉ đọc (hoặc đang xem lại) -> chặn click nhầm vào phần tử bên trong */}
          {!requiresDirectAction && (
            <div
              className="tutorial-hole-blocker"
              style={{
                top: `${targetRect.top}px`,
                left: `${targetRect.left}px`,
                width: `${targetRect.width}px`,
                height: `${targetRect.height}px`,
              }}
            />
          )}

          {/* Viền phát sáng Cyberpunk */}
          <div
            className={`tutorial-spotlight-ring ${
              requiresDirectAction ? 'is-interactive' : ''
            }`}
            style={{
              top: `${targetRect.top}px`,
              left: `${targetRect.left}px`,
              width: `${targetRect.width}px`,
              height: `${targetRect.height}px`,
            }}
          />
        </>
      ) : (
        <div className="tutorial-backdrop-full" />
      )}

      {/* Hộp thoại nội dung hướng dẫn */}
      <section
        ref={popoverRef}
        className={`tutorial-popover ${requiresDirectAction ? 'is-interactive' : ''} ${
          !targetRect ? 'is-centered' : ''
        }`}
        style={popoverStyle}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-step-title"
      >
        <div className="tutorial-popover-top">
          <span className="tutorial-kicker">{stepConfig.kicker}</span>
          <span className="tutorial-mode-pill">
            {isInteractiveMode ? `${displayIndex + 1}/${totalSteps}` : `XEM LẠI • ${displayIndex + 1}/${totalSteps}`}
          </span>
        </div>

        <h3 id="tutorial-step-title" className="tutorial-title">
          {stepConfig.title}
        </h3>
        <p className="tutorial-desc">{displayDescription}</p>

        {requiresDirectAction && stepConfig.actionHint && (
          <p className="tutorial-action-hint">▸ {stepConfig.actionHint}</p>
        )}

        {showSkipConfirm && (
          <div className="tutorial-skip-confirm" role="alert">
            <p>
              Bạn chắc chắn muốn bỏ qua hướng dẫn? Bạn luôn có thể mở lại bất cứ lúc nào
              bằng nút <strong>[?]</strong> trên thanh điều hướng.
            </p>
            <div className="tutorial-skip-confirm-actions">
              <button
                type="button"
                className="tutorial-btn"
                onClick={() => setShowSkipConfirm(false)}
              >
                TIẾP TỤC XEM
              </button>
              <button
                type="button"
                className="tutorial-btn tutorial-btn-danger"
                onClick={handleConfirmSkip}
              >
                XÁC NHẬN BỎ QUA
              </button>
            </div>
          </div>
        )}

        <div className="tutorial-progress-bar" aria-hidden="true">
          <div
            className="tutorial-progress-fill"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="tutorial-footer">
          {!stepConfig.isFinal && (
            <button
              type="button"
              className="tutorial-btn tutorial-btn-ghost"
              onClick={() =>
                isInteractiveMode
                  ? setShowSkipConfirm(true)
                  : dispatch(closeTutorialReplay())
              }
            >
              {isInteractiveMode ? 'BỎ QUA' : 'ĐÓNG'}
            </button>
          )}

          <div className="tutorial-footer-right">
            {!isInteractiveMode && displayIndex > 0 && (
              <button
                type="button"
                className="tutorial-btn"
                onClick={handlePrevReplay}
              >
                ← TRƯỚC
              </button>
            )}

            {(!requiresDirectAction || !targetRect) && (
              <button
                type="button"
                className="tutorial-btn tutorial-btn-primary"
                onClick={handleNextButton}
              >
                {stepConfig.isFinal ? 'HOÀN TẤT' : 'TIẾP THEO →'}
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

export default TutorialOverlay;
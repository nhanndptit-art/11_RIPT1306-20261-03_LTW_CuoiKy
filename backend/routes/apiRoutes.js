import express from 'express';
import {
  getUserAchievements,
  claimAchievement,
  openAchievementChest,
} from '../controllers/achievementController.js';

import {
  changePassword,
  getLoginLockStatus,
  loginUser,
  registerUser,
} from '../controllers/authController.js';
import {
  getGachaBanners,
  getGachaHistory,
  getRecentLegendaryRolls,
  rollGacha,
} from '../controllers/gachaController.js';
import {
  getUserInventory,
  upgradeCard,
} from '../controllers/inventoryController.js';
import {
  battleBoss,
  cancelBossExpedition,
  claimBossExpedition,
  getBossFloors,
  startBossExpedition,
} from '../controllers/bossController.js';
import { getTutorialState, updateTutorialState } from '../controllers/tutorialController.js';
import { getAdminDashboard } from '../controllers/adminController.js';
import {
  createAdminBanner,
  getAdminBanner,
  getAdminBannerOptions,
  getAdminBanners,
  updateAdminBanner,
} from '../controllers/adminBannerController.js';
import {
  createAdminCard,
  getAdminCards,
  updateAdminCard,
  updateAdminCardStatus,
} from '../controllers/adminCardController.js';
import {
  clearAdminUserLoginLock,
  getAdminAuditLogs,
  getAdminUserDetails,
  getAdminUsers,
  updateAdminUserRole,
  updateAdminUserResources,
  updateAdminUserStatus,
} from '../controllers/adminUserController.js';
import {
  verifyToken,
  authorizeRoles,
  verifySelfOrAdmin,
  requirePasswordChangeComplete,
} from '../middleware/authMiddleware.js';
import { uploadBannerImage, uploadCardImage } from '../middleware/cardUpload.js';
import pool from '../config/db.js';

const router = express.Router();
const authenticatedSession = [verifyToken, requirePasswordChangeComplete];

// 1. Public Routes
router.post('/auth/register', registerUser);
router.post('/auth/login', loginUser);
router.get('/auth/login-lock-status', getLoginLockStatus);
router.post('/auth/change-password', verifyToken, changePassword);

// 2. Player Routes (Bắt buộc đăng nhập & đúng chủ tài khoản)
router.get('/tutorial/:userId', ...authenticatedSession, verifySelfOrAdmin, getTutorialState);
router.patch('/tutorial/:userId', ...authenticatedSession, verifySelfOrAdmin, updateTutorialState);
router.get('/gacha/banners/:userId', ...authenticatedSession, verifySelfOrAdmin, getGachaBanners);
router.post('/gacha/roll', ...authenticatedSession, verifySelfOrAdmin, rollGacha);
router.get('/gacha/legendary-feed', ...authenticatedSession, getRecentLegendaryRolls);
router.get('/gacha/history/:userId', ...authenticatedSession, verifySelfOrAdmin, getGachaHistory);
router.get('/inventory/:userId', ...authenticatedSession, verifySelfOrAdmin, getUserInventory);
// Mục 9: Ghép thẻ nâng sao nhân vật
router.post(
  '/inventory/upgrade',
  ...authenticatedSession,
  authorizeRoles('user'),
  upgradeCard
);
router.get('/bosses/:userId', ...authenticatedSession, verifySelfOrAdmin, getBossFloors);
router.post('/bosses/expedition/claim', ...authenticatedSession, verifySelfOrAdmin, claimBossExpedition);
router.post('/bosses/expedition/cancel', ...authenticatedSession, verifySelfOrAdmin, cancelBossExpedition);
router.post('/bosses/:floorNumber/expedition/start', ...authenticatedSession, verifySelfOrAdmin, startBossExpedition);
router.post('/bosses/:floorNumber/battle', ...authenticatedSession, verifySelfOrAdmin, battleBoss);

// Mục 10: thành tựu
router.get(
  '/achievements',
  ...authenticatedSession,
  authorizeRoles('user'),
  getUserAchievements
);

router.post(
  '/achievements/:achievementKey/claim',
  ...authenticatedSession,
  authorizeRoles('user'),
  claimAchievement
);

router.post(
  '/achievements/:achievementKey/open',
  ...authenticatedSession,
  authorizeRoles('user'),
  openAchievementChest
);

// 3. Admin Routes
router.get('/admin/dashboard', ...authenticatedSession, authorizeRoles('admin'), getAdminDashboard);
router.get('/admin/banners', ...authenticatedSession, authorizeRoles('admin'), getAdminBanners);
router.get('/admin/banners/options', ...authenticatedSession, authorizeRoles('admin'), getAdminBannerOptions);
router.get('/admin/banners/:bannerId', ...authenticatedSession, authorizeRoles('admin'), getAdminBanner);
router.post(
  '/admin/banners',
  ...authenticatedSession,
  authorizeRoles('admin'),
  uploadBannerImage,
  createAdminBanner
);
router.patch(
  '/admin/banners/:bannerId',
  ...authenticatedSession,
  authorizeRoles('admin'),
  uploadBannerImage,
  updateAdminBanner
);
router.get('/admin/cards', ...authenticatedSession, authorizeRoles('admin'), getAdminCards);
router.post(
  '/admin/cards',
  ...authenticatedSession,
  authorizeRoles('admin'),
  uploadCardImage,
  createAdminCard
);
router.patch(
  '/admin/cards/:cardId',
  ...authenticatedSession,
  authorizeRoles('admin'),
  uploadCardImage,
  updateAdminCard
);
router.patch(
  '/admin/cards/:cardId/status',
  ...authenticatedSession,
  authorizeRoles('admin'),
  updateAdminCardStatus
);
router.get('/admin/users', ...authenticatedSession, authorizeRoles('admin'), getAdminUsers);
router.get('/admin/users/:userId', ...authenticatedSession, authorizeRoles('admin'), getAdminUserDetails);
router.patch('/admin/users/:userId/role', ...authenticatedSession, authorizeRoles('admin'), updateAdminUserRole);
router.patch('/admin/users/:userId/status', ...authenticatedSession, authorizeRoles('admin'), updateAdminUserStatus);
router.patch('/admin/users/:userId/resources', ...authenticatedSession, authorizeRoles('admin'), updateAdminUserResources);
router.post('/admin/users/:userId/clear-login-lock', ...authenticatedSession, authorizeRoles('admin'), clearAdminUserLoginLock);
router.get('/admin/audit-logs', ...authenticatedSession, authorizeRoles('admin'), getAdminAuditLogs);

router.post('/admin/grant-gems', ...authenticatedSession, authorizeRoles('admin'), async (req, res) => {
  try {
    const { targetUserId, amount } = req.body;
    await pool.execute('UPDATE users SET gems = gems + ? WHERE id = ?', [amount, targetUserId]);
    return res.status(200).json({ message: `Đã cộng ${amount} Gems cho user #${targetUserId}` });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi cấp phát Gems.' });
  }
});

export default router;
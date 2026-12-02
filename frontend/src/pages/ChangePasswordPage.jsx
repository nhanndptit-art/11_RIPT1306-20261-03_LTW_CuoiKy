import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, useNavigate } from 'react-router-dom';
import { setUserSession, logoutUser } from '../store/authSlice.js';
import { authFetch } from '../utils/apiClient.js';
import './AuthPage.css';

const ChangePasswordPage = () => {
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  if (!user) return <Navigate to="/login" replace />;
  if (!user.must_change_password) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/gacha'} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    if (newPassword !== confirmPassword) {
      setErrorMessage('Hai lần nhập mật khẩu mới không khớp.');
      return;
    }

    setIsSaving(true);
    try {
      const data = await authFetch('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      });
      dispatch(setUserSession({ user: data.user, token: data.token }));
      navigate(data.user.role === 'admin' ? '/admin' : '/gacha', { replace: true });
    } catch (error) {
      setErrorMessage(error.message || 'Không thể cập nhật mật khẩu.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = () => {
    dispatch(logoutUser());
    navigate('/login', { replace: true });
  };

  return (
    <section className="auth-stage">
      <div className="auth-terminal-box">
        <div className="terminal-status-line">
          <span>SYS.AUTH // PASSWORD_UPDATE</span>
          <span>STATUS: REQUIRED</span>
        </div>

        <h1 className="auth-heading">ĐỔI MẬT KHẨU TẠM</h1>
        <p className="auth-subtext">
          Quản trị viên đã cấp mật khẩu tạm cho tài khoản. Hãy đặt mật khẩu riêng
          trước khi tiếp tục sử dụng hệ thống.
        </p>

        {errorMessage && <div className="auth-alert" role="alert">{errorMessage}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="field-group">
            <label htmlFor="new-password">MẬT KHẨU MỚI</label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="confirm-password">NHẬP LẠI MẬT KHẨU MỚI</label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
          </div>

          <button type="submit" className="auth-submit-btn" disabled={isSaving}>
            {isSaving ? 'ĐANG CẬP NHẬT...' : 'LƯU MẬT KHẨU MỚI'}
          </button>
        </form>

        <button type="button" className="auth-switch-btn" onClick={handleLogout}>
          ĐĂNG XUẤT
        </button>
      </div>
    </section>
  );
};

export default ChangePasswordPage;

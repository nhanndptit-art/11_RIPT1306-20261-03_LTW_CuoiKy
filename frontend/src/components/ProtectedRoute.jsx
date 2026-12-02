import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';

const ProtectedRoute = ({
  requireAuth = true,
  allowedRoles = [],
  allowPasswordChange = false,
}) => {
  const { user } = useSelector((state) => state.auth);
  const homePath = user?.role === 'admin' ? '/admin' : '/gacha';

  if (!requireAuth) {
    if (user) {
      return <Navigate to={user.must_change_password ? '/change-password' : homePath} replace />;
    }
    return <Outlet />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.must_change_password && !allowPasswordChange) {
    return <Navigate to="/change-password" replace />;
  }

  if (allowPasswordChange && !user.must_change_password) {
    return <Navigate to={homePath} replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to={homePath} replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
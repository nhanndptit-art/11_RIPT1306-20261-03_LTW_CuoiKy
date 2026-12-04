import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { authFetch } from '../utils/apiClient.js';
import './AdminDashboardPage.css';

const AdminDashboardPage = () => {
  const { user } = useSelector((state) => state.auth);
  const { pathname } = useLocation();
  const [dashboard, setDashboard] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState('');
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState('');
  const [filterDraft, setFilterDraft] = useState({ search: '', role: 'all', status: 'all' });
  const [filters, setFilters] = useState({ search: '', role: 'all', status: 'all' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 10, total: 0, totalPages: 1 });

  useEffect(() => {
    let isMounted = true;

    const loadDashboard = async () => {
      setDashboardLoading(true);
      setDashboardError('');

      try {
        const data = await authFetch('/admin/dashboard');
        if (isMounted) setDashboard(data);
      } catch (error) {
        if (isMounted) setDashboardError(error.message || 'Không thể tải dữ liệu quản trị.');
      } finally {
        if (isMounted) setDashboardLoading(false);
      }
    };

    loadDashboard();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadUsers = async () => {
      setUsersLoading(true);
      setUsersError('');
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        search: filters.search,
        role: filters.role,
        status: filters.status,
        lockState: 'all',
      });

      try {
        const data = await authFetch(`/admin/users?${params.toString()}`);
        if (!isMounted) return;
        setUsers(data.users);
        setPagination(data.pagination);
        if (data.pagination.page !== page) setPage(data.pagination.page);
      } catch (error) {
        if (isMounted) setUsersError(error.message || 'Không thể tải danh sách tài khoản.');
      } finally {
        if (isMounted) setUsersLoading(false);
      }
    };

    loadUsers();
    return () => {
      isMounted = false;
    };
  }, [filters, page, pageSize]);

  const handleFilterChange = (event) => {
    const { name, value } = event.target;
    setFilterDraft((previous) => ({ ...previous, [name]: value }));
  };

  const handleFilterSubmit = (event) => {
    event.preventDefault();
    setPage(1);
    setFilters({ ...filterDraft });
  };

  const handlePageSizeChange = (event) => {
    setPageSize(Number(event.target.value));
    setPage(1);
  };

  const summary = dashboard?.summary;

  return (
    <section style={{ maxWidth: '1100px', margin: '0 auto', padding: '2rem 1rem' }}>
      {/* Header khu vực Admin */}
      <div
        style={{
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-dim)',
          borderLeft: '4px solid var(--accent-secondary)',
          padding: '1.5rem 2rem',
          marginBottom: '1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.8rem',
              color: 'var(--accent-secondary)',
              marginBottom: '0.3rem',
            }}
          >
            ROOT_TERMINAL // PATH: {pathname}
          </div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '1.8rem', color: 'var(--text-primary)' }}>
            BẢNG ĐIỀU KHIỂN QUẢN TRỊ HỆ THỐNG
          </h1>
        </div>
        <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          OPERATOR:  <strong style={{ color: 'var(--accent-secondary)' }}>   @{user?.username}</strong>
        </div>
      </div>

      {/* 3 thẻ thống kê nhanh */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '1rem',
          marginBottom: '2rem',
        }}
      >
        <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-dim)', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
            TỔNG TÀI KHOẢN
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--accent-cyber)' }}>
            {dashboardLoading ? '...' : Number(summary?.total_users || 0).toLocaleString()}
          </div>
        </div>
        <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-dim)', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
            TÀI KHOẢN ADMIN
          </div>
          <div style={{ fontSize: '1.3rem', fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--accent-primary)', marginTop: '0.4rem' }}>
            {dashboardLoading ? '...' : Number(summary?.admin_count || 0).toLocaleString()}
          </div>
        </div>
        <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-dim)', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
            TÀI KHOẢN ĐANG HOẠT ĐỘNG
          </div>
          <div style={{ fontSize: '1.1rem', fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)', marginTop: '0.5rem' }}>
            {dashboardLoading ? '...' : Number(summary?.active_users || 0).toLocaleString()}
          </div>
        </div>
      </div>

      {/* Bảng danh sách tài khoản phân quyền */}
      <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-dim)', padding: '1.5rem', overflowX: 'auto' }}>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', color: 'var(--text-primary)', marginBottom: '1rem' }}>
          // DANH SÁCH TÀI KHOẢN & PHÂN QUYỀN
        </h2>
        {dashboardError && (
          <p role="alert" style={{ color: 'var(--accent-secondary)', marginBottom: '1rem' }}>
            {dashboardError}
          </p>
        )}
        <form className="admin-dashboard-filters" onSubmit={handleFilterSubmit}>
          <label>
            <span>Tìm tài khoản</span>
            <input
              type="search"
              name="search"
              value={filterDraft.search}
              onChange={handleFilterChange}
              placeholder="Username hoặc email"
            />
          </label>
          <label>
            <span>Role</span>
            <select name="role" value={filterDraft.role} onChange={handleFilterChange}>
              <option value="all">Tất cả</option>
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <label>
            <span>Trạng thái</span>
            <select name="status" value={filterDraft.status} onChange={handleFilterChange}>
              <option value="all">Tất cả</option>
              <option value="active">Hoạt động</option>
              <option value="disabled">Vô hiệu hóa</option>
            </select>
          </label>
          <button type="submit">LỌC TÀI KHOẢN</button>
        </form>
        {usersError && (
          <p role="alert" style={{ color: 'var(--accent-secondary)', marginBottom: '1rem' }}>
            {usersError}
          </p>
        )}
        <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'var(--font-mono)', fontSize: '0.9rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-dim)', color: 'var(--text-secondary)', textAlign: 'left' }}>
              <th style={{ padding: '0.75rem' }}>ID</th>
              <th style={{ padding: '0.75rem' }}>USERNAME</th>
              <th style={{ padding: '0.75rem' }}>EMAIL</th>
              <th style={{ padding: '0.75rem' }}>ROLE</th>
              <th style={{ padding: '0.75rem' }}>TRẠNG THÁI</th>
              <th style={{ padding: '0.75rem' }}>GEMS</th>
              <th style={{ padding: '0.75rem' }}>PITY</th>
            </tr>
          </thead>
          <tbody>
            {usersLoading && (
              <tr>
                <td colSpan="7" style={{ padding: '1rem', color: 'var(--text-secondary)' }}>
                  ĐANG TẢI DỮ LIỆU TÀI KHOẢN...
                </td>
              </tr>
            )}
            {!usersLoading && !usersError && users.length === 0 && (
              <tr>
                <td colSpan="7" style={{ padding: '1rem', color: 'var(--text-secondary)' }}>
                  KHÔNG TÌM THẤY TÀI KHOẢN PHÙ HỢP.
                </td>
              </tr>
            )}
            {!usersLoading && users.map((u) => (
              <tr key={u.id} style={{ borderBottom: '1px solid var(--border-dim)', color: 'var(--text-primary)' }}>
                <td style={{ padding: '0.75rem' }}>#{u.id}</td>
                <td style={{ padding: '0.75rem' }}>@{u.username}</td>
                <td style={{ padding: '0.75rem' }}>{u.email || '—'}</td>
                <td style={{ padding: '0.75rem' }}>
                  <span
                    style={{
                      padding: '2px 8px',
                      background: u.role === 'admin' ? 'var(--accent-secondary)' : 'var(--bg-surface)',
                      color: u.role === 'admin' ? '#fff' : 'var(--accent-cyber)',
                      border: '1px solid var(--border-dim)',
                    }}
                  >
                    {u.role.toUpperCase()}
                  </span>
                </td>
                <td style={{ padding: '0.75rem' }}>{u.status.toUpperCase()}</td>
                <td style={{ padding: '0.75rem', color: 'var(--accent-primary)' }}>{u.gems.toLocaleString()}</td>
                <td style={{ padding: '0.75rem' }}>{u.pity_count}/90</td>
              </tr>
            ))}
          </tbody>
        </table>
        <footer className="admin-dashboard-pagination">
          <label>
            <span>Số dòng</span>
            <select value={pageSize} onChange={handlePageSizeChange}>
              <option value="10">10</option>
              <option value="25">25</option>
              <option value="50">50</option>
            </select>
          </label>
          <span>
            Trang {pagination.page} / {pagination.totalPages} · {pagination.total.toLocaleString('vi-VN')} tài khoản
          </span>
          <div>
            <button
              type="button"
              disabled={usersLoading || page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              TRƯỚC
            </button>
            <button
              type="button"
              disabled={usersLoading || page >= pagination.totalPages}
              onClick={() => setPage((current) => current + 1)}
            >
              TIẾP
            </button>
          </div>
        </footer>
      </div>
    </section>
  );
};

export default AdminDashboardPage;
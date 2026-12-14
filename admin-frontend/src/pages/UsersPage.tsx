import React, { useMemo, useState } from 'react';
import type {
  AdminUserRecord,
  AuthRole,
  UserAccountStatus,
} from '../types/admin';

interface UsersPageProps {
  currentAdminEmail: string;
  users: AdminUserRecord[];
  onChangeUserRole: (
    userId: string,
    newRole: AuthRole,
    reason: string
  ) => { ok: boolean; error?: string };
  onChangeUserStatus: (
    userId: string,
    newStatus: UserAccountStatus,
    reason: string
  ) => { ok: boolean; error?: string };
  onForceLogoutAll: (userId: string, reason: string) => void;
}

const ROLE_LABELS: Record<AuthRole, string> = {
  ROLE_LEARNER: 'Người học (LEARNER)',
  ROLE_RECRUITER: 'Tuyển dụng (RECRUITER)',
  ROLE_ADMIN: 'Quản trị (ADMIN)',
};

const STATUS_LABELS: Record<UserAccountStatus, string> = {
  ACTIVE: 'Hoạt động',
  LOCKED: 'Tạm khóa',
  DISABLED: 'Vô hiệu hóa',
};

export function UsersPage({
  currentAdminEmail,
  users,
  onChangeUserRole,
  onChangeUserStatus,
  onForceLogoutAll,
}: UsersPageProps) {
  const [search, setSearch] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | AuthRole>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | UserAccountStatus>('ALL');

  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [draftRole, setDraftRole] = useState<AuthRole>('ROLE_LEARNER');
  const [draftStatus, setDraftStatus] = useState<UserAccountStatus>('ACTIVE');
  const [reasonInput, setReasonInput] = useState<string>('');
  const [guardError, setGuardError] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (statusFilter !== 'ALL' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        u.fullName.toLowerCase().includes(q) ||
        (u.companyName || '').toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter, statusFilter]);

  const editingUser = useMemo(
    () => users.find((u) => u.id === editingUserId) || null,
    [users, editingUserId]
  );

  function openEditDrawer(target: AdminUserRecord) {
    setEditingUserId(target.id);
    setDraftRole(target.role);
    setDraftStatus(target.status);
    setReasonInput('');
    setGuardError(null);
  }

  function handleSaveAction(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setGuardError(null);

    const reason = reasonInput.trim();
    if (reason.length < 5) {
      setGuardError('Vui lòng nhập lý do thao tác (tối thiểu 5 ký tự) để ghi Nhật ký Kiểm toán.');
      return;
    }

    if (draftRole !== editingUser.role) {
      const roleRes = onChangeUserRole(editingUser.id, draftRole, reason);
      if (!roleRes.ok) {
        setGuardError(roleRes.error || 'Không thể thay đổi vai trò.');
        return;
      }
    }

    if (draftStatus !== editingUser.status) {
      const statusRes = onChangeUserStatus(editingUser.id, draftStatus, reason);
      if (!statusRes.ok) {
        setGuardError(statusRes.error || 'Không thể thay đổi trạng thái.');
        return;
      }
    }

    setEditingUserId(null);
    setReasonInput('');
  }

  return (
    <div className="admin-section-stack">
      <div className="toolbar-row">
        <input
          type="search"
          className="toolbar-search"
          placeholder="Tìm theo email, họ tên hoặc doanh nghiệp..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="toolbar-select"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'ALL' | AuthRole)}
          aria-label="Lọc theo vai trò"
        >
          <option value="ALL">Tất cả vai trò</option>
          <option value="ROLE_ADMIN">ROLE_ADMIN</option>
          <option value="ROLE_RECRUITER">ROLE_RECRUITER</option>
          <option value="ROLE_LEARNER">ROLE_LEARNER</option>
        </select>
        <select
          className="toolbar-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | UserAccountStatus)}
          aria-label="Lọc theo trạng thái"
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="ACTIVE">Hoạt động (ACTIVE)</option>
          <option value="LOCKED">Tạm khóa (LOCKED)</option>
          <option value="DISABLED">Vô hiệu hóa (DISABLED)</option>
        </select>
      </div>

      <div className="inline-alert is-info">
        Quy tắc bảo vệ hệ thống (FR-26): Không thể tự hạ quyền hoặc khóa chính mình (
        <strong>{currentAdminEmail}</strong>), và luôn phải giữ ít nhất 1 tài khoản{' '}
        <code>ROLE_ADMIN</code> đang hoạt động.
      </div>

      <div className={editingUser ? 'split-with-drawer' : ''}>
        <section className="panel-card table-card">
          <div className="table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Người dùng</th>
                  <th>Vai trò</th>
                  <th>Trạng thái</th>
                  <th>Đăng nhập & Phiên</th>
                  <th>Mục tiêu / Ghi chú</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => {
                  const isSelf = u.email.toLowerCase() === currentAdminEmail.toLowerCase();
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="cell-primary">
                          {u.fullName} {isSelf ? '(Bạn)' : ''}
                        </div>
                        <div className="cell-secondary mono-text">{u.email}</div>
                        <div className="cell-secondary">
                          {u.providers.join(' + ')}
                          {u.companyName ? ` · ${u.companyName}` : ''}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge-pill ${
                            u.role === 'ROLE_ADMIN'
                              ? 'is-accent'
                              : u.role === 'ROLE_RECRUITER'
                                ? 'is-info'
                                : 'is-neutral'
                          }`}
                        >
                          {ROLE_LABELS[u.role]}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`badge-pill ${
                            u.status === 'ACTIVE'
                              ? 'is-success'
                              : u.status === 'LOCKED'
                                ? 'is-warning'
                                : 'is-danger'
                          }`}
                        >
                          {STATUS_LABELS[u.status]}
                        </span>
                        {u.failedLoginAttempts > 0 && (
                          <div className="cell-secondary">
                            Sai mật khẩu: {u.failedLoginAttempts} lần
                          </div>
                        )}
                      </td>
                      <td className="tabular-cell">
                        <div>{u.activeSessions} phiên đang mở</div>
                        <div className="cell-secondary">{u.lastLoginAt}</div>
                      </td>
                      <td>
                        <div className="cell-secondary">{u.onboardingSummary}</div>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn-secondary-sm"
                            onClick={() => openEditDrawer(u)}
                          >
                            Phân quyền / Khóa
                          </button>
                          <button
                            type="button"
                            className="btn-ghost-sm"
                            disabled={u.activeSessions === 0}
                            onClick={() =>
                              onForceLogoutAll(
                                u.id,
                                `Thu hồi ${u.activeSessions} phiên refresh token từ Admin Console.`
                              )
                            }
                          >
                            Ép đăng xuất
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="empty-table-cell">
                      Không có tài khoản nào khớp bộ lọc hiện tại.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {editingUser && (
          <aside className="panel-card drawer-card">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Cập nhật quyền & trạng thái</h2>
                <p className="panel-subtitle mono-text">{editingUser.email}</p>
              </div>
              <button
                type="button"
                className="btn-ghost-sm"
                onClick={() => setEditingUserId(null)}
              >
                Đóng
              </button>
            </div>

            <form className="drawer-form" onSubmit={handleSaveAction}>
              {guardError && <div className="inline-alert is-danger">{guardError}</div>}

              <div className="field-group">
                <label htmlFor="edit-user-role" className="field-label">
                  Vai trò RBAC
                </label>
                <select
                  id="edit-user-role"
                  className="field-input"
                  value={draftRole}
                  onChange={(e) => setDraftRole(e.target.value as AuthRole)}
                >
                  <option value="ROLE_LEARNER">ROLE_LEARNER (Người học / Ứng viên)</option>
                  <option value="ROLE_RECRUITER">ROLE_RECRUITER (Nhà tuyển dụng)</option>
                  <option value="ROLE_ADMIN">ROLE_ADMIN (Quản trị viên)</option>
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="edit-user-status" className="field-label">
                  Trạng thái tài khoản
                </label>
                <select
                  id="edit-user-status"
                  className="field-input"
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value as UserAccountStatus)}
                >
                  <option value="ACTIVE">ACTIVE (Cho phép đăng nhập)</option>
                  <option value="LOCKED">LOCKED (Tạm khóa bảo mật)</option>
                  <option value="DISABLED">DISABLED (Ngưng hoạt động vĩnh viễn)</option>
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="edit-user-reason" className="field-label">
                  Lý do bắt buộc (ghi Audit Log)
                </label>
                <textarea
                  id="edit-user-reason"
                  className="field-textarea"
                  rows={3}
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  placeholder="Ví dụ: Xác minh danh tính xong, mở khóa tài khoản cho người học."
                />
              </div>

              <div className="drawer-actions">
                <button type="submit" className="btn-primary">
                  Lưu thay đổi & Ghi Audit Log
                </button>
              </div>
            </form>
          </aside>
        )}
      </div>
    </div>
  );
}

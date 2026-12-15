import React, { useMemo, useState } from 'react';
import type { AdminAuditLogRecord } from '../types/admin';

interface AuditLogsPageProps {
  logs: AdminAuditLogRecord[];
  kbSyncCount: number;
  adminManagedCount: number;
  onSimulateKbSync: () => { updatedCount: number; skippedCount: number };
}

export function AuditLogsPage({
  logs,
  kbSyncCount,
  adminManagedCount,
  onSimulateKbSync,
}: AuditLogsPageProps) {
  const [search, setSearch] = useState<string>('');
  const [targetFilter, setTargetFilter] = useState<string>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(logs[0]?.id || null);
  const [syncReport, setSyncReport] = useState<string | null>(null);

  const visibleLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (targetFilter !== 'ALL' && log.targetType !== targetFilter) return false;
      if (!q) return true;
      return (
        log.action.toLowerCase().includes(q) ||
        log.targetLabel.toLowerCase().includes(q) ||
        log.actorEmail.toLowerCase().includes(q) ||
        log.reason.toLowerCase().includes(q)
      );
    });
  }, [logs, search, targetFilter]);

  function handleRunSimulatedSync() {
    const result = onSimulateKbSync();
    setSyncReport(
      `Đã đồng bộ ${result.updatedCount} bài từ Knowledge Base và giữ nguyên ${result.skippedCount} bài đã chỉnh sửa trên CMS.`
    );
  }

  return (
    <div className="admin-section-stack">
      <section className="panel-card kb-sync-banner">
        <div>
          <h2 className="panel-title">Đồng bộ Học liệu Knowledge Base</h2>
          <p className="panel-subtitle">
            Hiện có <strong>{kbSyncCount}</strong> bài đồng bộ tự động và{' '}
            <strong>{adminManagedCount}</strong> bài đã chỉnh sửa trên CMS (không bị ghi đè khi
            đồng bộ).
          </p>
        </div>
        <button type="button" className="btn-primary-sm" onClick={handleRunSimulatedSync}>
          Đồng bộ Knowledge Base
        </button>
      </section>

      {syncReport && <div className="inline-alert is-success">{syncReport}</div>}

      <div className="toolbar-row">
        <input
          type="search"
          className="toolbar-search"
          placeholder="Tìm theo action, đối tượng, Admin thực hiện hoặc lý do..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="toolbar-select"
          value={targetFilter}
          onChange={(e) => setTargetFilter(e.target.value)}
          aria-label="Lọc theo loại đối tượng"
        >
          <option value="ALL">Tất cả đối tượng</option>
          <option value="USER">Tài khoản</option>
          <option value="COMPANY">Doanh nghiệp</option>
          <option value="HIRING_PROFILE">Tiêu chí tuyển dụng</option>
          <option value="COURSE">Khóa ôn tập</option>
          <option value="LESSON">Bài học</option>
          <option value="KNOWLEDGE_SYNC">Đồng bộ học liệu</option>
        </select>
      </div>

      <section className="panel-card table-card">
        <div className="table-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Hành động</th>
                <th>Đối tượng</th>
                <th>Người thực hiện</th>
                <th>Lý do & Snapshot</th>
              </tr>
            </thead>
            <tbody>
              {visibleLogs.map((log) => {
                const isExpanded = expandedId === log.id;
                return (
                  <React.Fragment key={log.id}>
                    <tr>
                      <td className="tabular-cell">{log.createdAt}</td>
                      <td>
                        <span className="mono-code">{log.action}</span>
                      </td>
                      <td>
                        <div className="cell-primary">{log.targetLabel}</div>
                        <div className="cell-secondary">{log.targetType}</div>
                      </td>
                      <td>
                        <div className="cell-primary">{log.actorName}</div>
                        <div className="cell-secondary mono-text">{log.actorEmail}</div>
                      </td>
                      <td>
                        <div className="audit-reason-cell">
                          <span>{log.reason}</span>
                          <button
                            type="button"
                            className="btn-ghost-sm"
                            onClick={() => setExpandedId(isExpanded ? null : log.id)}
                          >
                            {isExpanded ? 'Ẩn Snapshot' : 'Xem Snapshot'}
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="snapshot-detail-row">
                        <td colSpan={5}>
                          <div className="snapshot-grid">
                            <div className="snapshot-box">
                              <div className="snapshot-title">Before Snapshot</div>
                              <pre className="snapshot-pre">
                                {JSON.stringify(log.beforeSnapshot, null, 2)}
                              </pre>
                            </div>
                            <div className="snapshot-box">
                              <div className="snapshot-title">After Snapshot</div>
                              <pre className="snapshot-pre">
                                {JSON.stringify(log.afterSnapshot, null, 2)}
                              </pre>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatNotificationTime,
  getNotificationStorageKey,
  isRecentNotification,
  loadDemoNotifications,
  resetDemoNotifications,
  saveDemoNotifications,
  type DemoNotification,
  type NotificationCategory,
  type NotificationPortalRole,
} from '../../data/notificationsDemo';
import type { AuthUser } from '../../types/auth';
import './notificationMenu.css';

interface NotificationBellMenuProps {
  user: AuthUser | null;
  role: NotificationPortalRole;
  onNavigate: (targetView: string) => void;
}

type FilterTab = 'all' | 'unread';

function CategoryBadgeIcon({ category }: { category: NotificationCategory }) {
  switch (category) {
    case 'COMMENT_REPLY':
      return (
        <span className="notif-cat-badge cat-comment" aria-hidden="true">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        </span>
      );
    case 'POST_REACTION':
      return (
        <span className="notif-cat-badge cat-reaction" aria-hidden="true">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
            <path d="M19.5 12.57 12 20l-7.5-7.43a5 5 0 0 1 7.07-7.07L12 5.93l.43-.43a5 5 0 0 1 7.07 7.07Z" />
          </svg>
        </span>
      );
    case 'STUDY_REMINDER':
      return (
        <span className="notif-cat-badge cat-reminder" aria-hidden="true">
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          >
            <circle cx="12" cy="12" r="9" />
            <polyline points="12 7 12 12 15.5 14" />
          </svg>
        </span>
      );
    case 'LAB_RESULT':
      return (
        <span className="notif-cat-badge cat-lab" aria-hidden="true">
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </span>
      );
    case 'SYSTEM':
      return (
        <span className="notif-cat-badge cat-system" aria-hidden="true">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
        </span>
      );
  }
}

export function NotificationBellMenu({
  user,
  role,
  onNavigate,
}: NotificationBellMenuProps) {
  const storageKey = useMemo(() => getNotificationStorageKey(user, role), [user, role]);
  const [items, setItems] = useState<DemoNotification[]>(() =>
    loadDemoNotifications(storageKey, role)
  );
  const [open, setOpen] = useState<boolean>(false);
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [optionsOpen, setOptionsOpen] = useState<boolean>(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setItems(loadDemoNotifications(storageKey, role));
  }, [storageKey, role]);

  useEffect(() => {
    if (!open) {
      setOptionsOpen(false);
      return;
    }

    function handleMouseDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  function updateItems(updater: (prev: DemoNotification[]) => DemoNotification[]) {
    setItems((prev) => {
      const next = updater(prev);
      saveDemoNotifications(storageKey, next);
      return next;
    });
  }

  const unreadCount = useMemo(() => items.filter((n) => !n.read).length, [items]);
  const readCount = items.length - unreadCount;

  const filteredItems = useMemo(
    () => (filterTab === 'unread' ? items.filter((n) => !n.read) : items),
    [items, filterTab]
  );

  const recentItems = useMemo(
    () => filteredItems.filter((n) => isRecentNotification(n)),
    [filteredItems]
  );

  const earlierItems = useMemo(
    () => filteredItems.filter((n) => !isRecentNotification(n)),
    [filteredItems]
  );

  function handleMarkAllRead() {
    updateItems((prev) => prev.map((n) => (n.read ? n : { ...n, read: true })));
    setOptionsOpen(false);
  }

  function handleClearRead() {
    updateItems((prev) => prev.filter((n) => !n.read));
    setOptionsOpen(false);
  }

  function handleResetDemo() {
    const next = resetDemoNotifications(storageKey, role);
    setItems(next);
    setOptionsOpen(false);
  }

  function handleClickRow(item: DemoNotification) {
    if (!item.read) {
      updateItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
      );
    }
    setOpen(false);
    onNavigate(item.targetView);
  }

  function handleToggleRead(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    updateItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: !n.read } : n))
    );
  }

  function handleRemoveItem(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    updateItems((prev) => prev.filter((n) => n.id !== id));
  }

  function renderRow(item: DemoNotification) {
    return (
      <div key={item.id} className="notif-row-wrap">
        <button
          type="button"
          className={`notif-row-btn ${item.read ? '' : 'is-unread'}`}
          onClick={() => handleClickRow(item)}
        >
          <div className="notif-avatar-wrap">
            <span className={`notif-avatar tone-${item.actorTone}`} aria-hidden="true">
              {item.actorInitials}
            </span>
            <CategoryBadgeIcon category={item.category} />
          </div>

          <div className="notif-content">
            <p className="notif-text">
              <strong>{item.actorName}</strong> {item.actionText}{' '}
              <strong>{item.highlightText}</strong>
            </p>
            {item.previewText && <p className="notif-preview">{item.previewText}</p>}
            <span className={`notif-time ${item.read ? '' : 'is-unread'}`}>
              {formatNotificationTime(item.createdAt)}
            </span>
          </div>
        </button>

        <div className="notif-status-col">
          {!item.read && <span className="notif-unread-dot" aria-label="Chưa đọc" />}
          <div className="notif-row-actions">
            <button
              type="button"
              className="notif-mini-btn"
              title={item.read ? 'Đánh dấu chưa đọc' : 'Đánh dấu đã đọc'}
              aria-label={item.read ? 'Đánh dấu chưa đọc' : 'Đánh dấu đã đọc'}
              onClick={(e) => handleToggleRead(e, item.id)}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {item.read ? (
                  <circle cx="12" cy="12" r="5" fill="currentColor" />
                ) : (
                  <polyline points="20 6 9 17 4 12" />
                )}
              </svg>
            </button>
            <button
              type="button"
              className="notif-mini-btn is-danger"
              title="Gỡ thông báo"
              aria-label="Gỡ thông báo"
              onClick={(e) => handleRemoveItem(e, item.id)}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="notif-menu-root" ref={rootRef}>
      <button
        type="button"
        className={`notif-trigger-btn ${open ? 'is-open' : ''}`}
        aria-label={
          unreadCount > 0
            ? `Thông báo, ${unreadCount} chưa đọc`
            : 'Thông báo'
        }
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        title="Thông báo"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill={open ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="notif-badge" aria-hidden="true">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="notif-panel" role="dialog" aria-label="Trung tâm thông báo">
          <div className="notif-header">
            <h2 className="notif-title">Thông báo</h2>
            <button
              type="button"
              className={`notif-more-btn ${optionsOpen ? 'is-active' : ''}`}
              aria-label="Tùy chọn thông báo"
              aria-expanded={optionsOpen}
              onClick={() => setOptionsOpen((prev) => !prev)}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="5" cy="12" r="2" />
                <circle cx="12" cy="12" r="2" />
                <circle cx="19" cy="12" r="2" />
              </svg>
            </button>

            {optionsOpen && (
              <div className="notif-options-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className="notif-option-item"
                  disabled={unreadCount === 0}
                  onClick={handleMarkAllRead}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>Đánh dấu tất cả đã đọc</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="notif-option-item"
                  disabled={readCount === 0}
                  onClick={handleClearRead}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  </svg>
                  <span>Xóa thông báo đã đọc</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="notif-option-item"
                  onClick={handleResetDemo}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                    <polyline points="3 3 3 8 8 8" />
                  </svg>
                  <span>Khôi phục dữ liệu mẫu</span>
                </button>
              </div>
            )}
          </div>

          <div className="notif-filters" role="tablist" aria-label="Lọc thông báo">
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'all'}
              className={`notif-filter-pill ${filterTab === 'all' ? 'is-active' : ''}`}
              onClick={() => setFilterTab('all')}
            >
              Tất cả
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'unread'}
              className={`notif-filter-pill ${filterTab === 'unread' ? 'is-active' : ''}`}
              onClick={() => setFilterTab('unread')}
            >
              Chưa đọc{unreadCount > 0 ? ` (${unreadCount})` : ''}
            </button>
          </div>

          <div className="notif-scroll-area">
            {filteredItems.length === 0 ? (
              <div className="notif-empty">
                <svg
                  width="32"
                  height="32"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                <span>
                  {filterTab === 'unread'
                    ? 'Bạn đã xem hết tất cả thông báo.'
                    : 'Chưa có thông báo nào.'}
                </span>
              </div>
            ) : (
              <>
                {recentItems.length > 0 && (
                  <section className="notif-section" aria-label="Thông báo mới">
                    <div className="notif-section-head">
                      <span className="notif-section-label">Mới</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          className="notif-mark-all-link"
                          onClick={handleMarkAllRead}
                        >
                          Đánh dấu tất cả đã đọc
                        </button>
                      )}
                    </div>
                    {recentItems.map(renderRow)}
                  </section>
                )}

                {earlierItems.length > 0 && (
                  <section className="notif-section" aria-label="Thông báo trước đó">
                    <div className="notif-section-head">
                      <span className="notif-section-label">Trước đó</span>
                    </div>
                    {earlierItems.map(renderRow)}
                  </section>
                )}
              </>
            )}
          </div>

          <div className="notif-footer-note">
            <span>Dữ liệu thông báo mẫu lưu trên trình duyệt</span>
            <span>{items.length} mục</span>
          </div>
        </div>
      )}
    </div>
  );
}

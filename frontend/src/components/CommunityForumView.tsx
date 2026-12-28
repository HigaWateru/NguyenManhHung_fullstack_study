import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CODE_LANGUAGE_OPTIONS,
  FORUM_CATEGORY_OPTIONS,
  FORUM_POST_CATEGORIES,
  FORUM_STORAGE_KEY,
  extractTrendingTags,
  formatForumTime,
  getAuthorRoleLabel,
  getCategoryLabel,
  loadForumPosts,
  resetForumPosts,
  saveForumPosts,
  type ForumAuthorRole,
  type ForumCategory,
  type ForumComment,
  type ForumPost,
  type ForumPostCategory,
} from '../data/communityForumDemo';
import type { AuthUser } from '../types/auth';
import { highlightCodeToHtml } from '../utils/syntaxHighlighter';
import './communityForum.css';

interface CommunityForumViewProps {
  user: AuthUser | null;
  viewerRole: ForumAuthorRole;
  embedded?: boolean;
  onNotify?: (message: string) => void;
}

type SortMode = 'newest' | 'popular' | 'discussed';
type RailActivityTab = 'authored' | 'saved';

function getInitials(name: string, anonymous?: boolean): string {
  if (anonymous) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

function getCodeFilename(lang?: string | null): string {
  switch ((lang || '').toLowerCase()) {
    case 'java':
      return 'Snippet.java';
    case 'typescript':
      return 'snippet.ts';
    case 'sql':
      return 'query.sql';
    case 'yaml':
      return 'config.yml';
    case 'bash':
      return 'script.sh';
    default:
      return 'snippet.txt';
  }
}

function svgProps(size = 15) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'forum-icon-inline',
    'aria-hidden': true as const,
  };
}

function ForumIcon({ size = 22 }: { size?: number }) {
  return (
    <svg {...svgProps(size)}>
      <path d="M17 8h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-2v4l-4-4H9a2 2 0 0 1-1.4-.6" />
      <path d="M15 4H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2v4l4-4h4a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg {...svgProps(14)}>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

function DatabaseIcon() {
  return (
    <svg {...svgProps(14)}>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
      <path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="forum-search-icon"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <line x1="20" y1="20" x2="16.2" y2="16.2" />
    </svg>
  );
}

function SortIcon() {
  return (
    <svg {...svgProps(14)}>
      <path d="m3 16 4 4 4-4" />
      <path d="M7 20V4" />
      <path d="m21 8-4-4-4 4" />
      <path d="M17 4v16" />
    </svg>
  );
}

function HashIcon() {
  return (
    <svg {...svgProps(13)}>
      <line x1="4" y1="9" x2="20" y2="9" />
      <line x1="4" y1="15" x2="20" y2="15" />
      <line x1="10" y1="3" x2="8" y2="21" />
      <line x1="16" y1="3" x2="14" y2="21" />
    </svg>
  );
}

function PenIcon() {
  return (
    <svg {...svgProps(15)}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function CodeIcon() {
  return (
    <svg {...svgProps(15)}>
      <polyline points="16 18 22 12 16 6" />
      <polyline points="8 6 2 12 8 18" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg {...svgProps(14)}>
      <path d="M17.94 17.94A10.9 10.9 0 0 1 12 20c-7 0-10-8-10-8a18.5 18.5 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A10.8 10.8 0 0 1 12 4c7 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg {...svgProps(14)}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg {...svgProps(14)}>
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg {...svgProps(14)}>
      <path d="M12 17v5" />
      <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg {...svgProps(13)}>
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15 14" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg {...svgProps(14)}>
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg {...svgProps(14)}>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function HeartIcon({ filled = false, size = 15 }: { filled?: boolean; size?: number }) {
  return (
    <svg
      {...svgProps(size)}
      fill={filled ? 'currentColor' : 'none'}
    >
      <path d="M19.5 12.57 12 20l-7.5-7.43a5 5 0 0 1 7.07-7.07L12 5.93l.43-.43a5 5 0 0 1 7.07 7.07Z" />
    </svg>
  );
}

function CommentIcon({ size = 15 }: { size?: number }) {
  return (
    <svg {...svgProps(size)}>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function BookmarkIcon({ filled = false, size = 15 }: { filled?: boolean; size?: number }) {
  return (
    <svg
      {...svgProps(size)}
      fill={filled ? 'currentColor' : 'none'}
    >
      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg {...svgProps(14)}>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}

function ReplyIcon() {
  return (
    <svg {...svgProps(13)}>
      <polyline points="9 17 4 12 9 7" />
      <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
    </svg>
  );
}

function TrendingIcon() {
  return (
    <svg {...svgProps(16)}>
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 7 22 7 22 13" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg {...svgProps(16)}>
      <path d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function FileTextIcon({ size = 15 }: { size?: number }) {
  return (
    <svg {...svgProps(size)}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  );
}

function ActivityIcon() {
  return (
    <svg {...svgProps(16)}>
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}

function CategoryIcon({ category }: { category: ForumCategory }) {
  switch (category) {
    case 'ALL':
      return (
        <svg {...svgProps(14)}>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </svg>
      );
    case 'QA':
      return (
        <svg {...svgProps(14)}>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      );
    case 'INTERVIEW':
      return (
        <svg {...svgProps(14)}>
          <rect x="3" y="7" width="18" height="13" rx="2" />
          <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </svg>
      );
    case 'KNOWLEDGE':
      return (
        <svg {...svgProps(14)}>
          <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
          <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
        </svg>
      );
    case 'SYSTEM_DESIGN':
      return (
        <svg {...svgProps(14)}>
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 17 12 22 22 17" />
          <polyline points="2 12 12 17 22 12" />
        </svg>
      );
    case 'CAREER':
      return (
        <svg {...svgProps(14)}>
          <path d="M12 2l3 7h7l-5.5 4.2L18.5 21 12 16.5 5.5 21l2-7.8L2 9h7l3-7z" />
        </svg>
      );
    case 'SAVED':
      return <BookmarkIcon size={14} />;
  }
}

export function CommunityForumView({
  user,
  viewerRole,
  embedded = false,
  onNotify,
}: CommunityForumViewProps) {
  const [posts, setPosts] = useState<ForumPost[]>(() => loadForumPosts());
  const [activeCategory, setActiveCategory] = useState<ForumCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [railActivityTab, setRailActivityTab] = useState<RailActivityTab>('authored');
  const [copiedPostId, setCopiedPostId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  // Composer state
  const [composerOpen, setComposerOpen] = useState<boolean>(false);
  const [draftCategory, setDraftCategory] = useState<ForumPostCategory>('QA');
  const [draftTitle, setDraftTitle] = useState<string>('');
  const [draftContent, setDraftContent] = useState<string>('');
  const [showCodeEditor, setShowCodeEditor] = useState<boolean>(false);
  const [draftCodeLang, setDraftCodeLang] = useState<string>('java');
  const [draftCode, setDraftCode] = useState<string>('');
  const [draftTags, setDraftTags] = useState<string>('');
  const [draftAnonymous, setDraftAnonymous] = useState<boolean>(false);
  const [composerError, setComposerError] = useState<string | null>(null);

  // Comment & reply state
  const [expandedPosts, setExpandedPosts] = useState<Record<string, boolean>>({
    'post-gw-jwt-rs256': true,
    'post-jpa-n-plus-1': true,
  });
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [replyTarget, setReplyTarget] = useState<{
    postId: string;
    commentId: string;
    authorName: string;
  } | null>(null);
  const [replyDraft, setReplyDraft] = useState<string>('');

  const actorEmail = user?.email || 'guest@fullstack.local';
  const actorName = user?.fullName || 'Khách trải nghiệm';
  const actorCompany = viewerRole === 'RECRUITER' ? user?.companyName || 'VietFin Tech' : null;
  const isAdmin = viewerRole === 'ADMIN';

  function updatePosts(updater: (prev: ForumPost[]) => ForumPost[]) {
    setPosts((prev) => {
      const next = updater(prev);
      saveForumPosts(next);
      return next;
    });
  }

  useEffect(() => {
    function handleStorage(e: StorageEvent) {
      if (e.key === FORUM_STORAGE_KEY) {
        setPosts(loadForumPosts());
      }
    }
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const notify = (msg: string) => {
    if (onNotify) onNotify(msg);
  };

  const trendingTags = useMemo(() => extractTrendingTags(posts, 8), [posts]);

  const visiblePosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = posts.filter((post) => {
      if (post.hidden && !isAdmin) return false;
      if (activeCategory === 'SAVED') {
        if (!post.bookmarkedBy.includes(actorEmail)) return false;
      } else if (activeCategory !== 'ALL' && post.category !== activeCategory) {
        return false;
      }
      if (selectedTag && !post.tags.some((t) => t.toLowerCase() === selectedTag)) {
        return false;
      }
      if (q) {
        const haystack = [
          post.title,
          post.content,
          post.authorName,
          post.companyLabel || '',
          post.tags.join(' '),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) {
        return a.pinned ? -1 : 1;
      }
      if (sortMode === 'popular') {
        return b.likedBy.length - a.likedBy.length;
      }
      if (sortMode === 'discussed') {
        const aCount = a.comments.filter((c) => !c.hidden || isAdmin).length;
        const bCount = b.comments.filter((c) => !c.hidden || isAdmin).length;
        return bCount - aCount;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [posts, activeCategory, searchQuery, selectedTag, sortMode, isAdmin, actorEmail]);

  const myPosts = useMemo(
    () =>
      posts
        .filter((p) => (!p.hidden || isAdmin) && p.authorEmail.toLowerCase() === actorEmail.toLowerCase())
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [posts, isAdmin, actorEmail]
  );

  const myPostsCommentCount = useMemo(
    () =>
      myPosts.reduce(
        (sum, p) => sum + p.comments.filter((c) => !c.hidden || isAdmin).length,
        0
      ),
    [myPosts, isAdmin]
  );

  const savedPosts = useMemo(
    () =>
      posts
        .filter((p) => (!p.hidden || isAdmin) && p.bookmarkedBy.includes(actorEmail))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [posts, isAdmin, actorEmail]
  );

  function jumpToPost(postId: string) {
    setActiveCategory('ALL');
    setSelectedTag(null);
    setSearchQuery('');
    setExpandedPosts((prev) => ({ ...prev, [postId]: true }));
    window.setTimeout(() => {
      const el = document.getElementById(`forum-post-${postId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 60);
  }

  function handleCopyCode(postId: string, code: string) {
    const finish = () => {
      setCopiedPostId(postId);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedPostId((curr) => (curr === postId ? null : curr));
      }, 1800);
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(code).then(finish).catch(finish);
    } else {
      finish();
    }
  }

  function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    setComposerError(null);

    const contentTrimmed = draftContent.trim();
    if (contentTrimmed.length < 10) {
      setComposerError('Nội dung bài đăng cần tối thiểu 10 ký tự.');
      return;
    }

    const parsedTags = draftTags
      .split(/[,\s]+/)
      .map((tag) => tag.trim().toLowerCase().replace(/^#+/, ''))
      .filter((tag) => tag.length >= 2)
      .slice(0, 5);

    const isAnon = viewerRole === 'LEARNER' && draftAnonymous;
    const newPost: ForumPost = {
      id: `post-${Date.now()}`,
      category: draftCategory,
      title: draftTitle.trim() || contentTrimmed.slice(0, 72),
      content: contentTrimmed,
      codeSnippet: showCodeEditor && draftCode.trim() ? draftCode.trim() : null,
      codeLanguage: showCodeEditor && draftCode.trim() ? draftCodeLang : null,
      tags: parsedTags.length > 0 ? parsedTags : ['thao-luan'],
      authorName: isAnon ? 'Thành viên ẩn danh' : actorName,
      authorEmail: actorEmail,
      authorRole: viewerRole,
      companyLabel: isAnon ? null : actorCompany,
      anonymous: isAnon,
      createdAt: new Date().toISOString(),
      pinned: false,
      hidden: false,
      likedBy: [],
      bookmarkedBy: [],
      comments: [],
    };

    updatePosts((prev) => [newPost, ...prev]);
    setExpandedPosts((prev) => ({ ...prev, [newPost.id]: true }));
    setRailActivityTab('authored');
    setDraftTitle('');
    setDraftContent('');
    setDraftCode('');
    setDraftTags('');
    setDraftAnonymous(false);
    setShowCodeEditor(false);
    setComposerOpen(false);
    notify('Đã đăng bài viết mới lên diễn đàn (dữ liệu demo cục bộ).');
  }

  function handleToggleLikePost(postId: string) {
    updatePosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const hasLiked = post.likedBy.includes(actorEmail);
        return {
          ...post,
          likedBy: hasLiked
            ? post.likedBy.filter((email) => email !== actorEmail)
            : [...post.likedBy, actorEmail],
        };
      })
    );
  }

  function handleToggleBookmark(postId: string) {
    updatePosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const saved = post.bookmarkedBy.includes(actorEmail);
        return {
          ...post,
          bookmarkedBy: saved
            ? post.bookmarkedBy.filter((email) => email !== actorEmail)
            : [...post.bookmarkedBy, actorEmail],
        };
      })
    );
  }

  function handleDeletePost(postId: string) {
    updatePosts((prev) => prev.filter((p) => p.id !== postId));
    notify('Đã xóa bài viết khỏi diễn đàn.');
  }

  function handleTogglePin(postId: string) {
    if (!isAdmin) return;
    updatePosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, pinned: !p.pinned } : p))
    );
    notify('Đã cập nhật trạng thái ghim bài viết.');
  }

  function handleToggleHidePost(postId: string) {
    if (!isAdmin) return;
    updatePosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, hidden: !p.hidden } : p))
    );
    notify('Đã cập nhật trạng thái kiểm duyệt bài viết.');
  }

  function handleAddComment(e: React.FormEvent, postId: string) {
    e.preventDefault();
    const raw = (commentDrafts[postId] || '').trim();
    if (!raw) return;

    const newComment: ForumComment = {
      id: `cmt-${Date.now()}`,
      parentId: null,
      authorName: actorName,
      authorEmail: actorEmail,
      authorRole: viewerRole,
      companyLabel: actorCompany,
      content: raw,
      createdAt: new Date().toISOString(),
      likedBy: [],
      hidden: false,
    };

    updatePosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, comments: [...p.comments, newComment] } : p
      )
    );
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    setExpandedPosts((prev) => ({ ...prev, [postId]: true }));
  }

  function handleAddReply(e: React.FormEvent, postId: string, parentCommentId: string) {
    e.preventDefault();
    const raw = replyDraft.trim();
    if (!raw) return;

    const newReply: ForumComment = {
      id: `rpl-${Date.now()}`,
      parentId: parentCommentId,
      authorName: actorName,
      authorEmail: actorEmail,
      authorRole: viewerRole,
      companyLabel: actorCompany,
      content: raw,
      createdAt: new Date().toISOString(),
      likedBy: [],
      hidden: false,
    };

    updatePosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, comments: [...p.comments, newReply] } : p
      )
    );
    setReplyDraft('');
    setReplyTarget(null);
  }

  function handleToggleLikeComment(postId: string, commentId: string) {
    updatePosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        return {
          ...p,
          comments: p.comments.map((c) => {
            if (c.id !== commentId) return c;
            const liked = c.likedBy.includes(actorEmail);
            return {
              ...c,
              likedBy: liked
                ? c.likedBy.filter((email) => email !== actorEmail)
                : [...c.likedBy, actorEmail],
            };
          }),
        };
      })
    );
  }

  function handleToggleHideComment(postId: string, commentId: string) {
    if (!isAdmin) return;
    updatePosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        return {
          ...p,
          comments: p.comments.map((c) =>
            c.id === commentId ? { ...c, hidden: !c.hidden } : c
          ),
        };
      })
    );
    notify('Đã cập nhật trạng thái kiểm duyệt bình luận.');
  }

  function handleResetDemoData() {
    setPosts(resetForumPosts());
    setSelectedTag(null);
    setSearchQuery('');
    setActiveCategory('ALL');
    notify('Đã khôi phục dữ liệu mẫu cho diễn đàn.');
  }

  function renderAvatar(name: string, role: ForumAuthorRole, anonymous?: boolean, small = false) {
    const roleClass = anonymous
      ? 'is-anon'
      : role === 'ADMIN'
        ? 'is-admin'
        : role === 'RECRUITER'
          ? 'is-recruiter'
          : '';
    return (
      <span className={`forum-avatar ${small ? 'is-sm' : ''} ${roleClass}`} aria-hidden="true">
        {getInitials(name, anonymous)}
      </span>
    );
  }

  function renderCommentBranch(
    postId: string,
    comment: ForumComment,
    allVisible: ForumComment[],
    depth: number,
    visited: Set<string>
  ): React.ReactNode {
    if (visited.has(comment.id)) return null;
    visited.add(comment.id);

    const cappedDepth = Math.min(depth, 3);
    const nextDepth = Math.min(depth + 1, 3);
    const commentLiked = comment.likedBy.includes(actorEmail);
    const isReplyingHere =
      replyTarget?.postId === postId && replyTarget?.commentId === comment.id;
    const parentComment = comment.parentId
      ? allVisible.find((c) => c.id === comment.parentId) || null
      : null;
    const childComments = allVisible.filter((r) => r.parentId === comment.id);

    return (
      <div
        key={comment.id}
        className={`forum-comment-node depth-${cappedDepth}`}
      >
        <div className={`forum-comment-item ${comment.hidden ? 'is-hidden-mod' : ''}`}>
          {renderAvatar(comment.authorName, comment.authorRole, comment.anonymous, true)}
          <div className="forum-comment-body">
            <div className="forum-comment-bubble">
              <div className="forum-comment-head">
                <span className="forum-author-name">{comment.authorName}</span>
                <span
                  className={`forum-role-tag ${
                    comment.authorRole === 'ADMIN'
                      ? 'is-admin'
                      : comment.authorRole === 'RECRUITER'
                        ? 'is-recruiter'
                        : ''
                  }`}
                >
                  {getAuthorRoleLabel(comment.authorRole)}
                  {comment.companyLabel ? ` · ${comment.companyLabel}` : ''}
                </span>
                <span className="forum-post-time">
                  {formatForumTime(comment.createdAt)}
                </span>
              </div>
              <p className="forum-comment-text">
                {depth >= 1 && parentComment && (
                  <span className="forum-reply-mention">@{parentComment.authorName}</span>
                )}
                {comment.content}
              </p>
            </div>

            <div className="forum-comment-actions">
              <button
                type="button"
                className={`forum-inline-link ${commentLiked ? 'is-active' : ''}`}
                aria-label={commentLiked ? 'Bỏ thích bình luận' : 'Thích bình luận'}
                onClick={() => handleToggleLikeComment(postId, comment.id)}
              >
                <HeartIcon filled={commentLiked} size={13} />
                {comment.likedBy.length > 0 && <span>{comment.likedBy.length}</span>}
              </button>
              <button
                type="button"
                className="forum-inline-link"
                onClick={() => {
                  if (isReplyingHere) {
                    setReplyTarget(null);
                  } else {
                    setReplyTarget({
                      postId,
                      commentId: comment.id,
                      authorName: comment.authorName,
                    });
                    setReplyDraft('');
                  }
                }}
              >
                <ReplyIcon />
                <span>Trả lời</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  className="forum-inline-link is-danger"
                  onClick={() => handleToggleHideComment(postId, comment.id)}
                >
                  {comment.hidden ? <EyeIcon /> : <EyeOffIcon />}
                  <span>{comment.hidden ? 'Hiện lại' : 'Ẩn'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {isReplyingHere && (
          <form
            className={`forum-comment-form forum-reply-form depth-${nextDepth}`}
            onSubmit={(e) => handleAddReply(e, postId, comment.id)}
          >
            {renderAvatar(actorName, viewerRole, false, true)}
            <input
              type="text"
              className="forum-comment-input"
              value={replyDraft}
              onChange={(e) => setReplyDraft(e.target.value)}
              placeholder={`Trả lời ${replyTarget.authorName}...`}
              autoFocus
            />
            <button type="submit" className="forum-primary-btn">
              <SendIcon />
              <span>Gửi</span>
            </button>
          </form>
        )}

        {childComments.length > 0 && (
          <div className="forum-comment-children">
            {childComments.map((child) =>
              renderCommentBranch(postId, child, allVisible, depth + 1, visited)
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`forum-page ${embedded ? 'is-embedded' : ''}`}>
      <header className="forum-header">
        <div>
          <div className="forum-header-title-row">
            <span className="forum-header-badge" aria-hidden="true">
              <ForumIcon size={20} />
            </span>
            <h2 className="forum-title">Diễn đàn thảo luận cộng đồng</h2>
          </div>
          <p className="forum-subtitle">
            Trao đổi kiến thức lập trình, đặt câu hỏi kỹ thuật, chia sẻ đoạn mã và kinh nghiệm phỏng vấn theo dạng bài đăng mạng xã hội.
          </p>
        </div>

        <div className="forum-header-actions">
          <span className="forum-demo-note">
            <DatabaseIcon />
            <span>Dữ liệu demo cục bộ</span>
          </span>
          <button type="button" className="forum-reset-btn" onClick={handleResetDemoData}>
            <RefreshIcon />
            <span>Khôi phục bài mẫu</span>
          </button>
        </div>
      </header>

      <div className="forum-layout">
        <div className="forum-main">
          <nav className="forum-category-bar" aria-label="Chủ đề diễn đàn">
            {FORUM_CATEGORY_OPTIONS.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`forum-cat-btn ${activeCategory === cat.id ? 'is-active' : ''}`}
                onClick={() => setActiveCategory(cat.id)}
              >
                <CategoryIcon category={cat.id} />
                <span>{cat.label}</span>
              </button>
            ))}
          </nav>

          <div className="forum-toolbar">
            <div className="forum-search-wrap">
              <SearchIcon />
              <input
                type="search"
                className="forum-search-input has-icon"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm bài viết, tác giả, hoặc thẻ..."
                aria-label="Tìm kiếm bài viết diễn đàn"
              />
            </div>

            <div className="forum-sort-wrap">
              <SortIcon />
              <select
                className="forum-sort-select"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                aria-label="Sắp xếp bài viết"
              >
                <option value="newest">Mới nhất</option>
                <option value="popular">Nhiều lượt thích</option>
                <option value="discussed">Nhiều bình luận</option>
              </select>
            </div>

            {selectedTag && (
              <span className="forum-active-tag">
                <HashIcon />
                <span>{selectedTag}</span>
                <button
                  type="button"
                  onClick={() => setSelectedTag(null)}
                  aria-label="Bỏ lọc thẻ"
                >
                  ×
                </button>
              </span>
            )}
          </div>

          {/* Post Composer */}
          <section className="forum-composer" aria-label="Đăng bài viết mới">
            {!composerOpen ? (
              <div className="forum-composer-trigger-row">
                {renderAvatar(actorName, viewerRole, false)}
                <button
                  type="button"
                  className="forum-composer-prompt"
                  onClick={() => setComposerOpen(true)}
                >
                  <PenIcon />
                  <span>{actorName}, bạn muốn hỏi đáp hoặc chia sẻ kiến thức gì hôm nay?</span>
                </button>
              </div>
            ) : (
              <form className="forum-composer-form" onSubmit={handleCreatePost}>
                <div className="forum-composer-top">
                  <input
                    type="text"
                    className="forum-composer-title-input"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="Tiêu đề ngắn gọn (tùy chọn)"
                  />
                  <select
                    className="forum-sort-select"
                    value={draftCategory}
                    onChange={(e) => setDraftCategory(e.target.value as ForumPostCategory)}
                    aria-label="Chọn chủ đề bài đăng"
                  >
                    {FORUM_POST_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  className="forum-composer-textarea"
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  placeholder="Viết nội dung thảo luận, tình huống gặp phải hoặc kinh nghiệm bạn muốn chia sẻ..."
                  required
                />

                {showCodeEditor && (
                  <div className="forum-composer-code-wrap">
                    <div className="forum-composer-code-head">
                      <span className="forum-code-file-meta">
                        <CodeIcon />
                        <span>{getCodeFilename(draftCodeLang)}</span>
                      </span>
                      <select
                        className="forum-code-lang-select"
                        value={draftCodeLang}
                        onChange={(e) => setDraftCodeLang(e.target.value)}
                        aria-label="Ngôn ngữ đoạn mã"
                      >
                        {CODE_LANGUAGE_OPTIONS.map((lang) => (
                          <option key={lang} value={lang}>
                            {lang}
                          </option>
                        ))}
                      </select>
                    </div>
                    <textarea
                      className="forum-composer-code"
                      value={draftCode}
                      onChange={(e) => setDraftCode(e.target.value)}
                      placeholder="Dán đoạn mã minh họa (Java, TypeScript, SQL, YAML...)"
                    />
                  </div>
                )}

                <input
                  type="text"
                  className="forum-composer-tags-input"
                  value={draftTags}
                  onChange={(e) => setDraftTags(e.target.value)}
                  placeholder="Thẻ gắn kèm (cách nhau bằng dấu phẩy, ví dụ: spring-jpa, react, postgresql)"
                />

                {composerError && <p className="forum-error-text">{composerError}</p>}

                <div className="forum-composer-foot">
                  <div className="forum-composer-tools">
                    <button
                      type="button"
                      className={`forum-tool-btn ${showCodeEditor ? 'is-active' : ''}`}
                      onClick={() => setShowCodeEditor((prev) => !prev)}
                    >
                      <CodeIcon />
                      <span>{showCodeEditor ? 'Ẩn khung mã nguồn' : 'Đính kèm mã nguồn'}</span>
                    </button>

                    {viewerRole === 'LEARNER' && (
                      <label className="forum-checkbox-label">
                        <input
                          type="checkbox"
                          checked={draftAnonymous}
                          onChange={(e) => setDraftAnonymous(e.target.checked)}
                        />
                        <EyeOffIcon />
                        <span>Đăng ẩn danh</span>
                      </label>
                    )}
                  </div>

                  <div className="forum-composer-actions">
                    <button
                      type="button"
                      className="forum-reset-btn"
                      onClick={() => {
                        setComposerOpen(false);
                        setComposerError(null);
                      }}
                    >
                      Hủy
                    </button>
                    <button type="submit" className="forum-primary-btn">
                      <SendIcon />
                      <span>Đăng bài</span>
                    </button>
                  </div>
                </div>
              </form>
            )}
          </section>

          {/* Feed */}
          <div className="forum-feed">
            {visiblePosts.length === 0 ? (
              <div className="forum-empty-state">
                Chưa tìm thấy bài viết phù hợp với bộ lọc hiện tại. Hãy thử xóa bộ lọc hoặc đăng bài thảo luận mới.
              </div>
            ) : (
              visiblePosts.map((post) => {
                const isLiked = post.likedBy.includes(actorEmail);
                const isSaved = post.bookmarkedBy.includes(actorEmail);
                const isOwner = post.authorEmail.toLowerCase() === actorEmail.toLowerCase();
                const commentsOpen = Boolean(expandedPosts[post.id]);
                const visibleComments = post.comments.filter((c) => !c.hidden || isAdmin);
                const visibleCommentIds = new Set(visibleComments.map((c) => c.id));
                const rootComments = visibleComments.filter(
                  (c) => !c.parentId || !visibleCommentIds.has(c.parentId)
                );
                const visitedCommentIds = new Set<string>();
                const codeLines = post.codeSnippet ? post.codeSnippet.split('\n') : [];
                const isCopied = copiedPostId === post.id;

                return (
                  <article
                    id={`forum-post-${post.id}`}
                    key={post.id}
                    className={`forum-post-card ${post.hidden ? 'is-hidden-mod' : ''}`}
                  >
                    {post.hidden && isAdmin && (
                      <div className="forum-mod-banner">
                        <span className="forum-inline-meta">
                          <EyeOffIcon />
                          <span>Bài viết này đang bị ẩn khỏi Người học và Nhà tuyển dụng.</span>
                        </span>
                        <button
                          type="button"
                          className="forum-inline-link"
                          onClick={() => handleToggleHidePost(post.id)}
                        >
                          <EyeIcon />
                          <span>Hiển thị lại</span>
                        </button>
                      </div>
                    )}

                    <div className="forum-post-head">
                      <div className="forum-author-row">
                        {renderAvatar(post.authorName, post.authorRole, post.anonymous)}
                        <div className="forum-author-meta">
                          <div className="forum-author-name-line">
                            <span className="forum-author-name">{post.authorName}</span>
                            <span
                              className={`forum-role-tag ${
                                post.authorRole === 'ADMIN'
                                  ? 'is-admin'
                                  : post.authorRole === 'RECRUITER'
                                    ? 'is-recruiter'
                                    : ''
                              }`}
                            >
                              {getAuthorRoleLabel(post.authorRole)}
                              {post.companyLabel ? ` · ${post.companyLabel}` : ''}
                            </span>
                          </div>
                          <span className="forum-post-time">
                            <ClockIcon />
                            <span>{formatForumTime(post.createdAt)}</span>
                          </span>
                        </div>
                      </div>

                      <div className="forum-post-meta-right">
                        {post.pinned && (
                          <span className="forum-pin-label">
                            <PinIcon />
                            <span>Đã ghim</span>
                          </span>
                        )}
                        <span className="forum-cat-label">
                          <CategoryIcon category={post.category} />
                          <span>{getCategoryLabel(post.category)}</span>
                        </span>
                      </div>
                    </div>

                    <h3 className="forum-post-title">{post.title}</h3>
                    <p className="forum-post-body">{post.content}</p>

                    {post.codeSnippet && (
                      <div className="forum-code-block">
                        <div className="forum-code-head">
                          <div className="forum-code-head-left">
                            <span className="forum-code-dots" aria-hidden="true">
                              <span className="forum-code-dot is-red" />
                              <span className="forum-code-dot is-amber" />
                              <span className="forum-code-dot is-green" />
                            </span>
                            <span className="forum-code-file-meta">
                              <CodeIcon />
                              <span>{getCodeFilename(post.codeLanguage)}</span>
                            </span>
                          </div>

                          <div className="forum-code-head-right">
                            <span className="forum-code-lang-pill">
                              {(post.codeLanguage || 'code').toUpperCase()}
                            </span>
                            <button
                              type="button"
                              className={`forum-copy-btn ${isCopied ? 'is-copied' : ''}`}
                              onClick={() => handleCopyCode(post.id, post.codeSnippet || '')}
                            >
                              {isCopied ? <CheckIcon /> : <CopyIcon />}
                              <span>{isCopied ? 'Đã chép' : 'Sao chép'}</span>
                            </button>
                          </div>
                        </div>

                        <div className="forum-code-body">
                          <div className="forum-code-gutter" aria-hidden="true">
                            {codeLines.map((_, idx) => (
                              <span key={idx}>{idx + 1}</span>
                            ))}
                          </div>
                          <pre className="forum-code-pre">
                            <code
                              dangerouslySetInnerHTML={{
                                __html: highlightCodeToHtml(post.codeSnippet),
                              }}
                            />
                          </pre>
                        </div>
                      </div>
                    )}

                    {post.tags.length > 0 && (
                      <div className="forum-tags-row">
                        {post.tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            className="forum-tag-chip"
                            onClick={() => setSelectedTag(tag.toLowerCase())}
                          >
                            <HashIcon />
                            <span>{tag}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="forum-actions-bar">
                      <div className="forum-actions-left">
                        <button
                          type="button"
                          className={`forum-action-btn ${isLiked ? 'is-liked' : ''}`}
                          onClick={() => handleToggleLikePost(post.id)}
                        >
                          <HeartIcon filled={isLiked} />
                          <span>{isLiked ? 'Đã thích' : 'Thích'}</span>
                          <span>{post.likedBy.length}</span>
                        </button>

                        <button
                          type="button"
                          className="forum-action-btn"
                          onClick={() =>
                            setExpandedPosts((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                          }
                        >
                          <CommentIcon />
                          <span>Bình luận</span>
                          <span>{visibleComments.length}</span>
                        </button>

                        <button
                          type="button"
                          className={`forum-action-btn ${isSaved ? 'is-saved' : ''}`}
                          onClick={() => handleToggleBookmark(post.id)}
                        >
                          <BookmarkIcon filled={isSaved} />
                          <span>{isSaved ? 'Đã lưu' : 'Lưu bài'}</span>
                        </button>
                      </div>

                      <div className="forum-actions-right">
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              className="forum-action-btn"
                              onClick={() => handleTogglePin(post.id)}
                            >
                              <PinIcon />
                              <span>{post.pinned ? 'Bỏ ghim' : 'Ghim bài'}</span>
                            </button>
                            <button
                              type="button"
                              className="forum-action-btn is-danger"
                              onClick={() => handleToggleHidePost(post.id)}
                            >
                              {post.hidden ? <EyeIcon /> : <EyeOffIcon />}
                              <span>{post.hidden ? 'Hiển thị lại' : 'Ẩn kiểm duyệt'}</span>
                            </button>
                          </>
                        )}

                        {isOwner && !isAdmin && (
                          <button
                            type="button"
                            className="forum-action-btn is-danger"
                            onClick={() => handleDeletePost(post.id)}
                          >
                            <TrashIcon />
                            <span>Xóa bài</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {commentsOpen && (
                      <div className="forum-comments-section">
                        {rootComments.map((comment) =>
                          renderCommentBranch(post.id, comment, visibleComments, 0, visitedCommentIds)
                        )}

                        <form
                          className="forum-comment-form"
                          onSubmit={(e) => handleAddComment(e, post.id)}
                        >
                          {renderAvatar(actorName, viewerRole, false, true)}
                          <input
                            type="text"
                            className="forum-comment-input"
                            value={commentDrafts[post.id] || ''}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({
                                ...prev,
                                [post.id]: e.target.value,
                              }))
                            }
                            placeholder="Viết bình luận thảo luận..."
                          />
                          <button type="submit" className="forum-primary-btn">
                            <SendIcon />
                            <span>Gửi</span>
                          </button>
                        </form>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>

        {/* Right Sidebar Rail */}
        <aside className="forum-rail" aria-label="Hoạt động của bạn và thông tin diễn đàn">
          <div className="forum-rail-card">
            <h3 className="forum-rail-title-row">
              <ActivityIcon />
              <span>Hoạt động của bạn</span>
            </h3>

            <div className="forum-stats-grid">
              <button
                type="button"
                className={`forum-stat-btn ${railActivityTab === 'authored' ? 'is-active' : ''}`}
                onClick={() => setRailActivityTab('authored')}
              >
                <span className="forum-stat-value">{myPosts.length}</span>
                <span className="forum-stat-label">
                  <FileTextIcon size={13} />
                  <span>Bài đã đăng</span>
                </span>
              </button>

              <button
                type="button"
                className={`forum-stat-btn ${railActivityTab === 'authored' ? 'is-active' : ''}`}
                onClick={() => setRailActivityTab('authored')}
              >
                <span className="forum-stat-value">{myPostsCommentCount}</span>
                <span className="forum-stat-label">
                  <CommentIcon size={13} />
                  <span>Bình luận</span>
                </span>
              </button>

              <button
                type="button"
                className={`forum-stat-btn ${railActivityTab === 'saved' ? 'is-active' : ''}`}
                onClick={() => setRailActivityTab('saved')}
              >
                <span className="forum-stat-value">{savedPosts.length}</span>
                <span className="forum-stat-label">
                  <BookmarkIcon size={13} />
                  <span>Đã lưu</span>
                </span>
              </button>
            </div>

            {railActivityTab === 'authored' ? (
              myPosts.length === 0 ? (
                <p className="forum-activity-empty">
                  Bạn chưa đăng bài viết nào. Hãy mở khung soạn thảo để bắt đầu thảo luận.
                </p>
              ) : (
                <div className="forum-activity-list">
                  {myPosts.map((post) => {
                    const postComments = post.comments.filter((c) => !c.hidden || isAdmin);
                    const latestComment =
                      postComments.length > 0 ? postComments[postComments.length - 1] : null;
                    return (
                      <button
                        key={post.id}
                        type="button"
                        className="forum-activity-item"
                        onClick={() => jumpToPost(post.id)}
                      >
                        <span className="forum-activity-title">{post.title}</span>
                        <span className="forum-activity-meta">
                          <CommentIcon size={13} />
                          <span>{postComments.length} bình luận</span>
                        </span>
                        {latestComment && (
                          <span className="forum-activity-snippet">
                            {latestComment.authorName}: {latestComment.content}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )
            ) : savedPosts.length === 0 ? (
              <p className="forum-activity-empty">
                Chưa có bài viết nào được lưu. Bấm biểu tượng Lưu bài để xem lại nhanh tại đây.
              </p>
            ) : (
              <div className="forum-activity-list">
                {savedPosts.map((post) => {
                  const postComments = post.comments.filter((c) => !c.hidden || isAdmin);
                  return (
                    <button
                      key={post.id}
                      type="button"
                      className="forum-activity-item"
                      onClick={() => jumpToPost(post.id)}
                    >
                      <span className="forum-activity-title">{post.title}</span>
                      <span className="forum-activity-meta">
                        <span>{post.authorName}</span>
                        <span>· {postComments.length} bình luận</span>
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="forum-view-all-btn"
                  onClick={() => setActiveCategory('SAVED')}
                >
                  <BookmarkIcon size={13} />
                  <span>Xem tất cả bài đã lưu</span>
                </button>
              </div>
            )}
          </div>

          <div className="forum-rail-card">
            <h3 className="forum-rail-title-row">
              <TrendingIcon />
              <span>Thẻ đang thịnh hành</span>
            </h3>
            <div className="forum-trending-list">
              {trendingTags.map((item) => (
                <button
                  key={item.tag}
                  type="button"
                  className={`forum-trending-item ${selectedTag === item.tag ? 'is-active' : ''}`}
                  onClick={() =>
                    setSelectedTag((prev) => (prev === item.tag ? null : item.tag))
                  }
                >
                  <span className="forum-inline-meta">
                    <HashIcon />
                    <span>{item.tag}</span>
                  </span>
                  <span className="forum-trending-count">{item.count} bài</span>
                </button>
              ))}
            </div>
          </div>

          <div className="forum-rail-card">
            <h3 className="forum-rail-title-row">
              <ShieldIcon />
              <span>Nội quy cộng đồng</span>
            </h3>
            <ul className="forum-rules-list">
              <li>1. Tập trung vào kỹ thuật, kinh nghiệm ôn tập và chia sẻ có dẫn chứng.</li>
              <li>2. Không đăng nguyên văn câu hỏi phỏng vấn riêng tư của doanh nghiệp.</li>
              <li>3. Gắn thẻ rõ ràng và đính kèm đoạn mã khi đặt câu hỏi gỡ lỗi.</li>
              <li>4. Tôn trọng mọi thành viên; Quản trị viên có quyền ẩn nội dung vi phạm.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

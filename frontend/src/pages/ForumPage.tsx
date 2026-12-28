import { CommunityForumView } from '../components/CommunityForumView';
import type { ForumAuthorRole } from '../data/communityForumDemo';
import type { AuthUser } from '../types/auth';

interface ForumPageProps {
  user: AuthUser | null;
  viewerRole: ForumAuthorRole;
}

export function ForumPage({ user, viewerRole }: ForumPageProps) {
  return <CommunityForumView user={user} viewerRole={viewerRole} />;
}

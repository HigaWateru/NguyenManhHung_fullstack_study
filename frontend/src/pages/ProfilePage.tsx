import { ProfileSettingsView, type ProfileSectionTab } from '../components/ProfileSettingsView';
import type { LearnerPreferences } from '../data/demoData';
import type { AuthUser, ChangePasswordRequest, UpdateProfileRequest } from '../types/auth';

interface ProfilePageProps {
  user: AuthUser;
  preferences: LearnerPreferences | null;
  initialSection: ProfileSectionTab;
  onUpdateProfile: (req: UpdateProfileRequest) => Promise<AuthUser>;
  onUploadAvatar: (file: File) => Promise<AuthUser>;
  onDeleteAvatar: () => Promise<AuthUser>;
  onChangePassword: (req: ChangePasswordRequest) => Promise<void>;
  onEditLearningGoals: () => void;
  onBack: () => void;
}

export function ProfilePage(props: ProfilePageProps) {
  return <ProfileSettingsView {...props} />;
}

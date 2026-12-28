import React, { useState } from 'react';
import '../styles/opsConsole.css';
import { CommunityForumView } from '../components/CommunityForumView';
import type { ThemeMode } from '../hooks/useTheme';
import type { AuthUser } from '../types/auth';
import { RecruiterShell } from './components/RecruiterShell';
import {
  INITIAL_CANDIDATE_REPORTS,
  INITIAL_RECRUITER_BANKS,
  INITIAL_RECRUITER_COMPANY,
  INITIAL_RECRUITER_HIRING_PROFILES,
  INITIAL_RECRUITER_INVITES,
} from './data/recruiterDemoData';
import { CompanyProfileHiringPage } from './pages/CompanyProfileHiringPage';
import { RecruiterBanksPage } from './pages/RecruiterBanksPage';
import { RecruiterCandidatesPage } from './pages/RecruiterCandidatesPage';
import { RecruiterDashboardPage } from './pages/RecruiterDashboardPage';
import { RecruiterInvitesPage } from './pages/RecruiterInvitesPage';
import type {
  CandidateStage,
  RecruiterCandidateReport,
  RecruiterCompanyProfile,
  RecruiterHiringProfile,
  RecruiterInviteRecord,
  RecruiterQuestionBank,
  RecruiterSectionId,
} from './types/recruiter';

interface RecruiterPortalAppProps {
  user: AuthUser;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSwitchToLearnerMode: () => void;
  onLogout: () => void;
}

export default function RecruiterPortalApp({
  user,
  theme,
  onToggleTheme,
  onSwitchToLearnerMode,
  onLogout,
}: RecruiterPortalAppProps) {
  const [activeSection, setActiveSection] = useState<RecruiterSectionId>('dashboard');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [company, setCompany] = useState<RecruiterCompanyProfile>(() => ({
    ...INITIAL_RECRUITER_COMPANY,
    name: user.companyName || INITIAL_RECRUITER_COMPANY.name,
  }));
  const [hiringProfiles, setHiringProfiles] = useState<RecruiterHiringProfile[]>(
    INITIAL_RECRUITER_HIRING_PROFILES
  );
  const [banks, setBanks] = useState<RecruiterQuestionBank[]>(INITIAL_RECRUITER_BANKS);
  const [invites, setInvites] = useState<RecruiterInviteRecord[]>(INITIAL_RECRUITER_INVITES);
  const [candidates, setCandidates] =
    useState<RecruiterCandidateReport[]>(INITIAL_CANDIDATE_REPORTS);

  function handleSaveCompany(updated: RecruiterCompanyProfile) {
    setCompany(updated);
    setToastMessage(`Đã cập nhật hồ sơ doanh nghiệp ${updated.name}.`);
  }

  function handleSaveHiringProfile(profile: RecruiterHiringProfile, isNew: boolean) {
    if (isNew) {
      setHiringProfiles((prev) => [profile, ...prev]);
    } else {
      setHiringProfiles((prev) => prev.map((p) => (p.id === profile.id ? profile : p)));
    }
    setToastMessage(
      profile.approvalStatus === 'PENDING_REVIEW'
        ? `Đã gửi tiêu chí "${profile.positionTitle}" chờ Quản trị viên duyệt.`
        : `Đã lưu bản nháp tiêu chí "${profile.positionTitle}".`
    );
  }

  function handleSaveBank(bank: RecruiterQuestionBank, isNew: boolean) {
    if (isNew) {
      setBanks((prev) => [bank, ...prev]);
    } else {
      setBanks((prev) => prev.map((b) => (b.id === bank.id ? bank : b)));
    }
    setToastMessage(`Đã lưu bộ đề "${bank.title}".`);
  }

  function handleTogglePublishBank(bankId: string) {
    const target = banks.find((b) => b.id === bankId);
    if (!target) return;
    const nextStatus = target.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    setBanks((prev) => prev.map((b) => (b.id === bankId ? { ...b, status: nextStatus } : b)));
    setToastMessage(
      `Bộ đề "${target.title}" đã chuyển sang ${nextStatus === 'PUBLISHED' ? 'Đã phát hành' : 'Bản nháp'}.`
    );
  }

  function handleCreateInvite(payload: {
    bankId: string;
    candidateName: string;
    candidateEmail: string;
    expiryDays: number;
    maxAttempts: number;
  }) {
    const bank = banks.find((b) => b.id === payload.bankId);
    if (!bank) return;
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const expiryDate = new Date(Date.now() + payload.expiryDays * 86400_000)
      .toISOString()
      .slice(0, 10);
    const created: RecruiterInviteRecord = {
      id: `inv-${Date.now()}`,
      token: `INV-VIETFIN-${randomSuffix}`,
      bankId: bank.id,
      bankTitle: bank.title,
      candidateName: payload.candidateName,
      candidateEmail: payload.candidateEmail,
      expiresAt: expiryDate,
      maxAttempts: payload.maxAttempts,
      attemptsUsed: 0,
      status: 'ACTIVE',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setInvites((prev) => [created, ...prev]);
    setToastMessage(`Đã phát hành mã mời ${created.token} cho ${created.candidateEmail}.`);
  }

  function handleRevokeInvite(inviteId: string) {
    const target = invites.find((i) => i.id === inviteId);
    if (!target) return;
    setInvites((prev) =>
      prev.map((i) => (i.id === inviteId ? { ...i, status: 'REVOKED' } : i))
    );
    setToastMessage(`Đã thu hồi mã mời ${target.token}.`);
  }

  function handleCopyInviteToken(token: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(token);
    }
    setToastMessage(`Đã sao chép mã mời ${token}.`);
  }

  function handleUpdateCandidateDecision(
    candidateId: string,
    stage: CandidateStage,
    hrNote: string
  ) {
    const target = candidates.find((c) => c.id === candidateId);
    if (!target) return;
    setCandidates((prev) =>
      prev.map((c) => (c.id === candidateId ? { ...c, stage, hrNote } : c))
    );
    const stageLabel =
      stage === 'INTERVIEW_NEXT'
        ? 'Mời phỏng vấn tiếp'
        : stage === 'SHORTLISTED'
          ? 'Vào danh sách ngắn'
          : stage === 'REJECTED'
            ? 'Chưa phù hợp'
            : 'Mới nộp';
    setToastMessage(`Đã lưu đánh giá cho ứng viên ${target.candidateName} (${stageLabel}).`);
  }

  return (
    <RecruiterShell
      user={user}
      companyName={company.name}
      companyVerified={company.verificationStatus === 'VERIFIED'}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      theme={theme}
      onToggleTheme={onToggleTheme}
      onSwitchToLearnerMode={onSwitchToLearnerMode}
      onLogout={onLogout}
      counts={{
        hiringProfiles: hiringProfiles.length,
        banks: banks.length,
        activeInvites: invites.filter((i) => i.status === 'ACTIVE').length,
        candidates: candidates.length,
      }}
      toastMessage={toastMessage}
      onDismissToast={() => setToastMessage(null)}
    >
      {activeSection === 'dashboard' && (
        <RecruiterDashboardPage
          company={company}
          hiringProfiles={hiringProfiles}
          banks={banks}
          invites={invites}
          candidates={candidates}
          onNavigate={setActiveSection}
        />
      )}

      {activeSection === 'company-hiring' && (
        <CompanyProfileHiringPage
          company={company}
          hiringProfiles={hiringProfiles}
          onSaveCompany={handleSaveCompany}
          onSaveHiringProfile={handleSaveHiringProfile}
        />
      )}

      {activeSection === 'banks' && (
        <RecruiterBanksPage
          banks={banks}
          onSaveBank={handleSaveBank}
          onTogglePublish={handleTogglePublishBank}
        />
      )}

      {activeSection === 'invites' && (
        <RecruiterInvitesPage
          banks={banks}
          invites={invites}
          onCreateInvite={handleCreateInvite}
          onRevokeInvite={handleRevokeInvite}
          onCopyInviteToken={handleCopyInviteToken}
        />
      )}

      {activeSection === 'candidates' && (
        <RecruiterCandidatesPage
          banks={banks}
          candidates={candidates}
          onUpdateCandidateDecision={handleUpdateCandidateDecision}
        />
      )}

      {activeSection === 'forum' && (
        <CommunityForumView
          user={user}
          viewerRole="RECRUITER"
          embedded
          onNotify={setToastMessage}
        />
      )}
    </RecruiterShell>
  );
}

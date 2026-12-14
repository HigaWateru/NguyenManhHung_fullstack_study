import React, { useMemo, useState } from 'react';
import { ThemeToggleButton } from '../components/layout/ThemeToggleButton';
import {
  ONBOARDING_LANGUAGE_OPTIONS,
  ONBOARDING_ROLE_OPTIONS,
  type LearnerPreferences,
  type LearnerRoleOption,
  type TargetLevelKind,
} from '../data/demoData';
import type { ThemeMode } from '../hooks/useTheme';

interface OnboardingPageProps {
  userName: string;
  initialPreferences: LearnerPreferences | null;
  isEditMode: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  matchingCourseCount: (draft: LearnerPreferences) => number;
  onComplete: (prefs: LearnerPreferences) => void;
  onCancel?: () => void;
}

const TARGET_LEVELS: TargetLevelKind[] = ['Fresher', 'Junior', 'Middle', 'Senior'];

export function OnboardingPage({
  userName,
  initialPreferences,
  isEditMode,
  theme,
  onToggleTheme,
  matchingCourseCount,
  onComplete,
  onCancel,
}: OnboardingPageProps) {
  const [targetRole, setTargetRole] = useState<LearnerRoleOption>(
    initialPreferences?.targetRole || 'Fullstack Engineer'
  );
  const [preferredLanguages, setPreferredLanguages] = useState<string[]>(
    initialPreferences?.preferredLanguages && initialPreferences.preferredLanguages.length > 0
      ? initialPreferences.preferredLanguages
      : ['Java 21', 'TypeScript']
  );
  const [targetLevel, setTargetLevel] = useState<TargetLevelKind>(
    initialPreferences?.targetLevel || 'Middle'
  );
  const [languageHint, setLanguageHint] = useState<string | null>(null);

  const draftPreferences: LearnerPreferences = useMemo(
    () => ({
      targetRole,
      preferredLanguages,
      targetLevel,
      onboardingCompleted: true,
    }),
    [targetRole, preferredLanguages, targetLevel]
  );

  const matchedCount = useMemo(
    () => matchingCourseCount(draftPreferences),
    [matchingCourseCount, draftPreferences]
  );

  function toggleLanguage(langValue: string) {
    setLanguageHint(null);
    setPreferredLanguages((prev) => {
      if (prev.includes(langValue)) {
        if (prev.length <= 1) {
          setLanguageHint('Vui lòng giữ lại ít nhất 1 ngôn ngữ hoặc công nghệ ưu tiên.');
          return prev;
        }
        return prev.filter((item) => item !== langValue);
      }
      return [...prev, langValue];
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onComplete(draftPreferences);
  }

  function handleSkip() {
    onComplete({
      targetRole: 'Fullstack Engineer',
      preferredLanguages: ['Java 21', 'TypeScript'],
      targetLevel: 'Middle',
      onboardingCompleted: true,
    });
  }

  return (
    <div className="onboarding-shell">
      <div className="onboarding-container">
        <header className="onboarding-header">
          <div className="onboarding-topbar">
            <div className="studio-wordmark">Fullstack Studio</div>
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
          </div>
          <h1 className="page-display-title">
            {isEditMode
              ? 'Cập nhật mục tiêu ôn tập'
              : `Chào ${userName}, thiết lập mục tiêu ôn tập lần đầu`}
          </h1>
          <p className="page-lead">
            Chọn vị trí ứng tuyển và ngôn ngữ trọng tâm để hệ thống gợi ý đúng khóa ôn và bài tập Web IDE phù hợp với bạn.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="onboarding-form">
          <section className="onboarding-section">
            <h2 className="subheading">1. Vị trí bạn đang hướng tới</h2>
            <div className="onboarding-choice-grid" role="group" aria-label="Chọn vị trí mục tiêu">
              {ONBOARDING_ROLE_OPTIONS.map((opt) => {
                const selected = targetRole === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    className={`onboarding-choice-btn ${selected ? 'selected' : ''}`}
                    onClick={() => setTargetRole(opt.value)}
                  >
                    <span className="onboarding-choice-title">{opt.label}</span>
                    <span className="onboarding-choice-desc">{opt.summary}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="onboarding-section">
            <div className="onboarding-section-head">
              <h2 className="subheading">2. Ngôn ngữ và công nghệ ưu tiên</h2>
              <span className="onboarding-section-note">Có thể chọn nhiều mục</span>
            </div>
            <div
              className="onboarding-lang-grid"
              role="group"
              aria-label="Chọn ngôn ngữ và công nghệ ưu tiên"
            >
              {ONBOARDING_LANGUAGE_OPTIONS.map((opt) => {
                const selected = preferredLanguages.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    className={`onboarding-choice-btn ${selected ? 'selected' : ''}`}
                    onClick={() => toggleLanguage(opt.value)}
                  >
                    <span className="onboarding-choice-title">{opt.label}</span>
                    <span className="onboarding-choice-desc">{opt.summary}</span>
                  </button>
                );
              })}
            </div>
            {languageHint && (
              <p className="onboarding-inline-hint" role="status">
                {languageHint}
              </p>
            )}
          </section>

          <section className="onboarding-section">
            <h2 className="subheading">3. Cấp độ hiện tại</h2>
            <div className="segmented-row segmented-compact" role="radiogroup" aria-label="Chọn cấp độ">
              {TARGET_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  role="radio"
                  aria-checked={targetLevel === lvl}
                  className={`segmented-item ${targetLevel === lvl ? 'active' : ''}`}
                  onClick={() => setTargetLevel(lvl)}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </section>

          <div className="onboarding-footer">
            <div className="onboarding-match-summary">
              Có <strong>{matchedCount}</strong> khóa ôn cốt lõi khớp với lựa chọn của bạn.
            </div>
            <div className="onboarding-footer-actions">
              {isEditMode && onCancel ? (
                <button type="button" className="btn-secondary-surface" onClick={onCancel}>
                  Hủy thay đổi
                </button>
              ) : (
                <button type="button" className="btn-text-action" onClick={handleSkip}>
                  Bỏ qua, tự chọn sau
                </button>
              )}
              <button type="submit" className="btn-primary-cobalt">
                {isEditMode ? 'Lưu mục tiêu' : 'Lưu mục tiêu và vào học'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

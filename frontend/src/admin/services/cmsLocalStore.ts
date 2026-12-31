import type {
  StudyCourse,
  StudyCourseLessonItem,
  StudyCourseVisibility,
} from '../../data/demoData';
import type { LessonDetailDto } from '../../types/api';
import type { AdminCourseRecord, AdminLessonRecord } from '../types/admin';

const COURSES_STORAGE_KEY = 'fs_admin_cms_courses_v2';
const LESSONS_STORAGE_KEY = 'fs_admin_cms_lessons_v2';
const LEGACY_COURSES_STORAGE_KEY = 'fs_admin_cms_courses_v1';
const LEGACY_LESSONS_STORAGE_KEY = 'fs_admin_cms_lessons_v1';

function cleanupLegacyCmsKeys(): void {
  try {
    localStorage.removeItem(LEGACY_COURSES_STORAGE_KEY);
    localStorage.removeItem(LEGACY_LESSONS_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function clearStoredAdminCms(): void {
  try {
    localStorage.removeItem(LEGACY_COURSES_STORAGE_KEY);
    localStorage.removeItem(LEGACY_LESSONS_STORAGE_KEY);
    localStorage.removeItem(COURSES_STORAGE_KEY);
    localStorage.removeItem(LESSONS_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function loadStoredAdminCourses(fallback: AdminCourseRecord[]): AdminCourseRecord[] {
  cleanupLegacyCmsKeys();
  try {
    const raw = localStorage.getItem(COURSES_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as AdminCourseRecord[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function saveStoredAdminCourses(courses: AdminCourseRecord[]): void {
  cleanupLegacyCmsKeys();
  try {
    localStorage.setItem(COURSES_STORAGE_KEY, JSON.stringify(courses));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadStoredAdminLessons(fallback: AdminLessonRecord[]): AdminLessonRecord[] {
  cleanupLegacyCmsKeys();
  try {
    const raw = localStorage.getItem(LESSONS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as AdminLessonRecord[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function saveStoredAdminLessons(lessons: AdminLessonRecord[]): void {
  cleanupLegacyCmsKeys();
  try {
    localStorage.setItem(LESSONS_STORAGE_KEY, JSON.stringify(lessons));
  } catch {
    // Ignore storage quota errors
  }
}

export function hasStoredAdminCms(): boolean {
  cleanupLegacyCmsKeys();
  try {
    return Boolean(
      localStorage.getItem(COURSES_STORAGE_KEY) || localStorage.getItem(LESSONS_STORAGE_KEY)
    );
  } catch {
    return false;
  }
}

export function syncLessonCourseLinks(
  courses: AdminCourseRecord[],
  lesson: AdminLessonRecord,
  previousSlug?: string
): AdminCourseRecord[] {
  const targetCourseIds = new Set(lesson.linkedCourseIds || []);
  return courses.map((course) => {
    if (course.category === 'COMPANY' || course.visibility !== 'CORE') {
      return course;
    }
    const shouldLink = targetCourseIds.has(course.id) || targetCourseIds.has(course.slug);
    const filtered = course.curriculum.filter(
      (item) =>
        item.lessonId !== lesson.id &&
        item.lessonSlug !== lesson.slug &&
        (!previousSlug || item.lessonSlug !== previousSlug)
    );
    if (shouldLink) {
      const existingItem = course.curriculum.find(
        (item) =>
          item.lessonId === lesson.id ||
          item.lessonSlug === lesson.slug ||
          (previousSlug && item.lessonSlug === previousSlug)
      );
      const nextItem = {
        lessonId: lesson.id,
        lessonSlug: lesson.slug,
        lessonTitle: lesson.title,
        chapterTitle: existingItem?.chapterTitle || `Chuyên đề: ${lesson.trackLabel}`,
        sortOrder: existingItem?.sortOrder || filtered.length + 1,
      };
      const merged = [...filtered, nextItem]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((item, idx) => ({ ...item, sortOrder: idx + 1 }));
      return { ...course, curriculum: merged };
    }
    if (filtered.length !== course.curriculum.length) {
      return {
        ...course,
        curriculum: filtered.map((item, idx) => ({ ...item, sortOrder: idx + 1 })),
      };
    }
    return course;
  });
}

function isVisibleToLearners(course: {
  category?: string;
  visibility: string;
  publishStatus?: string;
  reviewStatus?: string;
}): boolean {
  if (course.visibility === 'COMPANY_PRIVATE') return false;
  if (course.publishStatus && course.publishStatus !== 'PUBLISHED') return false;
  const isCompany = course.category === 'COMPANY' || course.visibility !== 'CORE';
  if (isCompany && course.reviewStatus && course.reviewStatus !== 'APPROVED') return false;
  return true;
}

export function applyLocalCmsToStudyCourses(baseCourses: StudyCourse[]): StudyCourse[] {
  const baseBySlug = new Map(baseCourses.map((c) => [c.slug, c]));
  const mergedBySlug = new Map<string, StudyCourse>();

  for (const base of baseCourses) {
    if (isVisibleToLearners(base)) {
      mergedBySlug.set(base.slug, base);
    }
  }

  if (!hasStoredAdminCms()) {
    return Array.from(mergedBySlug.values());
  }

  const storedCourses = loadStoredAdminCourses([]);
  const storedLessons = loadStoredAdminLessons([]);
  const lessonBySlug = new Map(storedLessons.map((l) => [l.slug, l]));

  for (const adminCourse of storedCourses) {
    if (!isVisibleToLearners(adminCourse)) {
      mergedBySlug.delete(adminCourse.slug);
      continue;
    }
    const base = baseBySlug.get(adminCourse.slug);
    const mappedLessons: StudyCourseLessonItem[] = adminCourse.curriculum.map((item, idx) => {
      const cmsLesson = lessonBySlug.get(item.lessonSlug);
      const baseLesson = base?.lessons.find((bl) => bl.lessonSlug === item.lessonSlug);
      return {
        id: baseLesson?.id || `${adminCourse.id}-l-${idx + 1}`,
        chapterTitle: item.chapterTitle || baseLesson?.chapterTitle || `Phần ${idx + 1}`,
        title: cmsLesson?.title || item.lessonTitle || baseLesson?.title || item.lessonSlug,
        lessonSlug: item.lessonSlug,
        durationMinutes: baseLesson?.durationMinutes || 35,
        languageLabel: baseLesson?.languageLabel || adminCourse.primaryLanguage || 'Java 21',
        judge0LanguageId:
          cmsLesson?.exercises?.[0]?.judge0LanguageId || baseLesson?.judge0LanguageId || 62,
        summary: cmsLesson?.exercises?.[0]?.prompt || baseLesson?.summary || adminCourse.summary,
        starterFilesOverride:
          cmsLesson?.exercises?.[0]?.starterFiles || baseLesson?.starterFilesOverride,
        exercises:
          cmsLesson && cmsLesson.exercises.length > 0
            ? cmsLesson.exercises.map((ex) => ({
                id: ex.id,
                title: ex.title,
                summary: ex.prompt,
                durationMinutes: 25,
                languageLabel:
                  ex.engine === 'DEVOPS_PTY_SANDBOX'
                    ? 'Linux DevOps Terminal'
                    : ex.judge0LanguageId === 74
                      ? 'TypeScript'
                      : ex.judge0LanguageId === 82
                        ? 'PostgreSQL SQL'
                        : 'Java 21',
                judge0LanguageId: ex.judge0LanguageId || 62,
                executionMode: ex.engine,
                checklist: ex.checklist,
                starterFilesOverride: ex.starterFiles,
              }))
            : baseLesson?.exercises,
      };
    });

    mergedBySlug.set(adminCourse.slug, {
      id: adminCourse.id,
      slug: adminCourse.slug,
      category: adminCourse.category,
      visibility: adminCourse.visibility as StudyCourseVisibility,
      title: adminCourse.title,
      summary: adminCourse.summary,
      targetRole: adminCourse.targetRole || null,
      primaryLanguage: adminCourse.primaryLanguage || 'Java 21',
      targetCompany: adminCourse.targetCompany || null,
      level: adminCourse.level,
      estimatedHours: adminCourse.estimatedHours,
      coverImage: base?.coverImage,
      publishStatus: adminCourse.publishStatus,
      reviewStatus: adminCourse.reviewStatus,
      reviewedReason: adminCourse.reviewedReason,
      outcomes: adminCourse.outcomes,
      linkedQuestionBankId: base?.linkedQuestionBankId || 'bank-vietfin-java',
      lessons: mappedLessons,
    });
  }

  return Array.from(mergedBySlug.values());
}

export function applyLocalCmsToLessonDetail(
  lessonSlug: string,
  fallback?: LessonDetailDto
): LessonDetailDto | undefined {
  if (!hasStoredAdminCms()) return fallback;
  const storedLessons = loadStoredAdminLessons([]);
  const match = storedLessons.find((l) => l.slug === lessonSlug);
  if (!match) return fallback;

  const firstEx = match.exercises[0];
  return {
    id: match.id,
    courseSlug: match.trackLabel || fallback?.courseSlug || '2-backend',
    moduleTitle: fallback?.moduleTitle || `Chuyên đề: ${match.trackLabel || '2-backend'}`,
    slug: match.slug,
    title: match.title,
    durationMinutes: fallback?.durationMinutes || 35,
    videoStatus: match.videoStatus,
    videoUrl: match.videoUrl || null,
    sourcePath: match.sourceFilePath || fallback?.sourcePath || 'CMS / Admin Managed',
    readingMarkdown: match.markdownContent,
    labEnvironment:
      firstEx?.engine === 'DEVOPS_PTY_SANDBOX'
        ? 'linux-devops'
        : fallback?.labEnvironment || 'java-gradle',
    labChecklist: firstEx?.checklist || fallback?.labChecklist || [],
    starterFiles: firstEx?.starterFiles || fallback?.starterFiles || {},
    quizzes: match.quizzes.map((q) => ({
      id: q.id,
      question: q.question,
      options: q.options,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
    })),
    exercises: match.exercises.map((ex, idx) => ({
      id: ex.id,
      lessonSlug: match.slug,
      sortOrder: idx + 1,
      title: ex.title,
      summary: ex.prompt,
      executionMode: ex.engine,
      judge0LanguageId: ex.judge0LanguageId || 62,
      languageLabel:
        ex.engine === 'DEVOPS_PTY_SANDBOX'
          ? 'Linux DevOps Terminal'
          : ex.judge0LanguageId === 74
            ? 'TypeScript'
            : ex.judge0LanguageId === 82
              ? 'PostgreSQL SQL'
              : 'Java 21',
      durationMinutes: 25,
      checklist: ex.checklist,
      starterFiles: ex.starterFiles,
      verificationRules: [],
      linuxCommands: ex.verificationCommand ? [ex.verificationCommand] : [],
      sampleStdin: '',
      expectedOutput: '',
    })),
  };
}

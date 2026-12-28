import type { StudyCourse } from '../data/demoData';

const COVER_BASE = '/course-covers';

export function getCourseCoverImage(course: StudyCourse): string {
  if (course.coverImage) {
    return course.coverImage;
  }

  const haystack = [
    course.id,
    course.slug,
    course.targetCompany || '',
    course.targetRole || '',
    course.primaryLanguage || '',
    course.title,
  ]
    .join(' ')
    .toLowerCase();

  if (course.visibility === 'COMPANY_PUBLIC' || course.category === 'COMPANY') {
    if (
      haystack.includes('vietfin') ||
      haystack.includes('apexpay') ||
      haystack.includes('fintech') ||
      haystack.includes('pay')
    ) {
      return `${COVER_BASE}/company-fintech.jpg`;
    }
    return `${COVER_BASE}/company-cloud.jpg`;
  }

  if (
    haystack.includes('sql') ||
    haystack.includes('postgres') ||
    haystack.includes('database')
  ) {
    return `${COVER_BASE}/database-sql.jpg`;
  }

  if (
    haystack.includes('devops') ||
    haystack.includes('docker') ||
    haystack.includes('ci-cd') ||
    haystack.includes('ci/cd') ||
    haystack.includes('linux')
  ) {
    return `${COVER_BASE}/devops-cloud.jpg`;
  }

  if (
    haystack.includes('fullstack') ||
    haystack.includes('architect') ||
    haystack.includes('system design')
  ) {
    return `${COVER_BASE}/fullstack-architect.jpg`;
  }

  if (
    haystack.includes('frontend') ||
    haystack.includes('react') ||
    haystack.includes('typescript') ||
    haystack.includes('javascript')
  ) {
    return `${COVER_BASE}/frontend-react.jpg`;
  }

  return `${COVER_BASE}/backend-java.jpg`;
}

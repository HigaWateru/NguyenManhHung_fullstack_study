import { CourseCatalogView } from '../components/CourseCatalogView';
import type {
  CourseStepKind,
  LearnerPreferences,
  StudyCourse,
} from '../data/demoData';

interface CoursesPageProps {
  courses: StudyCourse[];
  selectedCourseId: string | null;
  activeCourseId: string;
  completedCourseLessons: string[];
  preferences: LearnerPreferences | null;
  onEditPreferences: () => void;
  onSelectCourse: (courseId: string | null) => void;
  onStartLesson: (course: StudyCourse, lessonIndex: number, initialKind?: CourseStepKind) => void;
  onStartCapstoneExam: (course: StudyCourse) => void;
}

export function CoursesPage(props: CoursesPageProps) {
  return <CourseCatalogView {...props} />;
}

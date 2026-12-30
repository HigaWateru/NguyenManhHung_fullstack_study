import { ProgressView } from '../components/ProgressView';
import type { InterviewHistoryItem, SkillTrackStat } from '../data/demoData';
import type { FlashcardDto } from '../types/api';

interface ProgressPageProps {
  skillStats: SkillTrackStat[];
  flashcards: FlashcardDto[];
  interviewHistory: InterviewHistoryItem[];
  passedExercisesCount?: number;
  dueFlashcardsCount?: number;
  onRateFlashcard: (cardId: string, rating: 'again' | 'hard' | 'good' | 'easy') => void;
  onOpenKbLesson: (lessonSlug: string) => void;
}

export function ProgressPage(props: ProgressPageProps) {
  return <ProgressView {...props} />;
}

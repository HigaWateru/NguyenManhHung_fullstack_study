import { QuestionBankView } from '../components/QuestionBankView';
import type {
  HrStageKind,
  QuestionBankPack,
  RecruiterCandidateRow,
} from '../data/demoData';

interface QuestionBankPageProps {
  packs: QuestionBankPack[];
  candidates: RecruiterCandidateRow[];
  onStartPack: (pack: QuestionBankPack) => void;
  onUpdateCandidateStage: (candidateId: string, nextStage: HrStageKind) => void;
  onCreatePack: (created: QuestionBankPack) => void;
}

export function QuestionBankPage(props: QuestionBankPageProps) {
  return <QuestionBankView {...props} />;
}

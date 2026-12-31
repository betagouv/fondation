import { currentPosteLabel } from '../utils/magistrat-poste.utils';
import { GradeAndPoste } from '@/shared/components/GradeAndPoste';
import type { FoundMagistrat } from '@queries/magistrats.queries';

export function MagistratGradeAndPoste(props: Pick<FoundMagistrat, 'currentPoste' | 'grade'>) {
  const poste = currentPosteLabel(props.currentPoste);
  return poste ? <GradeAndPoste grade={props.grade} poste={poste} /> : props.grade;
}

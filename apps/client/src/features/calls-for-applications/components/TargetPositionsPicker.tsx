import Button from '@codegouvfr/react-dsfr/Button';
import Input from '@codegouvfr/react-dsfr/Input';
import Select from '@codegouvfr/react-dsfr/Select';
import { useRef } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { RequiredLabel } from '@/shared/ui/required-label';
import type { CreateCallForApplicationsDto, FoundCallForApplicationsFormDto } from '@api/types';

import { GuidelinesAdaptationTag } from './GuidelinesAdaptationTag';

type TargetPost = NonNullable<CreateCallForApplicationsDto['targetPositions']>[number];
type Form = Pick<FoundCallForApplicationsFormDto, 'positionPrecisionMaxLength' | 'targetPositions'>;
type PostOption = Form['targetPositions'][number];

/** a post of the form: its key tells apart the new ones that have no id yet */
export type DraftPost = TargetPost & { key: string; label: string };

function isPostOf(option: PostOption, post: Pick<TargetPost, 'chamber' | 'position' | 'profiled'>): boolean {
  return (
    option.position.id === post.position &&
    (option.chamber?.id ?? null) === post.chamber &&
    option.profiled === post.profiled
  );
}

/** the posts in the order the form offers them and in the order of the clicks within one option */
export function sortedPosts<T extends Pick<TargetPost, 'chamber' | 'position' | 'profiled'>>(
  posts: readonly T[],
  options: readonly PostOption[],
): T[] {
  const rankOf = (post: T) => options.findIndex((option) => isPostOf(option, post));
  return posts.toSorted((a, b) => rankOf(a) - rankOf(b));
}

function TargetPostCard(props: {
  form: Form;
  /** "Conseiller (profilé) n° 2" among several posts of the same name */
  name: string;
  onChange: (change: Partial<DraftPost>) => void;
  onRemove: () => void;
  post: DraftPost;
  precisionRequired: boolean;
}) {
  const { onChange, post } = props;
  return (
    <fieldset className="fr-m-0 fr-p-4v flex flex-col gap-3 border border-(--border-default-grey)">
      <legend className="fr-sr-only">{props.name}</legend>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p aria-hidden className="fr-mb-0 font-bold">
          {post.label}
        </p>
        <div className="flex items-center gap-2">
          <GuidelinesAdaptationTag
            onToggle={() => onChange({ adaptsGuidelines: !post.adaptsGuidelines })}
            pressed={post.adaptsGuidelines}
            target={props.name}
          />
          <Button
            iconId="fr-icon-delete-line"
            nativeButtonProps={{ type: 'button' }}
            onClick={props.onRemove}
            priority="tertiary no outline"
            size="small"
          >
            <FormattedMessage defaultMessage="Retirer" /> <span className="fr-sr-only">{props.name}</span>
          </Button>
        </div>
      </div>
      {post.profiled && (
        <Input
          className="fr-mb-0"
          hintText={
            props.precisionRequired ? undefined : <FormattedMessage defaultMessage="Précision facultative" />
          }
          label={
            <>
              <FormattedMessage defaultMessage="Précision du poste profilé" />
              {props.precisionRequired && <RequiredLabel />}
            </>
          }
          nativeTextAreaProps={{
            maxLength: props.form.positionPrecisionMaxLength,
            onChange: (event) => onChange({ precision: event.target.value }),
            required: props.precisionRequired,
            rows: 3,
            value: post.precision ?? '',
          }}
          textArea
        />
      )}
    </fieldset>
  );
}

export function TargetPositionsPicker(props: {
  form: Form;
  onChange: (posts: DraftPost[]) => void;
  posts: readonly DraftPost[];
  /** the document of the call prints each precision */
  precisionRequired: boolean;
  /** a saved post removed then added again by mistake keeps its applications and its values */
  saved: readonly DraftPost[];
}) {
  const { formatMessage } = useIntl();
  const { form, onChange, posts } = props;
  // a post removed takes its card away: the focus goes back to the list that adds one
  const addList = useRef<HTMLSelectElement>(null);
  const shown = sortedPosts(posts, form.targetPositions);
  const isTaken = (option: PostOption) => !option.repeatable && posts.some((post) => isPostOf(option, post));

  const postOf = (option: PostOption): DraftPost =>
    props.saved.find((post) => isPostOf(option, post) && !posts.some(({ key }) => key === post.key)) ?? {
      adaptsGuidelines: false,
      chamber: option.chamber?.id ?? null,
      id: null,
      key: crypto.randomUUID(),
      label: option.label,
      position: option.position.id,
      precision: null,
      profiled: option.profiled,
    };

  return (
    <div className="flex flex-col gap-4">
      <Select
        className="fr-mb-0"
        hint={
          <FormattedMessage defaultMessage="Choisissez les postes un à un. Un poste profilé peut être ajouté plusieurs fois, chacun avec sa propre précision" />
        }
        label={
          <RequiredLabel>
            <span className="font-bold">
              <FormattedMessage defaultMessage="Postes cibles" />
            </span>
          </RequiredLabel>
        }
        nativeSelectProps={{
          onChange: (event) => {
            const option = form.targetPositions[Number(event.target.value)];
            if (option) onChange([...posts, postOf(option)]);
          },
          ref: addList,
          value: '',
        }}
      >
        <option disabled hidden value="">
          {formatMessage({ defaultMessage: 'Ajouter un poste' })}
        </option>
        {form.targetPositions.map((option, index) => (
          <option disabled={isTaken(option)} key={option.label} value={index}>
            {option.label}
          </option>
        ))}
      </Select>
      {shown.map((post) => {
        const same = shown.filter(({ label }) => label === post.label);
        return (
          <TargetPostCard
            form={form}
            key={post.key}
            name={
              same.length > 1
                ? formatMessage(
                    { defaultMessage: '{label} n° {rank}' },
                    { label: post.label, rank: same.indexOf(post) + 1 },
                  )
                : post.label
            }
            onChange={(change) =>
              onChange(posts.map((line) => (line.key === post.key ? { ...line, ...change } : line)))
            }
            onRemove={() => {
              onChange(posts.filter(({ key }) => key !== post.key));
              addList.current?.focus();
            }}
            post={post}
            precisionRequired={props.precisionRequired}
          />
        );
      })}
    </div>
  );
}

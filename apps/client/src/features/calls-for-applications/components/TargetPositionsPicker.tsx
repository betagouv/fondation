import Button from '@codegouvfr/react-dsfr/Button';
import Input from '@codegouvfr/react-dsfr/Input';
import Select from '@codegouvfr/react-dsfr/Select';
import { useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { RequiredLabel } from '@/shared/ui/required-label';
import { Tooltip } from '@/shared/ui/tooltip';
import { requiresElision } from '@/utils/string.utils';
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

function TargetPostFields(props: {
  form: Form;
  isTaken: (option: PostOption) => boolean;
  /** the profiled posts other lines of the call already name */
  namedProfiledPostIds: readonly string[];
  /** "Conseiller (profilé) n° 2" among several posts of the same name */
  name: string;
  onChange: (
    change:
      | Pick<DraftPost, 'adaptsGuidelines'>
      | Pick<DraftPost, 'precision'>
      | Pick<DraftPost, 'precision' | 'profiledPostId'>,
  ) => void;
  onPick: (option: PostOption) => void;
  onRemove: () => void;
  /** null until the list picks its post */
  post: DraftPost | null;
  precisionRequired: boolean;
}) {
  const { formatMessage } = useIntl();
  const { onChange, post } = props;
  const picked = post ? props.form.targetPositions.findIndex((option) => isPostOf(option, post)) : -1;
  const knownPosts = props.form.targetPositions[picked]?.profiledPosts ?? [];
  const removal = post
    ? formatMessage(
        { defaultMessage: 'Retirer le poste {elided, select, true {d’} other {de }}{name}' },
        { elided: requiresElision(props.name), name: props.name },
      )
    : formatMessage({ defaultMessage: 'Retirer {name}' }, { name: props.name });

  return (
    <fieldset className="fr-m-0 fr-p-0 flex flex-col gap-3 border-0">
      <legend className="fr-sr-only">{props.name}</legend>
      <div className="flex items-end gap-2">
        <Select
          className="fr-mb-0 grow"
          label={
            <span className="fr-sr-only">
              <FormattedMessage defaultMessage="Intitulé du poste" />
            </span>
          }
          nativeSelectProps={{
            onChange: (event) => {
              const option = props.form.targetPositions[Number(event.target.value)];
              if (option) props.onPick(option);
            },
            value: picked === -1 ? '' : picked,
          }}
        >
          <option disabled hidden value="">
            {formatMessage({ defaultMessage: 'Choisir un poste' })}
          </option>
          {props.form.targetPositions.map((option, index) => (
            <option disabled={index !== picked && props.isTaken(option)} key={option.label} value={index}>
              {option.label}
            </option>
          ))}
        </Select>
        <Tooltip isVisualOnly label={removal}>
          <Button
            className="max-h-10! min-h-10! w-10! max-w-10! items-center justify-center p-0! text-(--text-default-error)! before:m-0!"
            iconId="fr-icon-delete-line"
            nativeButtonProps={{ type: 'button' }}
            onClick={props.onRemove}
            priority="tertiary"
            size="small"
          >
            <span className="fr-sr-only">{removal}</span>
          </Button>
        </Tooltip>
      </div>
      {post?.profiled && knownPosts.length > 0 && (
        <Select
          className="fr-mb-0"
          hint={
            <FormattedMessage defaultMessage="Un poste déjà proposé par un autre appel garde ses candidatures d'un appel à l'autre" />
          }
          label={<FormattedMessage defaultMessage="Poste profilé" />}
          nativeSelectProps={{
            onChange: (event) => {
              const known = knownPosts.find(({ id }) => id === event.target.value);
              onChange({ precision: known?.precision ?? null, profiledPostId: known?.id ?? null });
            },
            value: post.profiledPostId ?? '',
          }}
        >
          <option value="">{formatMessage({ defaultMessage: 'Nouveau poste' })}</option>
          {knownPosts.map((known) => (
            <option
              disabled={known.id !== post.profiledPostId && props.namedProfiledPostIds.includes(known.id)}
              key={known.id}
              value={known.id}
            >
              {known.precision}
            </option>
          ))}
        </Select>
      )}
      {post?.profiled && (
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
      {post && (
        <GuidelinesAdaptationTag
          onToggle={() => onChange({ adaptsGuidelines: !post.adaptsGuidelines })}
          pressed={post.adaptsGuidelines}
          target={props.name}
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
}) {
  const { formatMessage } = useIntl();
  const { form, onChange, posts } = props;
  // a post removed takes the focus with it: it goes to the button that adds one
  const addButton = useRef<HTMLButtonElement>(null);
  // the lists that have not picked their post yet: the call does not hold them
  const [blanks, setBlanks] = useState<string[]>(() => (posts.length === 0 ? [crypto.randomUUID()] : []));
  const isTaken = (option: PostOption) => !option.repeatable && posts.some((post) => isPostOf(option, post));
  const lines = [
    ...posts.map((post) => ({ key: post.key, label: post.label, post })),
    ...blanks.map((key) => ({
      key,
      label: formatMessage({ defaultMessage: 'le poste à choisir' }),
      post: null,
    })),
  ];

  return (
    <fieldset className="fr-m-0 fr-p-0 flex flex-col gap-4 border-0">
      <legend className="fr-label fr-mb-2v p-0">
        <RequiredLabel>
          <span className="font-bold">
            <FormattedMessage defaultMessage="Postes cibles" />
          </span>
        </RequiredLabel>
        <span className="fr-hint-text">
          <FormattedMessage defaultMessage="Un poste profilé peut être ajouté plusieurs fois, chacun avec sa propre précision" />
        </span>
      </legend>
      {lines.map(({ key, label, post }) => {
        const same = lines.filter((line) => line.label === label);
        return (
          <TargetPostFields
            form={form}
            isTaken={isTaken}
            key={key}
            namedProfiledPostIds={posts.flatMap(({ profiledPostId }) =>
              profiledPostId ? [profiledPostId] : [],
            )}
            name={
              same.length > 1
                ? formatMessage(
                    { defaultMessage: '{label} n° {rank}' },
                    { label, rank: same.findIndex((line) => line.key === key) + 1 },
                  )
                : label
            }
            onChange={(change) =>
              onChange(posts.map((line) => (line.key === key ? { ...line, ...change } : line)))
            }
            onPick={(option) => {
              const picked = {
                chamber: option.chamber?.id ?? null,
                // the API gives back its id to a post not profiled picked again
                id: null,
                label: option.label,
                position: option.position.id,
                profiled: option.profiled,
                profiledPostId: null,
              };
              if (post)
                return onChange(
                  posts.map((line) =>
                    line.key === key
                      ? { ...line, ...picked, precision: option.profiled ? line.precision : null }
                      : line,
                  ),
                );
              setBlanks(blanks.filter((blank) => blank !== key));
              onChange([...posts, { ...picked, adaptsGuidelines: false, key, precision: null }]);
            }}
            onRemove={() => {
              if (post) onChange(posts.filter((line) => line.key !== key));
              else setBlanks(blanks.filter((blank) => blank !== key));
              addButton.current?.focus();
            }}
            post={post}
            precisionRequired={props.precisionRequired}
          />
        );
      })}
      <div>
        <Button
          className="btn-compact"
          iconId="fr-icon-add-line"
          nativeButtonProps={{ type: 'button' }}
          onClick={() => setBlanks([...blanks, crypto.randomUUID()])}
          priority="secondary"
          ref={addButton}
          size="small"
        >
          <FormattedMessage defaultMessage="Ajouter un poste" />
        </Button>
      </div>
    </fieldset>
  );
}

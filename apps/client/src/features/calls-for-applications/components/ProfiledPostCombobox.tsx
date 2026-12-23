import Button from '@codegouvfr/react-dsfr/Button';
import { useEffect, useId, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import {
  ComboboxContent,
  ComboboxItem,
  ComboboxList,
  ComboboxRoot,
  ComboboxRow,
  ComboboxSearchInput,
} from '@/shared/ui/combobox';
import { RequiredLabel } from '@/shared/ui/required-label';
import { SearchInput } from '@/shared/ui/search-input/SearchInput';
import { useToasts } from '@/shared/ui/toast';
import { formatLongDateOnly } from '@/utils/date-only.util';
import { ValidationError } from '@/utils/validation-error';
import type { FoundCallForApplicationsFormDto } from '@api/types';
import {
  useRestoreProfiledPostMutation,
  useWithdrawProfiledPostMutation,
} from '@queries/calls-for-applications.queries';

type KnownPost = FoundCallForApplicationsFormDto['targetPositions'][number]['profiledPosts'][number];
type Entry = KnownPost | { id: typeof TYPED_PRECISION; lastCall: null; precision: string };
type Choice = { action: 'PICK' | 'WITHDRAW'; entry: Entry };
type Line = { precision: string | null; profiledPostId: string | null };

const TYPED_PRECISION = 'TYPED';

// TODO: see precisionKeyOf
const keyOf = (precision: string) => precision.replace(/\s+/g, ' ').trim().toLocaleLowerCase('fr');

export function ProfiledPostCombobox(
  props: Line & {
    maxLength: number;
    onChange: (line: Line) => void;
    required: boolean;
    suggested: readonly KnownPost[];
    titleInSentence: string;
  },
) {
  const { formatMessage } = useIntl();
  const id = useId();
  const toasts = useToasts();
  const withdrawal = useWithdrawProfiledPostMutation();
  const restoration = useRestoreProfiledPostMutation();
  const [typed, setTyped] = useState('');
  const [isHighlighted, setIsHighlighted] = useState(false);
  const [isPicking, setIsPicking] = useState(false);
  const [correction, setCorrection] = useState<string | null>(null);
  // the field and the sentence replace each other so the focus has to follow
  const container = useRef<HTMLDivElement>(null);
  const focusNext = useRef<'correct' | 'field' | 'pick' | null>(null);
  useEffect(() => {
    if (!focusNext.current) return;
    const field = container.current?.querySelector('input');
    if (focusNext.current === 'field') {
      field?.focus();
      // typing replaces a long precision whole even where the field cuts it
      if (isPicking) field?.select();
    } else container.current?.querySelector<HTMLElement>(`[data-focus="${focusNext.current}"]`)?.focus();
    focusNext.current = null;
  });

  const exact = props.suggested.find(({ precision }) => keyOf(precision) === keyOf(typed));
  const entries: Entry[] = [
    ...props.suggested,
    ...(typed.trim() && !exact
      ? [{ id: TYPED_PRECISION, lastCall: null, precision: typed.trim() } as const]
      : []),
  ];

  const choose = (line: Line, focus: 'pick' | null) => {
    props.onChange(line);
    setTyped('');
    setIsHighlighted(false);
    setIsPicking(false);
    focusNext.current = focus;
  };
  const commitTyped = (focus: 'pick' | null) => {
    if (
      isPicking &&
      props.precision &&
      // the suggestions may name the post otherwise or no longer offer it
      (keyOf(typed) === keyOf(props.precision) ||
        // the document prints the precision
        (!typed.trim() && props.required))
    )
      return choose({ precision: props.precision, profiledPostId: props.profiledPostId }, focus);
    if (typed.trim())
      return choose(
        exact
          ? { precision: exact.precision, profiledPostId: exact.id }
          : { precision: typed.trim(), profiledPostId: null },
        focus,
      );
    if (isPicking) choose({ precision: null, profiledPostId: null }, null);
  };
  const restore = (post: KnownPost, withdrawalToastId: string) =>
    restoration.mutate(post.id, {
      onError: (error) =>
        toasts.error({
          description:
            ValidationError.messageOf(error) ??
            formatMessage({ defaultMessage: 'Réessayez et prévenez le support si cela persiste.' }),
          title: formatMessage({ defaultMessage: "Le poste n'a pas été proposé à nouveau" }),
        }),
      onSuccess: () => {
        toasts.close(withdrawalToastId);
        // the button of the closed toast held the focus
        container.current?.querySelector<HTMLElement>('input, [data-focus="pick"]')?.focus();
        toasts.success({
          title: formatMessage(
            { defaultMessage: '« {precision} » est de nouveau proposé aux prochains appels' },
            { precision: post.precision },
          ),
        });
      },
    });
  const withdraw = (post: KnownPost) =>
    withdrawal.mutate(post.id, {
      onError: (error) =>
        toasts.error({
          description:
            ValidationError.messageOf(error) ??
            formatMessage({ defaultMessage: 'Réessayez et prévenez le support si cela persiste.' }),
          title: formatMessage({ defaultMessage: "Le poste n'a pas été retiré de la liste" }),
        }),
      onSuccess: () => {
        const toastId = toasts.success({
          action: {
            label: formatMessage({ defaultMessage: 'Annuler' }),
            onClick: () => restore(post, toastId),
          },
          title: formatMessage(
            { defaultMessage: "« {precision} » n'est plus proposé aux prochains appels" },
            { precision: post.precision },
          ),
        });
      },
    });

  const closeCorrection = () => {
    setCorrection(null);
    focusNext.current = 'correct';
  };
  const validateCorrection = () => {
    if (!correction?.trim()) return;
    props.onChange({ precision: correction.trim(), profiledPostId: props.profiledPostId });
    closeCorrection();
  };

  if (props.precision && correction !== null)
    return (
      <div className="flex flex-col gap-2" ref={container}>
        <div className="fr-input-group fr-mb-0">
          <label className="fr-label" htmlFor={id}>
            <FormattedMessage defaultMessage="Intitulé corrigé" />
          </label>
          <SearchInput
            className="fr-mt-1w"
            id={id}
            inputProps={{
              maxLength: props.maxLength,
              onKeyDown: (event) => {
                if (event.key === 'Escape') closeCorrection();
                if (event.key !== 'Enter') return;
                event.preventDefault();
                validateCorrection();
              },
            }}
            landmark={false}
            onChange={setCorrection}
            onClear={() => setCorrection('')}
            placeholder={formatMessage({ defaultMessage: "Saisir l'intitulé corrigé" })}
            value={correction}
          />
        </div>
        <div className="flex gap-2">
          <Button
            disabled={!correction.trim()}
            nativeButtonProps={{ type: 'button' }}
            onClick={validateCorrection}
            size="small"
          >
            <FormattedMessage defaultMessage="Valider la correction" />
          </Button>
          <Button
            nativeButtonProps={{ type: 'button' }}
            onClick={closeCorrection}
            priority="secondary"
            size="small"
          >
            <FormattedMessage defaultMessage="Annuler" />
          </Button>
        </div>
      </div>
    );

  if (props.precision && !isPicking)
    return (
      <div ref={container}>
        <p className="fr-mb-0">
          <FormattedMessage
            defaultMessage="L'appel vise un {title} {precision}."
            values={{
              precision: (
                <span className="font-medium underline decoration-(--border-plain-blue-france) decoration-1 underline-offset-4">
                  {props.precision}
                </span>
              ),
              title: props.titleInSentence,
            }}
          />
          {props.profiledPostId && (
            <button
              aria-label={formatMessage(
                { defaultMessage: "Corriger l'intitulé « {precision} »" },
                { precision: props.precision },
              )}
              className="fr-link fr-link--sm fr-ml-2w"
              data-focus="correct"
              onClick={() => {
                setCorrection(props.precision);
                focusNext.current = 'field';
              }}
              type="button"
            >
              <FormattedMessage defaultMessage="Corriger l'intitulé" />
            </button>
          )}
          <button
            aria-label={formatMessage(
              { defaultMessage: 'Choisir un autre poste que « {precision} »' },
              { precision: props.precision },
            )}
            className="fr-link fr-link--sm fr-ml-2w"
            data-focus="pick"
            onClick={() => {
              setTyped(props.precision ?? '');
              setIsPicking(true);
              focusNext.current = 'field';
            }}
            type="button"
          >
            <FormattedMessage defaultMessage="Choisir un autre poste" />
          </button>
        </p>
      </div>
    );

  return (
    <div className="fr-input-group fr-mb-0" ref={container}>
      <label className="fr-label" htmlFor={id}>
        <FormattedMessage defaultMessage="Intitulé du poste profilé" />
        {props.required && <RequiredLabel />}
        <span className="fr-hint-text">
          <FormattedMessage defaultMessage="Retrouvez le poste d'un appel précédent ou créez-en un" />
        </span>
      </label>
      <ComboboxRoot
        grid
        inputValue={typed}
        items={entries}
        itemToStringLabel={(item: Choice | Entry) => ('entry' in item ? item.entry : item).precision}
        onInputValueChange={(value, details) => {
          // base-ui fills the field with the text of the item chosen
          if (details.reason === 'item-press') return;
          // and empties it on Escape, which cancels the choice of another post
          if (details.reason === 'escape-key' && isPicking)
            return choose({ precision: props.precision, profiledPostId: props.profiledPostId }, 'pick');
          setTyped(value);
        }}
        onItemHighlighted={(value) => setIsHighlighted(value !== undefined)}
        onValueChange={(value) => {
          if (!value) return;
          const { action, entry } = value as Choice;
          if (entry.id === TYPED_PRECISION) return commitTyped('pick');
          if (action === 'WITHDRAW') return withdraw(entry);
          choose({ precision: entry.precision, profiledPostId: entry.id }, 'pick');
        }}
        value={null}
      >
        <div className="fr-mt-1w">
          <ComboboxSearchInput
            id={id}
            maxLength={props.maxLength}
            onBlur={(event) => {
              if (!event.relatedTarget?.closest('[role="grid"]')) commitTyped(null);
            }}
            onClear={() => setTyped('')}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || isHighlighted || (!typed.trim() && !isPicking)) return;
              event.preventDefault();
              commitTyped('pick');
            }}
            placeholder={formatMessage({ defaultMessage: 'Rechercher un poste ou saisir un intitulé' })}
            required={props.required}
          />
        </div>
        <ComboboxContent>
          <ComboboxList>
            {(entry: Entry) => (
              <ComboboxRow className="flex items-stretch" key={entry.id}>
                {entry.id === TYPED_PRECISION ? (
                  <ComboboxItem className="grow text-sm! font-bold" value={{ action: 'PICK', entry }}>
                    <span aria-hidden className="fr-icon-add-line fr-icon--sm fr-mr-1w" />
                    <FormattedMessage
                      defaultMessage="Utiliser l'intitulé « {precision} »"
                      values={{ precision: entry.precision }}
                    />
                  </ComboboxItem>
                ) : (
                  <>
                    <ComboboxItem className="grow text-sm!" value={{ action: 'PICK', entry }}>
                      {entry.precision}
                      {entry.lastCall && (
                        <span className="fr-mt-1v block text-xs text-(--text-mention-grey)">
                          <FormattedMessage
                            defaultMessage="Dernier appel : {date}"
                            values={{ date: formatLongDateOnly(entry.lastCall.publishedOn) }}
                          />
                        </span>
                      )}
                    </ComboboxItem>
                    <ComboboxItem
                      aria-label={formatMessage(
                        { defaultMessage: 'Ne plus proposer « {precision} »' },
                        { precision: entry.precision },
                      )}
                      className="flex shrink-0 items-center gap-1 text-xs! text-(--text-action-high-blue-france) data-highlighted:underline"
                      value={{ action: 'WITHDRAW', entry }}
                    >
                      <span aria-hidden className="fr-icon-eye-off-line fr-icon--sm" />
                      <FormattedMessage defaultMessage="Ne plus proposer" />
                    </ComboboxItem>
                  </>
                )}
              </ComboboxRow>
            )}
          </ComboboxList>
        </ComboboxContent>
      </ComboboxRoot>
    </div>
  );
}

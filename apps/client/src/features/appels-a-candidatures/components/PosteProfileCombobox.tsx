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
  useComboboxFilter,
} from '@/shared/ui/combobox';
import { RequiredLabel } from '@/shared/ui/required-label';
import { SearchInput } from '@/shared/ui/search-input/SearchInput';
import { formatLongDateOnly } from '@/utils/date-only.util';
import { ValidationError } from '@/utils/validation-error';
import type { FoundAppelACandidaturesFormDto } from '@api/types';
import {
  useRestorePosteProfileMutation,
  useWithdrawPosteProfileMutation,
} from '@queries/appels-a-candidatures.queries';

type KnownPoste = FoundAppelACandidaturesFormDto['targetPostes'][number]['postesProfiles'][number];
type Entry = KnownPoste | { id: typeof TYPED_PRECISION; lastAppel: null; precision: string };
type Choice = { action: 'PICK' | 'WITHDRAW'; entry: Entry };
type Line = { posteProfileId: string | null; precision: string | null };
type Notice = { message: string; status: 'FAILED' } | { poste: KnownPoste; status: 'RESTORED' | 'WITHDRAWN' };

const TYPED_PRECISION = 'TYPED';

// TODO: see precisionKeyOf
const keyOf = (precision: string) => precision.replace(/\s+/g, ' ').trim().toLocaleLowerCase('fr');

export function PosteProfileCombobox(
  props: Line & {
    maxLength: number;
    onChange: (line: Line) => void;
    required: boolean;
    suggested: readonly KnownPoste[];
    titleInSentence: string;
  },
) {
  const { formatMessage } = useIntl();
  const id = useId();
  const { contains } = useComboboxFilter();
  const withdrawal = useWithdrawPosteProfileMutation();
  const restoration = useRestorePosteProfileMutation();
  const [typed, setTyped] = useState('');
  const [isHighlighted, setIsHighlighted] = useState(false);
  const [isPicking, setIsPicking] = useState(false);
  const [correction, setCorrection] = useState<{ corrected: string; original: string } | null>(null);
  // a toast would stay under the modal out of sight and out of reach
  const [notice, setNotice] = useState<Notice | null>(null);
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
    ...props.suggested.filter(({ precision }) => contains(precision, typed)),
    ...(typed.trim() && !exact
      ? [{ id: TYPED_PRECISION, lastAppel: null, precision: typed.trim() } as const]
      : []),
  ];
  // the arrows reach as many cells as the list counts items
  const cells = entries.flatMap((entry): Choice[] =>
    entry.id === TYPED_PRECISION
      ? [{ action: 'PICK', entry }]
      : [
          { action: 'PICK', entry },
          { action: 'WITHDRAW', entry },
        ],
  );

  const choose = (line: Line, focus: 'pick' | null) => {
    props.onChange(line);
    setTyped('');
    setIsHighlighted(false);
    setIsPicking(false);
    setNotice(null);
    focusNext.current = focus;
  };
  const typedLine = (): Line | null => {
    if (
      isPicking &&
      props.precision &&
      // the suggestions may name the poste otherwise or no longer offer it
      (keyOf(typed) === keyOf(props.precision) ||
        // the document prints the precision
        (!typed.trim() && props.required))
    )
      // a change of case alone is kept
      return { posteProfileId: props.posteProfileId, precision: typed.trim() || props.precision };
    if (typed.trim())
      return exact
        ? { posteProfileId: exact.id, precision: exact.precision }
        : { posteProfileId: null, precision: typed.trim() };
    return isPicking ? { posteProfileId: null, precision: null } : null;
  };
  const commitTyped = (focus: 'pick' | null) => {
    const line = typedLine();
    if (line) choose(line, line.precision ? focus : null);
  };
  // the field stays until a choice or Enter so that its text and the focus stay where they are
  const keepTyped = () => {
    const line = typedLine();
    if (!line) return;
    props.onChange(line);
    setIsPicking(line.precision !== null);
  };
  const failed = (error: Error, failure: string) =>
    setNotice({
      message: `${failure}. ${
        ValidationError.messageOf(error) ??
        formatMessage({ defaultMessage: 'Réessayez et prévenez le support si cela persiste.' })
      }`,
      status: 'FAILED',
    });
  const restore = (poste: KnownPoste) =>
    restoration.mutate(poste.id, {
      onError: (error) =>
        failed(error, formatMessage({ defaultMessage: "Le poste n'a pas été proposé à nouveau" })),
      onSuccess: () => {
        setNotice({ poste, status: 'RESTORED' });
        // the button that held the focus leaves with the confirmation of the withdrawal
        container.current?.querySelector('input')?.focus();
      },
    });
  const withdraw = (poste: KnownPoste) =>
    withdrawal.mutate(poste.id, {
      onError: (error) =>
        failed(error, formatMessage({ defaultMessage: "Le poste n'a pas été retiré de la liste" })),
      onSuccess: () => setNotice({ poste, status: 'WITHDRAWN' }),
    });

  // a correction counts as it is typed so that saving the appel keeps it
  const correct = (corrected: string, original: string) => {
    setCorrection({ corrected, original });
    props.onChange({ posteProfileId: props.posteProfileId, precision: corrected.trim() || original });
  };
  const closeCorrection = () => {
    setCorrection(null);
    focusNext.current = 'correct';
  };
  const cancelCorrection = (original: string) => {
    props.onChange({ posteProfileId: props.posteProfileId, precision: original });
    closeCorrection();
  };
  const validateCorrection = () => {
    if (correction?.corrected.trim()) closeCorrection();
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
                if (event.key === 'Escape') {
                  // the modal around would close on the same key
                  event.preventDefault();
                  cancelCorrection(correction.original);
                }
                if (event.key !== 'Enter') return;
                event.preventDefault();
                validateCorrection();
              },
            }}
            landmark={false}
            onChange={(corrected) => correct(corrected, correction.original)}
            onClear={() => correct('', correction.original)}
            placeholder={formatMessage({ defaultMessage: "Saisir l'intitulé corrigé" })}
            value={correction.corrected}
          />
        </div>
        <div className="flex gap-2">
          <Button
            disabled={!correction.corrected.trim()}
            nativeButtonProps={{ type: 'button' }}
            onClick={validateCorrection}
            size="small"
          >
            <FormattedMessage defaultMessage="Valider la correction" />
          </Button>
          <Button
            nativeButtonProps={{
              'aria-label': formatMessage({ defaultMessage: 'Annuler la correction' }),
              type: 'button',
            }}
            onClick={() => cancelCorrection(correction.original)}
            priority="secondary"
            size="small"
          >
            <FormattedMessage defaultMessage="Annuler" />
          </Button>
        </div>
      </div>
    );

  const precision = props.precision;
  if (precision && !isPicking)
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
          {props.posteProfileId && (
            <button
              aria-label={formatMessage(
                { defaultMessage: 'Corriger l\'intitulé "{precision}"' },
                { precision: props.precision },
              )}
              className="fr-link fr-link--sm fr-ml-2w"
              data-focus="correct"
              onClick={() => {
                setCorrection({ corrected: precision, original: precision });
                focusNext.current = 'field';
              }}
              type="button"
            >
              <FormattedMessage defaultMessage="Corriger l'intitulé" />
            </button>
          )}
          <button
            aria-label={formatMessage(
              { defaultMessage: 'Choisir un autre poste que "{precision}"' },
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
        filteredItems={cells}
        items={cells}
        itemToStringLabel={(choice: Choice) => choice.entry.precision}
        onInputValueChange={(value, details) => {
          // base-ui fills the field with the text of the item chosen and empties it once the list closes
          if (details.reason === 'item-press' || details.reason === 'input-clear') return;
          // and on Escape which cancels the choice of another poste
          if (details.reason === 'escape-key' && isPicking) {
            // the modal around would close on the same key
            details.event.preventDefault();
            return choose({ posteProfileId: props.posteProfileId, precision: props.precision }, 'pick');
          }
          setTyped(value);
        }}
        onItemHighlighted={(value) => setIsHighlighted(value !== undefined)}
        onValueChange={(value) => {
          if (!value) return;
          const { action, entry } = value as Choice;
          if (entry.id === TYPED_PRECISION) return commitTyped('pick');
          if (action === 'WITHDRAW') return withdraw(entry);
          choose({ posteProfileId: entry.id, precision: entry.precision }, 'pick');
        }}
        value={null}
      >
        <div className="fr-mt-1w">
          <ComboboxSearchInput
            id={id}
            maxLength={props.maxLength}
            onBlur={(event) => {
              if (!event.relatedTarget?.closest('[role="grid"]')) keepTyped();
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
        <ComboboxContent container={container}>
          <ComboboxList>
            {entries.map((entry) => (
              <ComboboxRow className="flex items-stretch" key={entry.id}>
                {entry.id === TYPED_PRECISION ? (
                  <ComboboxItem className="grow text-sm! font-bold" value={{ action: 'PICK', entry }}>
                    <span aria-hidden className="fr-icon-add-line fr-icon--sm fr-mr-1w" />
                    <FormattedMessage
                      defaultMessage={'Utiliser l\'intitulé "{precision}"'}
                      values={{ precision: entry.precision }}
                    />
                  </ComboboxItem>
                ) : (
                  <>
                    <ComboboxItem className="grow text-sm!" value={{ action: 'PICK', entry }}>
                      {entry.precision}
                      {entry.lastAppel && (
                        <span className="fr-mt-1v block text-xs text-(--text-mention-grey)">
                          <FormattedMessage
                            defaultMessage="Dernier appel : {date}"
                            values={{ date: formatLongDateOnly(entry.lastAppel.publishedOn) }}
                          />
                        </span>
                      )}
                    </ComboboxItem>
                    <ComboboxItem
                      aria-label={formatMessage(
                        { defaultMessage: 'Ne plus proposer "{precision}"' },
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
            ))}
          </ComboboxList>
        </ComboboxContent>
      </ComboboxRoot>
      <div role="status">
        {notice?.status === 'WITHDRAWN' && (
          <p className="fr-valid-text fr-mt-2v">
            <FormattedMessage
              defaultMessage={'"{precision}" n\'est plus proposé aux prochains appels'}
              values={{ precision: notice.poste.precision }}
            />
            <button
              className="fr-link fr-link--sm fr-ml-2w"
              disabled={restoration.isPending}
              onClick={() => restore(notice.poste)}
              type="button"
            >
              <FormattedMessage defaultMessage="Annuler" />
            </button>
          </p>
        )}
        {notice?.status === 'RESTORED' && (
          <p className="fr-valid-text fr-mt-2v">
            <FormattedMessage
              defaultMessage='"{precision}" est de nouveau proposé aux prochains appels'
              values={{ precision: notice.poste.precision }}
            />
          </p>
        )}
      </div>
      {notice?.status === 'FAILED' && (
        <p className="fr-error-text fr-mt-2v" role="alert">
          {notice.message}
        </p>
      )}
    </div>
  );
}

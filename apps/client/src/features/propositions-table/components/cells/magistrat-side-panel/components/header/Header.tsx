import Button from '@codegouvfr/react-dsfr/Button';
import Tag from '@codegouvfr/react-dsfr/Tag';
import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';
import { FormattedMessage } from 'react-intl';

import { useAffectation } from '../../hooks/use-affectation/use-affectation.hook';
import { useAuditionExpectation } from '../../hooks/use-audition-expectation/use-audition-expectation.hook';
import { useUnsavedGuard } from '../../hooks/use-unsaved-guard/use-unsaved-guard.hook';
import { nonAffectableReasonOn } from '../membres-deportes/rapporteurs-deportes';
import { useIsSgNavigation } from '@/features/auth/hooks/roles.hook';
import { ExcludedJuridictionIcon } from '@/features/propositions-table/components/ExcludedJuridictionIcon';
import { ExcludedJuridictionNotice } from '@/features/propositions-table/components/ExcludedJuridictionNotice';
import { excludedJuridictionConflictsOf } from '@/features/propositions-table/context/membre-excluded-juridictions';
import { usePropositionsTable } from '@/features/propositions-table/context/propositions-table.context';
import { useRapporteurWarnings } from '@/features/propositions-table/context/rapporteur-warnings';
import { useExcludedJuridictionTitles } from '@/features/propositions-table/hooks/useExcludedJuridictionTitles';
import { DetailsLink } from '@/shared/components/details-link';
import { LolfiLink } from '@/shared/components/lolfi-link';
import { PriorityBadgeList } from '@/shared/components/priority-badge';
import { TitleNameIcons } from '@/shared/components/title-name-icons';
import type { DropdownHandle } from '@/shared/ui/dropdown';
import { type FromPropositionsListState, getGdsRapportPath } from '@/utils/route-path.utils';
import { membreFullName } from '@/utils/user.utils';
import { useUser } from '@queries/auth.queries';
import type { SessionProposition } from '@queries/nomination-sessions.queries';
import { useMyRapportQuery } from '@queries/rapports.queries';

import { PrioritySelect, RapporteurSelect } from './AffectationFields';
import { MagistratPriorFollowUps } from './MagistratPriorFollowUps';
import { MissingSecondRapporteurBanner } from './MissingSecondRapporteurBanner';

const AFFECTATION_SECTION_ID = 'magistrat-affectation-section';

export function Header(props: { proposition: SessionProposition; sessionId: string }) {
  const { proposition, sessionId } = props;
  const { user } = useUser();
  const { canManage } = usePropositionsTable();
  const isSgContext = useIsSgNavigation();
  const { nomMagistrat } = proposition.content;

  const [isEditing, setIsEditing] = useState(false);

  const affectation = useAffectation({
    onSaved: () => setIsEditing(false),
    proposition,
    sessionId,
  });

  const startEditing = () => setIsEditing(true);
  const stopEditing = () => setIsEditing(false);

  const { rapporteursMissing } = useAuditionExpectation(proposition, {
    selectedRapporteursCount: isEditing ? affectation.rapporteurIds.length : undefined,
  });

  const rapporteurSelectRef = useRef<DropdownHandle>(null);
  const [pendingRapporteurFocus, setPendingRapporteurFocus] = useState(false);
  const affectRapporteurs = () => {
    setIsEditing(true);
    setPendingRapporteurFocus(true);
  };

  useEffect(() => {
    if (!isEditing || !pendingRapporteurFocus) return;

    setPendingRapporteurFocus(false);
    document.getElementById(AFFECTATION_SECTION_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    rapporteurSelectRef.current?.focusTrigger();
  }, [isEditing, pendingRapporteurFocus]);

  const prioritiesDirty = isEditing && affectation.prioritiesDirty;
  const rapporteursDirty = isEditing && affectation.rapporteursDirty;
  const showWarning = useUnsavedGuard('magistrat-header', prioritiesDirty || rapporteursDirty);

  const canEdit = canManage && proposition.canUpdate;

  const conflicts = excludedJuridictionConflictsOf(
    proposition,
    affectation.availableRapporteurs.map(({ userId }) => userId),
  );
  const warningByMembreId = useRapporteurWarnings(proposition, useExcludedJuridictionTitles(conflicts));
  const displayedRapporteurIds = isEditing
    ? affectation.rapporteurIds
    : proposition.rapporteurs.map(({ id }) => id);
  const selectedConflicts = conflicts.filter(({ membreId }) => displayedRapporteurIds.includes(membreId));

  const isRapporteur = !!user && proposition.rapporteurs.some((rapporteur) => rapporteur.id === user.id);
  const { data: myRapport } = useMyRapportQuery({
    enabled: isRapporteur,
    propositionId: proposition.id,
    sessionId,
    userId: user?.id,
  });
  const surfaceClassName = isRapporteur
    ? 'bg-(--background-contrast-brown-cafe-creme)'
    : 'bg-(--background-alt-blue-france)';

  return (
    <div
      className={clsx('-mx-8 -mt-8 flex flex-col gap-6 p-8', surfaceClassName)}
      id={AFFECTATION_SECTION_ID}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-6">
          {isEditing ? (
            <div className="flex flex-col gap-1">
              <PrioritySelect onChange={affectation.setPriorities} value={affectation.priorities} />
              {showWarning && prioritiesDirty && <UnsavedWarning />}
            </div>
          ) : (
            <PriorityBadgeList priorities={proposition.priorities} small={false} />
          )}
          <div className="flex flex-col gap-2">
            <h2 className="fr-h4 fr-mb-0 text-(--text-title-blue-france)">
              <TitleNameIcons name={nomMagistrat}>
                <DetailsLink
                  context={isSgContext ? 'sg' : 'membre'}
                  magistratId={proposition.content.detectedMagistratId}
                  small
                />
                <LolfiLink name={nomMagistrat} propositionId={proposition.id} sessionId={sessionId} small />
              </TitleNameIcons>
            </h2>
            <MagistratPriorFollowUps propositionId={proposition.id} sessionId={sessionId} />
          </div>
        </div>
        {canEdit &&
          (isEditing ? (
            <div className="flex items-center gap-2">
              <Button
                className="btn-compact"
                disabled={affectation.isPending}
                onClick={stopEditing}
                priority="secondary"
                size="small"
              >
                <FormattedMessage defaultMessage="Annuler" />
              </Button>
              <Button
                className="btn-compact"
                disabled={affectation.isPending}
                onClick={affectation.save}
                priority="primary"
                size="small"
              >
                <FormattedMessage defaultMessage="Valider" />
              </Button>
            </div>
          ) : (
            <Button className="btn-compact" onClick={startEditing} priority="secondary" size="small">
              <FormattedMessage defaultMessage="Modifier" />
            </Button>
          ))}
      </div>
      {isEditing ? (
        <div className="flex flex-col gap-1">
          <RapporteurSelect
            available={affectation.availableRapporteurs}
            excludedTitleByRapporteurId={warningByMembreId}
            nonAffectableReason={(membreId) => nonAffectableReasonOn(proposition, membreId)}
            onChange={affectation.setRapporteurIds}
            ref={rapporteurSelectRef}
            value={affectation.rapporteurIds}
          />
          <ExcludedJuridictionNotice conflicts={selectedConflicts} />
          {showWarning && rapporteursDirty && <UnsavedWarning />}
        </div>
      ) : (
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
          <RapporteurStatus
            currentUserId={user?.id}
            proposition={proposition}
            warningByMembreId={warningByMembreId}
          />
          {myRapport && (
            <Button
              className="btn-compact"
              linkProps={{
                // nuqs writes the filters to the URL without telling React Router: its location lags behind
                state: { propositionsListSearch: window.location.search } satisfies FromPropositionsListState,
                to: getGdsRapportPath(myRapport.id),
              }}
              priority="secondary"
              size="small"
            >
              <FormattedMessage defaultMessage="Voir mon rapport" />
            </Button>
          )}
        </div>
      )}
      {!isSgContext && <MembresDeportesStatus membresDeportes={proposition.membresDeportes} />}
      {isSgContext && rapporteursMissing && (
        <MissingSecondRapporteurBanner editable={canEdit && !isEditing} onAffect={affectRapporteurs} />
      )}
    </div>
  );
}

function MembresDeportesStatus(props: { membresDeportes: SessionProposition['membresDeportes'] }) {
  if (props.membresDeportes.length === 0) return null;

  return (
    <div className="-mt-4 flex flex-wrap items-center gap-1.5 text-base/6 text-(--text-default-grey)">
      <FormattedMessage
        defaultMessage="{count, plural, one {Membre déporté} other {Membres déportés}} :"
        values={{ count: props.membresDeportes.length }}
      />
      {props.membresDeportes.map((membre) => (
        <MembreTag key={membre.id} membre={membre} />
      ))}
    </div>
  );
}

function UnsavedWarning() {
  return (
    <p className="fr-error-text mt-2" role="alert">
      <FormattedMessage defaultMessage="Modifications non enregistrées. Cliquez sur Valider pour sauvegarder." />
    </p>
  );
}

type Membre = { firstName: string; id: string; lastName: string };

function RapporteurStatus(props: {
  currentUserId: string | undefined;
  proposition: SessionProposition;
  warningByMembreId: ReadonlyMap<string, string>;
}) {
  const { currentUserId, proposition, warningByMembreId } = props;
  const { rapporteurs } = proposition;

  if (rapporteurs.length === 0)
    return (
      <div className="flex flex-wrap items-center gap-1.5 text-base/6 text-(--text-default-grey)">
        <FormattedMessage defaultMessage="Affectation non effectuée" />
      </div>
    );

  const isRapporteur = rapporteurs.some((rapporteur) => rapporteur.id === currentUserId);

  if (!isRapporteur) {
    return (
      <div className="flex flex-wrap items-center gap-1.5 text-base/6 text-(--text-default-grey)">
        <FormattedMessage
          defaultMessage="{count, plural, one {Rapporteur} other {Rapporteurs}} :"
          values={{ count: rapporteurs.length }}
        />
        {rapporteurs.map((rapporteur) => (
          <MembreTag
            excludedTitle={warningByMembreId.get(rapporteur.id)}
            key={rapporteur.id}
            membre={rapporteur}
          />
        ))}
      </div>
    );
  }

  const coRapporteurs = rapporteurs.filter((rapporteur) => rapporteur.id !== currentUserId);

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-base/6 text-(--text-default-grey)">
      <span className="font-bold">
        <FormattedMessage defaultMessage="Vous êtes rapporteur" />
      </span>
      {coRapporteurs.length > 0 && <FormattedMessage defaultMessage="avec" />}
      {coRapporteurs.map((rapporteur) => (
        <MembreTag
          excludedTitle={warningByMembreId.get(rapporteur.id)}
          key={rapporteur.id}
          membre={rapporteur}
        />
      ))}
    </div>
  );
}

function MembreTag(props: { excludedTitle?: string; membre: Membre }) {
  return (
    <Tag
      as="span"
      className={clsx(
        'gap-1.5 bg-(--background-default-grey)!',
        props.excludedTitle ? 'text-(--text-default-warning)!' : 'text-(--text-action-high-blue-france)!',
      )}
    >
      {props.excludedTitle && <ExcludedJuridictionIcon title={props.excludedTitle} />}
      {membreFullName(props.membre)}
    </Tag>
  );
}

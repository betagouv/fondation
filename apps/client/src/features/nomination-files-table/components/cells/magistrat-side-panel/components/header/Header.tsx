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
import { ExcludedJuridictionIcon } from '@/features/nomination-files-table/components/ExcludedJuridictionIcon';
import { ExcludedJuridictionNotice } from '@/features/nomination-files-table/components/ExcludedJuridictionNotice';
import { useNominationFilesTable } from '@/features/nomination-files-table/context/files-table.context';
import { excludedJuridictionConflictsOf } from '@/features/nomination-files-table/context/membre-excluded-juridictions';
import { useRapporteurWarnings } from '@/features/nomination-files-table/context/rapporteur-warnings';
import { useExcludedJuridictionTitles } from '@/features/nomination-files-table/hooks/useExcludedJuridictionTitles';
import { DetailsLink } from '@/shared/components/details-link';
import { LolfiLink } from '@/shared/components/lolfi-link';
import { PriorityBadgeList } from '@/shared/components/priority-badge';
import { TitleNameIcons } from '@/shared/components/title-name-icons';
import type { DropdownHandle } from '@/shared/ui/dropdown';
import { type FromFilesListState, getGdsRapportPath } from '@/utils/route-path.utils';
import { membreFullName } from '@/utils/user.utils';
import { useUser } from '@queries/auth.queries';
import type { SessionNominationFile } from '@queries/nomination-sessions.queries';
import { useMyRapportQuery } from '@queries/rapports.queries';

import { PrioritySelect, RapporteurSelect } from './AffectationFields';
import { MagistratPriorFollowUps } from './MagistratPriorFollowUps';
import { MissingSecondRapporteurBanner } from './MissingSecondRapporteurBanner';

const AFFECTATION_SECTION_ID = 'magistrat-affectation-section';

export function Header(props: { nominationFile: SessionNominationFile; sessionId: string }) {
  const { nominationFile, sessionId } = props;
  const { user } = useUser();
  const { canManage } = useNominationFilesTable();
  const isSgContext = useIsSgNavigation();
  const { nomMagistrat } = nominationFile.content;

  const [isEditing, setIsEditing] = useState(false);

  const affectation = useAffectation({
    nominationFile,
    onSaved: () => setIsEditing(false),
    sessionId,
  });

  const startEditing = () => setIsEditing(true);
  const stopEditing = () => setIsEditing(false);

  const { rapporteursMissing } = useAuditionExpectation(nominationFile, {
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

  const canEdit = canManage && nominationFile.canUpdate;

  const conflicts = excludedJuridictionConflictsOf(
    nominationFile,
    affectation.availableRapporteurs.map(({ userId }) => userId),
  );
  const warningByMembreId = useRapporteurWarnings(nominationFile, useExcludedJuridictionTitles(conflicts));
  const displayedRapporteurIds = isEditing
    ? affectation.rapporteurIds
    : nominationFile.rapporteurs.map(({ id }) => id);
  const selectedConflicts = conflicts.filter(({ membreId }) => displayedRapporteurIds.includes(membreId));

  const isRapporteur = !!user && nominationFile.rapporteurs.some((rapporteur) => rapporteur.id === user.id);
  const { data: myRapport } = useMyRapportQuery({
    enabled: isRapporteur,
    nominationFileId: nominationFile.id,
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
            <PriorityBadgeList priorities={nominationFile.priorities} small={false} />
          )}
          <div className="flex flex-col gap-2">
            <h2 className="fr-h4 fr-mb-0 text-(--text-title-blue-france)">
              <TitleNameIcons name={nomMagistrat}>
                <DetailsLink
                  context={isSgContext ? 'sg' : 'membre'}
                  magistratId={nominationFile.content.detectedMagistratId}
                  small
                />
                <LolfiLink
                  name={nomMagistrat}
                  nominationFileId={nominationFile.id}
                  sessionId={sessionId}
                  small
                />
              </TitleNameIcons>
            </h2>
            <MagistratPriorFollowUps nominationFileId={nominationFile.id} sessionId={sessionId} />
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
            nonAffectableReason={(membreId) => nonAffectableReasonOn(nominationFile, membreId)}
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
            nominationFile={nominationFile}
            warningByMembreId={warningByMembreId}
          />
          {myRapport && (
            <Button
              className="btn-compact"
              linkProps={{
                // nuqs writes the filters to the URL without telling React Router: its location lags behind
                state: { filesListSearch: window.location.search } satisfies FromFilesListState,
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
      {!isSgContext && <MembresDeportesStatus membresDeportes={nominationFile.membresDeportes} />}
      {isSgContext && rapporteursMissing && (
        <MissingSecondRapporteurBanner editable={canEdit && !isEditing} onAffect={affectRapporteurs} />
      )}
    </div>
  );
}

function MembresDeportesStatus(props: { membresDeportes: SessionNominationFile['membresDeportes'] }) {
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
  nominationFile: SessionNominationFile;
  warningByMembreId: ReadonlyMap<string, string>;
}) {
  const { currentUserId, nominationFile, warningByMembreId } = props;
  const { rapporteurs } = nominationFile;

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

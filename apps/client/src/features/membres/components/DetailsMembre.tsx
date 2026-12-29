import type { ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { TitreField } from '@/shared/components/titre-field';
import { useBreadcrumbRoot } from '@/shared/hooks/useBreadcrumbRoot';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import { DetailsCard, DetailsHeader, DetailsPageLayout } from '@/shared/ui/details';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { capitalize } from '@/utils/string.utils';
import type { DetailedMembreDto } from '@api/types';
import {
  useExcludedJuridictionsMutation,
  useExcludedMagistratsMutation,
  useUpdateTitreMutation,
  useUpdateTitreDeDeportMutation,
} from '@queries/membres.queries';

import { JuridictionSelector } from './JuridictionSelector';
import { MagistratSelector } from './MagistratSelector';

function MembreInfoItem(props: { children: ReactNode; label: ReactNode }) {
  return (
    <div className="leading-relaxed">
      <dt className="inline p-0 font-bold whitespace-nowrap">{props.label}</dt>{' '}
      <dd className="m-0 inline p-0">{props.children}</dd>
    </div>
  );
}

function DetailsMembreHeader(props: { name: string }) {
  const { formatMessage } = useIntl();
  const breadcrumbRoot = useBreadcrumbRoot();

  return (
    <DetailsHeader
      backTo={ROUTE_PATHS.SG.MANAGE_MEMBRES}
      backThroughHistory
      breadcrumb={
        <Breadcrumb
          ariaLabel={formatMessage({ defaultMessage: "Fil d'Ariane de la fiche membre" })}
          breadcrumb={{
            currentPageLabel: props.name,
            segments: [
              ...breadcrumbRoot,
              {
                label: formatMessage({ defaultMessage: 'Gérer les membres' }),
                to: ROUTE_PATHS.SG.MANAGE_MEMBRES,
              },
            ],
          }}
          className="fr-mt-0"
          id="membre-details-breadcrumb"
        />
      }
      overline={<FormattedMessage defaultMessage="Fiche membre" />}
      title={props.name}
    />
  );
}

export function DetailsMembre(props: { membre: DetailedMembreDto }) {
  const { membre } = props;
  const { mutateAsync: excludeMembreJuridictions } = useExcludedJuridictionsMutation({ userId: membre.id });
  const { mutateAsync: excludeMagistrats } = useExcludedMagistratsMutation({ userId: membre.id });
  const updateTitre = useUpdateTitreMutation({ userId: membre.id });
  const updateTitreDeDeport = useUpdateTitreDeDeportMutation({ userId: membre.id });
  const name = `${capitalize(membre.firstName)} ${membre.lastName.toUpperCase()}`;

  return (
    <DetailsPageLayout
      background="blueFrance"
      header={<DetailsMembreHeader name={name} />}
      identity={
        <DetailsCard className="grow">
          <h2 className="fr-h4">
            <FormattedMessage defaultMessage="Informations" />
          </h2>
          <dl className="m-0 flex flex-col gap-2 p-0">
            <MembreInfoItem label={<FormattedMessage defaultMessage="Nom" />}>
              {membre.lastName.toUpperCase()}
            </MembreInfoItem>
            <MembreInfoItem label={<FormattedMessage defaultMessage="Prénom" />}>
              {capitalize(membre.firstName)}
            </MembreInfoItem>
            <MembreInfoItem label={<FormattedMessage defaultMessage="Email" />}>
              {membre.email}
            </MembreInfoItem>
            <MembreInfoItem label={<FormattedMessage defaultMessage="Formation" />}>
              {membre.formation.label}
            </MembreInfoItem>
          </dl>
        </DetailsCard>
      }
      wideIdentity
    >
      <DetailsCard>
        <h2 className="fr-h4">
          <FormattedMessage defaultMessage="Titres" />
        </h2>
        <dl className="m-0 flex flex-col gap-6 p-0">
          <TitreField kind="titre" saved={membre.titre} update={updateTitre} />
          <TitreField kind="titreDeDeport" saved={membre.titreDeDeport} update={updateTitreDeDeport} />
        </dl>
      </DetailsCard>

      <DetailsCard>
        <h2 className="fr-h4">
          <FormattedMessage defaultMessage="Attribution des rapports" />
        </h2>
        <dl className="m-0 flex flex-col gap-y-4 p-0">
          <div className="flex flex-row items-start justify-between gap-4">
            <dt className="shrink-0 font-bold">
              <FormattedMessage defaultMessage="Juridictions exclues" />
            </dt>
            <dd className="m-0 flex-1">
              <JuridictionSelector
                onChange={excludeMembreJuridictions}
                selected={membre.excludedJuridictions}
              />
            </dd>
          </div>
          <div className="flex flex-row items-start justify-between gap-4">
            <dt className="shrink-0 font-bold">
              <FormattedMessage defaultMessage="Magistrats exclus" />
            </dt>
            <dd className="m-0 flex-1">
              <MagistratSelector excluded={membre.excludedMagistrats} onChange={excludeMagistrats} />
            </dd>
          </div>
        </dl>
      </DetailsCard>
    </DetailsPageLayout>
  );
}

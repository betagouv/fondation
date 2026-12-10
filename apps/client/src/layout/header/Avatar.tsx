import { Badge } from '@codegouvfr/react-dsfr/Badge';
import type { FC } from 'react';
import { FormattedMessage } from 'react-intl';
import { useNavigate } from 'react-router';

import { MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuRoot, MenuTrigger } from '@/shared/ui/menu';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { memberFullName, toInitials } from '@/utils/user.utils';
import { useLogout, useUser } from '@queries/auth.queries';

export const Avatar: FC = () => {
  const { isError, user } = useUser();

  const navigate = useNavigate();
  const { mutateAsync } = useLogout();

  const onClickLogout = async () => {
    await mutateAsync(undefined, {
      onSuccess: () => navigate(ROUTE_PATHS.LOGIN),
    });
  };

  if (!user || isError) {
    return null;
  }

  return (
    <MenuRoot>
      <MenuTrigger
        className="fr-mb-0 after:ml-1! after:transition-transform data-popup-open:after:rotate-180"
        iconId="fr-icon-arrow-down-s-line"
        iconPosition="right"
        priority="tertiary no outline"
      >
        <span
          aria-hidden
          className="mr-2 inline-flex size-8 items-center justify-center rounded-full bg-(--background-default-grey-active) text-sm font-medium text-(--text-default-grey)"
        >
          {toInitials(user)}
        </span>
        {memberFullName(user)}
      </MenuTrigger>
      <MenuContent>
        {/* the role heads the menu, under the name of its trigger, to leave room to the labels of the header */}
        <MenuGroup>
          <MenuGroupLabel className="px-4 pt-3 pb-1">
            <Badge as="span" noIcon small>
              {user.isAdmin ? <FormattedMessage defaultMessage="Administrateur" /> : user.displayedRole.label}
            </Badge>
          </MenuGroupLabel>
          <MenuItem
            className="px-4! py-3!"
            iconId="fr-icon-account-circle-line"
            linkProps={{ to: ROUTE_PATHS.ACCOUNT, viewTransition: true }}
            size="small"
          >
            <FormattedMessage defaultMessage="Mon compte" />
          </MenuItem>
          <MenuItem
            className="px-4! py-3!"
            iconId="fr-icon-logout-box-r-line"
            onClick={onClickLogout}
            size="small"
          >
            <FormattedMessage defaultMessage="Se déconnecter" />
          </MenuItem>
        </MenuGroup>
      </MenuContent>
    </MenuRoot>
  );
};

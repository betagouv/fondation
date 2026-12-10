import { useId, type ReactNode, type Ref } from 'react';
import { FormattedMessage } from 'react-intl';
import { Link } from 'react-router';

import { useNewsPanel } from '../context/news-panel.context';
import { formatLongDateOnly } from '@/utils/date-only.util';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { ListedNewsEdition } from '@queries/news.queries';

import { NewsText } from './NewsText';

export function NewsEdition(props: { edition: ListedNewsEdition; titleRef?: Ref<HTMLHeadingElement> }) {
  const titleId = useId();

  return (
    <article aria-labelledby={titleId} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h3 className="fr-h4 fr-mb-0" id={titleId} ref={props.titleRef} tabIndex={-1}>
          <FormattedMessage
            defaultMessage="Les nouveautés du {date}"
            values={{ date: formatLongDateOnly(props.edition.publishedOn) }}
          />
        </h3>
        <p className="fr-mb-0">
          <FormattedMessage defaultMessage="Bonjour à toutes et à tous, voici les dernières améliorations apportées à Fondation pour faciliter votre quotidien." />
        </p>
      </div>

      {props.edition.sections.map((section) => (
        <section className="flex flex-col gap-3" key={section.category.id}>
          <h4 className="fr-h6 fr-mb-0">{section.category.label}</h4>
          <ul className="fr-m-0 flex flex-col gap-6">
            {section.news.map((news) => (
              <li className="flex flex-col gap-3" key={news.id}>
                <NewsText text={news.text} />
                {news.screenshot && (
                  <img
                    alt={news.screenshot.alt}
                    className="w-full border border-(--border-default-grey)"
                    src={news.screenshot.url}
                  />
                )}
                {(news.route || news.help) && (
                  <div className="flex flex-wrap gap-x-6 gap-y-2">
                    {news.route && (
                      <NewsLink icon="fr-icon-arrow-right-line" to={news.route}>
                        <FormattedMessage defaultMessage="Voir" />
                      </NewsLink>
                    )}
                    {news.help && (
                      <NewsLink icon="fr-icon-questionnaire-line" to={ROUTE_PATHS.HELP}>
                        <FormattedMessage defaultMessage="Centre d'aide" />
                      </NewsLink>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}

      <p className="fr-mb-0">
        <FormattedMessage defaultMessage="Une idée, une remarque ?" />{' '}
        <NewsLink icon="fr-icon-feedback-line" to={ROUTE_PATHS.SURVEY}>
          <FormattedMessage defaultMessage="Donner mon avis" />
        </NewsLink>
      </p>
    </article>
  );
}

/** leads to another screen of Fondation in the same tab: the panel gives way */
function NewsLink(props: { children: ReactNode; icon: string; to: string }) {
  const { close } = useNewsPanel();

  return (
    <Link className={`fr-link fr-link--icon-left ${props.icon}`} onClick={close} to={props.to} viewTransition>
      {props.children}
    </Link>
  );
}

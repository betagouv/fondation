import { filteredActions, LOGGED_ACTIONS, loggedActionOptions } from './logged-action';

describe('LoggedAction', () => {
  it('offers the actions in the French alphabetical order of their label, accents and capitals aside', () => {
    const labels = loggedActionOptions().map(({ label }) => label);

    expect(
      labels.slice(labels.indexOf('Connexion'), labels.indexOf("Désactivation d'un compte") + 1),
    ).toEqual([
      'Connexion',
      "Création d'un appel à candidatures",
      "Création d'un compte",
      "Début d'une connexion en tant qu'un autre utilisateur",
      'Déconnexion',
      "Dernière modification d'un rapport",
      'Dernière modification du commentaire de session',
      "Dernière modification du contenu d'un document de séance",
      "Dernière modification du contenu du document d'un appel à candidatures",
      "Désactivation d'un compte",
    ]);
  });

  it('offers every action once', () => {
    const ids = loggedActionOptions().map(({ id }) => id);

    expect(ids.toSorted()).toEqual(LOGGED_ACTIONS.toSorted());
  });

  it('keeps every action when nothing narrows them', () => {
    expect(filteredActions({ actions: [], kinds: [] })).toBeUndefined();
  });

  it('keeps the actions chosen when no kind is chosen', () => {
    expect(filteredActions({ actions: ['SESSION_ARCHIVED', 'SESSION_DELETED'], kinds: [] })).toEqual([
      'SESSION_DELETED',
      'SESSION_ARCHIVED',
    ]);
  });

  it('keeps the actions of a kind', () => {
    expect(filteredActions({ actions: [], kinds: ['DELETION'] })).toEqual([
      'SESSION_DELETED',
      'OBSERVATION_DELETED',
      'DOCUMENT_DELETED',
      'CALL_FOR_APPLICATIONS_DELETED',
      'CALL_FOR_APPLICATIONS_ATTACHMENT_REMOVED',
      'CALL_FOR_APPLICATIONS_DOCUMENT_SIGNATURE_REMOVED',
      'CALL_FOR_APPLICATIONS_DOCUMENT_DELETED',
    ]);
  });

  it('keeps the actions chosen that are of the kind chosen', () => {
    expect(
      filteredActions({ actions: ['SESSION_DELETED', 'SESSION_ARCHIVED'], kinds: ['VALIDATION'] }),
    ).toEqual(['SESSION_ARCHIVED']);
  });
});

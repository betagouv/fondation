import type { CreateUserDto } from '../generated/api/types.ts';
import { makeStepsFixtures, type TestSteps } from '../steps.ts';
import { strongPassword } from '../utils/strong-password.ts';

type Role = CreateUserDto['role'];
type Person = Pick<CreateUserDto, 'firstName' | 'gender' | 'lastName'>;

export type Account = { id: string; steps: TestSteps };

/** the accounts the fictitious data is written with: the application reads each of these as a person of the CSM */
export type Accounts = {
  agent: Account;
  membresParquet: Account[];
  membresSiege: Account[];
  presidentParquet: { id: string };
  presidentSiege: { id: string };
  secretaireGeneral: { id: string };
};

/** the API answers a refusal with its reason, which says nothing without the call that met it */
function namingItsCalls(steps: TestSteps): TestSteps {
  steps['@client'].interceptors.error.use(
    (error, response, request) =>
      new Error(`${request?.method} ${request?.url} (${response?.status}) ${JSON.stringify(error)}`),
  );
  return steps;
}

export async function logIn(
  baseUrl: string,
  { email, id, password }: { email: string; id?: string; password: string },
): Promise<TestSteps> {
  const { response } = await namingItsCalls(makeStepsFixtures({ baseUrl })).auth.login({
    body: { email, password },
    throwOnError: true,
  });
  const cookies = response.headers.getSetCookie().map((cookie) => cookie.split(';')[0]!);

  return namingItsCalls(makeStepsFixtures({ baseUrl, cookies: [cookies.join('; ')], user: id ? { id } : undefined }));
}

export async function openAccounts(baseUrl: string, admin: TestSteps): Promise<Accounts> {
  /** the accounts outlive the reset of the base: a second run takes them back with a new password */
  async function open(role: Role, { firstName, gender, lastName }: Person): Promise<Account> {
    const email = `${firstName}.${lastName}.exemple@exemple.fr`
      .normalize('NFD')
      .replaceAll(/\p{Diacritic}/gu, '')
      .toLowerCase();
    const password = strongPassword();
    const { data } = await admin.administration.listUsers({ query: { search: email }, throwOnError: true });

    let id = data.items.find((user) => user.email === email)?.id;
    if (id) {
      await admin.administration.updatePassword({ body: { password }, path: { userId: id }, throwOnError: true });
    } else {
      const { data: created } = await admin.administration.createUser({
        body: { email, firstName, gender, lastName, password, role },
        throwOnError: true,
      });
      id = created.id;
    }

    return { id, steps: await logIn(baseUrl, { email, id, password }) };
  }

  /** one person at a time holds the role: giving it to a new account would take it from its holder */
  async function holderOf(role: Role, person: Person): Promise<{ id: string }> {
    const { data } = await admin.administration.listUsers({
      query: { roles: [role], statuses: ['ACTIVE'] },
      throwOnError: true,
    });
    return data.items[0] ?? open(role, person);
  }

  return {
    agent: await open('AGENT_DU_POLE_NOMINATION', { firstName: 'Agathe', gender: 'FEMALE', lastName: 'Lepôle' }),
    // the Lodam file names these two as rapporteurs
    membresParquet: [
      await open('MEMBRE_COMMUN', { firstName: 'Charles', gender: 'MALE', lastName: 'Andoche' }),
      await open('MEMBRE_PARQUET', { firstName: 'Côme', gender: 'MALE', lastName: 'Durand' }),
      await open('MEMBRE_PARQUET', { firstName: 'Inès', gender: 'FEMALE', lastName: 'Duparquet' }),
    ],
    membresSiege: [
      await open('MEMBRE_SIEGE', { firstName: 'Solène', gender: 'FEMALE', lastName: 'Dusiège' }),
      await open('MEMBRE_SIEGE', { firstName: 'Basile', gender: 'MALE', lastName: 'Assis' }),
      await open('MEMBRE_SIEGE', { firstName: 'Rose', gender: 'FEMALE', lastName: 'Fauteuil' }),
    ],
    presidentParquet: await holderOf('PRESIDENT_PARQUET', {
      firstName: 'Paul',
      gender: 'MALE',
      lastName: 'Présidentparquet',
    }),
    presidentSiege: await holderOf('PRESIDENT_SIEGE', {
      firstName: 'Prune',
      gender: 'FEMALE',
      lastName: 'Présidentsiège',
    }),
    secretaireGeneral: await holderOf('SECRETAIRE_GENERAL', {
      firstName: 'Serge',
      gender: 'MALE',
      lastName: 'Général',
    }),
  };
}

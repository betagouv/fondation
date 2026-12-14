import { faker } from '@faker-js/faker/locale/fr';
import type { APIRequestContext, APIResponse } from '@playwright/test';

import type { RegisteredUserDto, RegisterUserDto } from '../../src/generated/api/types';

/** written by sg-auth.setup.ts */
export const ADMIN_STORAGE_STATE = 'playwright/.auth/sg.json';

export type UserRole = NonNullable<RegisterUserDto['role']>;
export type RegisteredUser<Role extends UserRole = UserRole> = Omit<RegisterUserDto, 'role'> & {
  id: string;
  role: Role;
};

export class AuthHttpClient {
  constructor(private readonly http: APIRequestContext) {}

  async login(dto: { email: string; password: string }): Promise<APIResponse> {
    return this.http.post('/api/auth/v2/login', {
      headers: { authorization: `Basic ${btoa(`${dto.email}:${dto.password}`)}` },
    });
  }

  async registerUser<const Role extends UserRole>(options: {
    defaultUser?: Partial<Omit<RegisterUserDto, 'role'>>;
    role: Role;
  }): Promise<RegisteredUser<Role>> {
    const { role, defaultUser } = options;
    const person = {
      email: (defaultUser?.email || `test_email+e2e-${crypto.randomUUID()}-e2e@justice.fr`).toLowerCase(),
      firstName: (defaultUser?.firstName || faker.person.firstName()).toLowerCase(),
      lastName: (defaultUser?.lastName || faker.person.lastName()).toLowerCase(),
      password: defaultUser?.password || `Aa1-${faker.string.alphanumeric(20)}`,
      gender: defaultUser?.gender ?? ('FEMALE' as const),
    };

    const response = await this.http.post('/api/auth/v2/register', {
      data: { ...person, isAdmin: defaultUser?.isAdmin, role },
    });

    const { id }: RegisteredUserDto = await response.json();
    return { ...person, role: (role ?? 'MEMBRE_COMMUN') as Role, id };
  }
}

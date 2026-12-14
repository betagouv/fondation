import type { Locator } from '@playwright/test';

import type { RegisteredUser } from '../fixtures/auth.fixture';

import type { TestAnonymousApp } from './test-anonymous-app';

export class LoginPage {
  constructor(private readonly app: TestAnonymousApp) {}

  async goto(): Promise<void> {
    await this.app.page.goto('/login');
  }

  async with(user: Pick<RegisteredUser, 'email' | 'firstName' | 'lastName' | 'password'>): Promise<void> {
    await this.emailInput.fill(user.email.toLowerCase());
    await this.passwordInput.fill(user.password);
    await this.submitButton.click();

    await this.app.userMenuButton(user).waitFor();
  }

  private get emailInput(): Locator {
    return this.app.page.getByLabel('Email');
  }

  private get passwordInput(): Locator {
    return this.app.page.getByLabel('Mot de passe', { exact: true });
  }

  private get submitButton(): Locator {
    return this.app.page.getByRole('button', { name: 'Se connecter' });
  }
}

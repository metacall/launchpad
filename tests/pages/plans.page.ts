/**
 * plans.page.ts
 *
 * Page Object Model for the Plans / Pricing page (/plans).
 */

import { type Page, type Locator } from '@playwright/test';

export class PlansPage {
  readonly page: Page;

  readonly heading: Locator;
  readonly subheading: Locator;
  readonly backButton: Locator;

  // Plan cards — one per plan tier
  readonly essentialCard: Locator;
  readonly standardCard: Locator;
  readonly premiumCard: Locator;

  constructor(page: Page) {
    this.page = page;

    this.heading = page.getByRole('heading', { name: /select one of our subscription plans/i });
    this.subheading = page.locator('text=/Scale effortlessly/');
    this.backButton = page.getByTitle('Close Plans');

    this.essentialCard = page.locator('text=Essential Plan').locator('../..');
    this.standardCard = page.locator('text=Standard Plan').locator('../..');
    this.premiumCard = page.locator('text=Premium Plan').locator('../..');
  }

  async goto(): Promise<void> {
    await this.page.goto('/plans');
    await this.heading.waitFor({ state: 'visible' });
  }

  async isLoaded(): Promise<boolean> {
    return this.heading.isVisible({ timeout: 8_000 }).catch(() => false);
  }
}

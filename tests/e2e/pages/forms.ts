import type { Locator, Page } from '@playwright/test';
import { translations } from '@/lib/i18n/translations';
import { expect } from '../../support/e2e';
import { waitUntilInteractive } from './hydration';

/**
 * Page objects for `/gifts` and `/workshops`, anchored on stable `data-testid` hooks
 * so journeys stay resilient to localized copy or placeholder edits.
 */

export interface VoucherOrder {
  recipientName: string;
  recipientEmail?: string;
  senderName: string;
  senderEmail: string;
  senderPhone: string;
}

export class GiftVoucherPage {
  constructor(readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/gifts');
    await expect(this.page.getByRole('heading', { level: 1, name: translations.en.vouchers.giftTeaserTitle })).toBeVisible();
    await waitUntilInteractive(this.submit());
  }

  formatFlight(): Locator {
    return this.page.getByTestId('gift-type-flight');
  }

  formatCard(): Locator {
    return this.page.getByTestId('gift-type-card');
  }

  tier(label: RegExp): Locator {
    return this.page.getByRole('button', { name: label });
  }

  recipientName(): Locator {
    return this.page.getByTestId('gift-recipient-name');
  }

  recipientEmail(): Locator {
    return this.page.getByTestId('gift-recipient-email');
  }

  senderName(): Locator {
    return this.page.getByTestId('gift-buyer-name');
  }

  senderEmail(): Locator {
    return this.page.getByTestId('gift-buyer-email');
  }

  senderPhone(): Locator {
    return this.page.getByTestId('gift-buyer-phone');
  }

  consentCheckbox(): Locator {
    return this.page.locator('input[id$="-consent-rules"]');
  }

  submit(): Locator {
    return this.page.getByTestId('gift-checkout-submit');
  }

  async fill(order: VoucherOrder, options?: { acceptConsent?: boolean }): Promise<void> {
    await this.recipientName().fill(order.recipientName);
    if (order.recipientEmail !== undefined) {
      await this.recipientEmail().fill(order.recipientEmail);
    }
    await this.senderName().fill(order.senderName);
    await this.senderEmail().fill(order.senderEmail);
    await this.senderPhone().fill(order.senderPhone);
    if (options?.acceptConsent !== false) {
      await this.consentCheckbox().check();
    }
  }
}

export interface WorkshopLead {
  company: string;
  contact: string;
  email: string;
  phone: string;
}

export class WorkshopsPage {
  constructor(readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/workshops');
    await expect(this.page.getByRole('heading', { level: 2, name: translations.en.workshops.inquiryTitle })).toBeVisible();
    await waitUntilInteractive(this.submit());
  }

  company(): Locator {
    return this.page.getByTestId('workshop-company');
  }

  contact(): Locator {
    return this.page.getByTestId('workshop-name');
  }

  email(): Locator {
    return this.page.getByTestId('workshop-email');
  }

  phone(): Locator {
    return this.page.getByTestId('workshop-phone');
  }

  submit(): Locator {
    return this.page.getByTestId('workshop-submit');
  }

  async fill(lead: WorkshopLead): Promise<void> {
    await this.company().fill(lead.company);
    await this.contact().fill(lead.contact);
    await this.email().fill(lead.email);
    await this.phone().fill(lead.phone);
  }
}

/** Native constraint-validation state of a form control. */
export async function validityOf(control: Locator): Promise<{ valueMissing: boolean; typeMismatch: boolean; valid: boolean }> {
  return control.evaluate((element) => {
    const { validity } = element as HTMLInputElement;
    return { valueMissing: validity.valueMissing, typeMismatch: validity.typeMismatch, valid: validity.valid };
  });
}

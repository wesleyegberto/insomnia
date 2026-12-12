import type { Page } from "@playwright/test";

import { BaseComponent } from "./base.component";

const ITEM_TEST_ID_PREFIX = "tab-switcher-item-";

/**
 * The recent tabs popup (`tabs/tab-switcher.tsx`, `data-testid="tab-switcher"`)
 * opened by holding Ctrl and pressing Tab. `open()` leaves Ctrl held, as the
 * popup confirms the highlighted tab when the modifier is released, so every
 * `open()` must be paired with `confirm()` or `cancel()`.
 */
export class TabSwitcherComponent extends BaseComponent {
  constructor(page: Page) {
    super(page, page.getByTestId("tab-switcher"));
  }

  async open(): Promise<void> {
    await this.page.keyboard.down("Control");
    await this.page.keyboard.press("Tab");
    await this.waitForVisible();
  }

  /** The tab ids listed in the popup, most recently used first. */
  async getItemKeys(): Promise<string[]> {
    const testIds = await this.root
      .getByRole("option")
      .evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.testid ?? ""));
    return testIds.map((testId) => testId.slice(ITEM_TEST_ID_PREFIX.length));
  }

  async confirm(): Promise<void> {
    await this.page.keyboard.up("Control");
    await this.waitForHidden();
  }

  async cancel(): Promise<void> {
    await this.page.keyboard.press("Escape");
    await this.page.keyboard.up("Control");
    await this.waitForHidden();
  }

  async isOpen(): Promise<boolean> {
    return this.root.isVisible();
  }
}

import { expect, type Page } from "@playwright/test";

export type QuickStep = "Details" | "Job" | "Create" | "Check" | "Edit" | "Download";

/** Open a step of /quick the way a person does: by tapping it in the row of steps. */
export async function goStep(page: Page, step: QuickStep) {
  const button = page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: new RegExp(`^Step \\d: ${step}`) });
  await button.click();
  await expect(button).toHaveAttribute("aria-current", "step");
}

import { expect, test } from "@playwright/test";

test("send back validates, shows progress, preserves external feedback, and resets", async ({ page }) => {
  await page.goto("/dev/review-decisions");
  await expect(page.getByTestId("ready")).toBeVisible();
  const form = page.getByRole("form", { name: "Send back", exact: true });
  const button = form.getByRole("button", { name: "Send back to child" });
  await page.getByRole("textbox", { name: "Parent note" }).fill("Check the second answer.");
  await button.click();
  await expect(form.locator("input:invalid")).toHaveCount(1);
  await expect(button).toHaveAttribute("aria-busy", "false");
  await form.getByRole("checkbox").check();
  await button.click();
  const pending = form.getByRole("button", { name: "Sending back…" });
  await expect(pending).toBeDisabled();
  await expect(pending).toHaveAttribute("aria-busy", "true");
  await expect(form.getByRole("status")).toContainText("Saving feedback");
  await expect(page.getByRole("button", { name: "Approve / mark complete" })).toBeDisabled();
  await page.getByRole("button", { name: "Finish request" }).click();
  await expect(page.getByTestId("result")).toHaveText("Saved: Check the second answer.");
  await expect(button).toBeEnabled();
});

test("approve shows progress and both decisions wait for fresh review items", async ({ page }) => {
  await page.goto("/dev/review-decisions");
  await expect(page.getByTestId("ready")).toBeVisible();
  const approve = page.getByRole("form", { name: "Approve", exact: true });
  await page.evaluate(() => window.dispatchEvent(new Event("review-word-added")));
  await expect(approve.getByRole("button")).toBeDisabled();
  await expect(page.getByRole("button", { name: "Send back to child" })).toBeDisabled();
  await page.evaluate(() => window.dispatchEvent(new Event("review-data-refreshed")));
  await approve.getByRole("button", { name: "Approve / mark complete" }).click();
  await expect(approve.getByRole("button", { name: "Approving…" })).toBeDisabled();
  await expect(approve.getByRole("status")).toContainText("Saving your review");
  await page.getByRole("button", { name: "Finish request" }).click();
  await expect(approve.getByRole("button", { name: "Approve / mark complete" })).toBeEnabled();
});

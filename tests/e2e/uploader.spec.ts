import { test, expect, Page } from "@playwright/test";
import fs from "fs/promises";
import os from "os";
import path from "path";

async function ensureBatchParamsExpanded(page: Page) {
  const toggle = page.getByTestId("batch-params-toggle");
  await expect(toggle).toBeVisible();
  if ((await toggle.getAttribute("aria-expanded")) !== "true") {
    await toggle.click();
  }
  await expect(page.getByTestId("batch-params-content")).toBeVisible();
}

// Valid 1x1 Discord Blurple (#5865F2) PNG image bytes
const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNYxWD4HwAEhAIH7L347wAAAABJRU5ErkJggg==";

let fixtureDir: string;
let multiPageDir: string;

test.beforeAll(async () => {
  await fs.rm(path.resolve("./.tmp-e2e-data"), { recursive: true, force: true });
  await fs.rm(path.resolve("./.tmp-e2e-logs"), { recursive: true, force: true });

  fixtureDir = await fs.mkdtemp(path.join(os.tmpdir(), "discord-e2e-imgs-"));
  multiPageDir = await fs.mkdtemp(path.join(os.tmpdir(), "discord-e2e-pages-"));
  const validPng = Buffer.from(TINY_PNG_BASE64, "base64");

  for (let i = 1; i <= 7; i++) {
    await fs.writeFile(path.join(fixtureDir, `sample_${i}.png`), validPng);
  }

  // Create an 11 MB oversized PNG file (exceeds default 10 MB limit)
  const oversized = Buffer.concat([
    validPng,
    Buffer.alloc(11 * 1024 * 1024, 0),
  ]);
  await fs.writeFile(path.join(fixtureDir, "oversized_photo.png"), oversized);

  // Create 105 valid PNGs + 1 oversized PNG = 106 images (3 pages at 48/page)
  for (let i = 1; i <= 105; i++) {
    await fs.writeFile(
      path.join(multiPageDir, `item_${String(i).padStart(3, "0")}.png`),
      validPng,
    );
  }
  await fs.writeFile(path.join(multiPageDir, "zz_oversized.png"), oversized);
});

test.afterAll(async () => {
  if (fixtureDir) {
    await fs.rm(fixtureDir, { recursive: true, force: true });
  }
  if (multiPageDir) {
    await fs.rm(multiPageDir, { recursive: true, force: true });
  }
  await fs.rm(path.resolve("./.tmp-e2e-data"), { recursive: true, force: true });
  await fs.rm(path.resolve("./.tmp-e2e-logs"), { recursive: true, force: true });
});

test.describe("Discord Bulk Image Uploader E2E", () => {
  test("supports Dark/Light toggle, Folder Browser, folder scanning, oversized filtering and real thumbnails", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/");

    // Bot mock connected & Dry-Run banner active
    await expect(page.getByTestId("dry-run-banner")).toBeVisible();
    await expect(page.getByTestId("bot-status-pill")).toContainText(
      /Bulk Uploader/i,
    );

    // Dark -> Light -> Dark mode toggle
    const html = page.locator("html");
    await expect(html).toHaveClass(/dark/);
    await page.getByTestId("theme-toggle").click();
    await expect(html).not.toHaveClass(/dark/);
    await page.getByTestId("theme-toggle").click();
    await expect(html).toHaveClass(/dark/);

    // Folder Browser modal opens and displays local directories
    await page.getByTestId("browse-folder-button").click();
    await expect(page.getByTestId("folder-browser-modal")).toBeVisible();
    await page.getByTestId("folder-browser-cancel").click();
    await expect(page.getByTestId("folder-browser-modal")).toBeHidden();

    // Scan fixture folder
    await page.getByTestId("folder-path-input").fill(fixtureDir);
    await page.getByTestId("scan-folder-button").click();

    await expect(page.getByTestId("gallery-grid")).toBeVisible();
    await expect(page.getByTestId("gallery-grid").locator("img")).toHaveCount(8);

    // Verify actual thumbnail image loaded cleanly (naturalWidth > 0)
    await expect
      .poll(async () => {
        return page
          .getByTestId("gallery-grid")
          .locator('img[alt="sample_1.png"]')
          .evaluate(
            (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
          );
      })
      .toBe(true);

    // Filter Oversized -> shows only oversized_photo.png
    await page.getByTestId("filter-status-oversized").click();
    await expect(page.getByTestId("gallery-grid").locator("img")).toHaveCount(1);
    await expect(page.getByTestId("gallery-grid")).toContainText(
      "oversized_photo.png",
    );

    expect(consoleErrors).toEqual([]);
  });

  test("runs Dry-Run batch upload with explicit Dropdown selection, Pause/Resume, Live Batch Preview, Logs and History", async ({
    page,
  }) => {
    await page.goto("/");

    // Dropdown does NOT auto-select a default channel
    await expect(page.getByTestId("guild-select")).toHaveValue("");
    await expect(page.getByTestId("channel-select")).toHaveValue("");

    await page.getByTestId("folder-path-input").fill(fixtureDir);
    await page.getByTestId("scan-folder-button").click();
    await expect(page.getByTestId("gallery-grid")).toBeVisible();

    // Start button remains disabled until user picks a server and channel
    await expect(page.getByTestId("start-upload-button")).toBeDisabled();

    await page.getByTestId("guild-select").selectOption("mock-guild-1");
    // Channel must STILL remain unselected after choosing guild
    await expect(page.getByTestId("channel-select")).toHaveValue("");
    await expect(page.getByTestId("start-upload-button")).toBeDisabled();

    await page.getByTestId("channel-select").selectOption("mock-chan-101");
    await expect(page.getByTestId("start-upload-button")).toBeEnabled();

    // Configure quick batches with visible pause window
    await ensureBatchParamsExpanded(page);
    await page.getByTestId("batch-size-input").fill("2");
    await page.getByTestId("upload-delay-input").fill("450");

    await page.getByTestId("start-upload-button").click();

    // Immediately displays Batch #1 with real loaded thumbnails
    const preview = page.getByTestId("active-batch-preview");
    await expect(preview).toBeVisible();
    await expect(preview).toContainText("Batch #1");
    await expect(preview.locator("img")).toHaveCount(2);
    await expect
      .poll(async () =>
        preview
          .locator("img")
          .first()
          .evaluate(
            (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
          ),
      )
      .toBe(true);

    // Pause -> verify status & preview paused badge -> Resume
    await page.getByTestId("pause-upload-button").click();
    await expect(page.getByTestId("job-status-badge")).toContainText(
      "Đang tạm dừng",
    );
    await expect(page.getByTestId("active-batch-status-badge")).toContainText(
      "Đang tạm dừng",
    );

    await page.getByTestId("resume-upload-button").click();
    await expect(page.getByTestId("job-status-badge")).toContainText("Hoàn tất", {
      timeout: 20_000,
    });
    // Live Preview MUST close completely once upload finishes!
    await expect(page.getByTestId("active-batch-preview")).toBeHidden();
    await expect(page.getByTestId("progress-percent")).toHaveText("100%");
    await expect(page.getByTestId("kpi-uploaded")).toHaveText("7");
    await expect(page.getByTestId("kpi-failed")).toHaveText("0");

    // Verify Live Logs tab (English log lines)
    await page.getByTestId("tab-logs").click();
    await expect(page.getByTestId("live-log-container")).toContainText(
      "Upload session completed",
    );

    // Verify History tab records completed session
    await page.getByTestId("tab-history").click();
    await expect(page.getByTestId("history-list")).toContainText(
      "7/7 thành công",
    );
  });

  test("surfaces failed batches without blocking queue and recovers via Retry Failed button", async ({
    page,
  }) => {
    await page.goto("/");

    // Start a dry-run job with simulated failure strictly on Batch #1
    const res = await page.request.post("/api/upload/start", {
      data: {
        folderPath: fixtureDir,
        channelId: "mock-chan-101",
        channelName: "kho-anh-chinh",
        batchSize: 2,
        uploadDelayMs: 50,
        retryDelayMs: 50,
        maxRetries: 1,
        maxFileSizeMb: 10,
        maxBatchPayloadMb: 25,
        moveToUploaded: true,
        dryRun: true,
        simulateFailureOnBatch: 1,
      },
    });
    expect(res.status()).toBe(202);

    // Wait for job completion with 2 failed (Batch 1) and 5 succeeded (Batches 2-4)
    await expect(page.getByTestId("job-status-badge")).toContainText("Hoàn tất", {
      timeout: 15_000,
    });
    await expect(page.getByTestId("failed-batches-banner")).toBeVisible();
    await expect(page.getByTestId("kpi-uploaded")).toHaveText("5");
    await expect(page.getByTestId("kpi-failed")).toHaveText("2");

    // Click Retry Failed and confirm full 7/7 recovery
    await page.getByTestId("retry-failed-button").click();
    await expect(page.getByTestId("kpi-uploaded")).toHaveText("7", {
      timeout: 15_000,
    });
    await expect(page.getByTestId("kpi-failed")).toHaveText("0");
    await expect(page.getByTestId("failed-batches-banner")).toBeHidden();
  });

  test("validates collapsible batch params (default closed, batchSize=10, maxFileSizeMb=10, maxBatchPayloadMb=100, reset defaults), dynamic VI/EN title, no Localhost Only badge, and full settings.json persistence", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    // Clear temp settings so fresh defaults are verified cleanly
    await fs.rm(path.resolve("./.tmp-e2e-data/settings.json"), { force: true });

    await page.goto("/", { waitUntil: "networkidle" });

    // 0. Header has NO "Localhost Only" badge & title has NO "Local"
    await expect(page.getByText("Localhost Only")).toHaveCount(0);
    await expect(page).toHaveTitle(
      "Discord Bulk Image Uploader - Bảng điều khiển",
    );

    // 1. Batch params dropdown starts CLOSED by default, opens on click, shows fresh defaults
    const toggle = page.getByTestId("batch-params-toggle");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByTestId("batch-params-content")).toBeHidden();
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByTestId("batch-params-content")).toBeVisible();

    const batchInput = page.getByTestId("batch-size-input");
    const maxFileInput = page.getByTestId("max-file-size-input");
    const maxBatchInput = page.getByTestId("max-batch-payload-input");

    await expect(batchInput).toHaveValue("10");
    await expect(maxFileInput).toHaveValue("10");
    await expect(maxBatchInput).toHaveValue("100");

    // Clearing Max / Image (MB) and blurring restores default 10
    await maxFileInput.click();
    await page.keyboard.press("Control+A");
    await page.keyboard.press("Backspace");
    await maxFileInput.blur();
    await expect(maxFileInput).toHaveValue("10");

    // 2. Manual typing into Batch Size (1-10): never produces "010"
    await batchInput.click();
    await page.keyboard.press("Control+A");
    await page.keyboard.press("Backspace");
    await page.keyboard.type("10");
    await expect(batchInput).toHaveValue("10");

    // Typing leading zero before 10 still produces "10", never "010"
    await batchInput.click();
    await page.keyboard.press("Control+A");
    await page.keyboard.type("010");
    await expect(batchInput).toHaveValue("10");

    // Values > 10 clamp strictly to 10
    await batchInput.fill("99");
    await expect(batchInput).toHaveValue("10");

    // Typing 0 or clearing and blurring clamps strictly to minimum 1
    await batchInput.click();
    await page.keyboard.press("Control+A");
    await page.keyboard.type("0");
    await batchInput.blur();
    await expect(batchInput).toHaveValue("1");

    // ArrowUp steps smoothly within [1, 10]
    await batchInput.focus();
    await page.keyboard.press("ArrowUp");
    await expect(batchInput).toHaveValue("2");

    // Edit Max / Batch (MB) to 75 to test settings.json persistence across restart
    await maxBatchInput.fill("75");
    await expect(maxBatchInput).toHaveValue("75");

    // 3. Language switching VI -> EN updates document.title & persists via settings.json even if localStorage is wiped!
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    await expect(page.getByText("1. Thư mục ảnh nguồn")).toBeVisible();
    await expect(page.getByTestId("tab-gallery")).toContainText("Thư viện ảnh");

    await page.getByTestId("language-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page).toHaveTitle("Discord Bulk Image Uploader - Dashboard");
    await expect(page.getByText("1. Source Image Folder")).toBeVisible();
    await expect(page.getByText("Images / Batch (1–10)")).toBeVisible();
    await expect(page.getByText("Max / Image (MB)")).toBeVisible();
    await expect(page.getByTestId("tab-gallery")).toContainText("Gallery");
    await expect(page.getByTestId("tab-logs")).toContainText("Live Logs");
    await expect(page.getByTestId("tab-history")).toContainText("History");
    // Dry-Run toggle is inside Settings Drawer, NOT on main Header
    await expect(page.locator("header").getByTestId("dry-run-toggle")).toHaveCount(0);
    await page.getByTestId("settings-button").click();
    await expect(page.getByTestId("dry-run-toggle")).toContainText("Dry-Run: ON");
    await page.getByTestId("settings-drawer-close").click();

    // Toggle Live Log auto-scroll off to verify persistence too
    await page.getByTestId("tab-logs").click();
    await page.getByTestId("live-log-autoscroll-checkbox").uncheck();

    // Give serialized PUT /api/settings a brief moment, wipe localStorage (simulating Electron restart on a new port), and reload!
    await page.waitForTimeout(250);
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "networkidle" });

    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page).toHaveTitle("Discord Bulk Image Uploader - Dashboard");
    await expect(page.getByText("1. Source Image Folder")).toBeVisible();
    await expect(page.getByTestId("batch-params-toggle")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(page.getByTestId("batch-size-input")).toHaveValue("2");
    await expect(page.getByTestId("max-batch-payload-input")).toHaveValue("75");
    await page.getByTestId("tab-logs").click();
    await expect(
      page.getByTestId("live-log-autoscroll-checkbox"),
    ).not.toBeChecked();
    await page.getByTestId("live-log-autoscroll-checkbox").check();

    // Click Reset defaults -> restores all 6 numeric settings (batchSize=10, maxBatchPayloadMb=100)
    await page.getByTestId("reset-batch-params-button").click();
    await expect(page.getByTestId("batch-size-input")).toHaveValue("10");
    await expect(page.getByTestId("max-file-size-input")).toHaveValue("10");
    await expect(page.getByTestId("max-batch-payload-input")).toHaveValue(
      "100",
    );

    // Collapse batch params dropdown & switch back to Vietnamese -> verify both persist cleanly
    await page.getByTestId("batch-params-toggle").click();
    await expect(page.getByTestId("batch-params-toggle")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await page.getByTestId("language-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    await expect(page).toHaveTitle(
      "Discord Bulk Image Uploader - Bảng điều khiển",
    );
    await page.waitForTimeout(250);

    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    await expect(page.getByTestId("batch-params-toggle")).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    expect(consoleErrors).toEqual([]);
  });

  test("supports 3-part Gallery pagination (horizontal 1 2 3, vertical combobox, debounced page jump, tab reset) and isolated Channel validation", async ({
    page,
  }) => {
    await page.goto("/");

    // Scan 106-image folder -> default 24/page = 5 pages (24*4 + 10)
    await page.getByTestId("folder-path-input").fill(multiPageDir);
    await page.getByTestId("scan-folder-button").click();

    await expect(page.getByTestId("gallery-grid")).toBeVisible();
    await expect(page.getByTestId("gallery-page-size-select")).toHaveValue("24");
    // Bottom GalleryPagination MUST NOT show a duplicate per-page selector!
    await expect(page.getByTestId("pagination-page-size")).toHaveCount(0);
    await expect(page.getByTestId("gallery-grid").locator("img")).toHaveCount(
      24,
    );
    await expect(page.getByTestId("pagination-current-summary")).toHaveText(
      "1/5",
    );

    // 1. Horizontal page buttons 1, 2, 3
    await expect(page.getByTestId("pagination-page-1")).toBeVisible();
    await expect(page.getByTestId("pagination-page-2")).toBeVisible();
    await expect(page.getByTestId("pagination-page-3")).toBeVisible();

    await page.getByTestId("pagination-page-2").click();
    await expect(page.getByTestId("pagination-current-summary")).toHaveText(
      "2/5",
    );
    await expect(page.getByTestId("pagination-combobox")).toHaveValue("2");
    await expect(page.getByTestId("pagination-jump-input")).toHaveValue("2");

    // 2. Vertical Combobox selects Page 5 (10 items remaining)
    await page.getByTestId("pagination-combobox").selectOption("5");
    await expect(page.getByTestId("pagination-current-summary")).toHaveText(
      "5/5",
    );
    await expect(page.getByTestId("gallery-grid").locator("img")).toHaveCount(
      10,
    );

    // 3. Direct Page Jump input auto-navigates after debounce without pressing Enter
    const jumpInput = page.getByTestId("pagination-jump-input");
    await jumpInput.click();
    await page.keyboard.press("Control+A");
    await page.keyboard.type("3");
    await expect(page.getByTestId("pagination-current-summary")).toHaveText(
      "3/5",
      { timeout: 3000 },
    );

    // 4. Switching filter tabs ALWAYS resets back to Page 1
    await page.getByTestId("filter-status-oversized").click();
    await expect(page.getByTestId("pagination-current-summary")).toHaveText(
      "1/1",
    );
    await page.getByTestId("filter-status-all").click();
    await expect(page.getByTestId("pagination-current-summary")).toHaveText(
      "1/5",
    );
    await expect(page.getByTestId("pagination-combobox")).toHaveValue("1");

    // 5. Strict separation between Dropdown and Manual Channel ID + invalid Channel rejection
    await expect(page.getByTestId("guild-select")).toHaveValue("");
    await expect(page.getByTestId("channel-select")).toHaveValue("");

    // Switch to Manual ID tab and test nonexistent Channel ID
    await page.getByTestId("manual-channel-tab").click();
    await page
      .getByTestId("manual-channel-input")
      .fill("999999999999999999");

    // Clicking Verify reports error clearly
    await page.getByTestId("verify-channel-button").click();
    await expect(page.getByTestId("manual-channel-error")).toBeVisible();
    await expect(page.getByTestId("manual-channel-verified")).toBeHidden();

    // Clicking Start Upload with nonexistent Channel ID MUST fail and NOT start upload
    await page.getByTestId("start-upload-button").click();
    await expect(page.getByTestId("action-error-banner")).toBeVisible();
    await expect(page.getByTestId("manual-channel-error")).toBeVisible();
    await expect(page.getByTestId("job-status-badge")).not.toContainText(
      "Đang tải lên",
    );

    // Switch back to Dropdown tab -> confirm Dropdown state remained untouched
    await page.getByTestId("dropdown-channel-tab").click();
    await expect(page.getByTestId("guild-select")).toHaveValue("");
    await expect(page.getByTestId("channel-select")).toHaveValue("");

    // Select a guild & channel in Dropdown -> switch back to Manual ID -> confirm Manual ID stayed intact
    await page.getByTestId("guild-select").selectOption("mock-guild-1");
    await page.getByTestId("channel-select").selectOption("mock-chan-102");
    await page.getByTestId("manual-channel-tab").click();
    await expect(page.getByTestId("manual-channel-input")).toHaveValue(
      "999999999999999999",
    );

    // Enter a valid mock channel ID in Manual tab and verify success
    await page.getByTestId("manual-channel-input").fill("mock-chan-101");
    await page.getByTestId("verify-channel-button").click();
    await expect(page.getByTestId("manual-channel-verified")).toContainText(
      "#kho-anh-chinh",
    );
  });

  test("supports 3-level Server -> Category -> Channel/Thread dropdown with Refresh, closes preview on Stop, and runs cancellable Post-Upload Power Action", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });

    // 1. 3-level Dropdown: Server -> Category -> Channel/Thread + Refresh button
    await page.getByTestId("guild-select").selectOption("mock-guild-1");
    const catSelect = page.getByTestId("category-select");
    const chanSelect = page.getByTestId("channel-select");

    await expect(catSelect).toHaveValue("__all__");
    await expect(chanSelect).toHaveValue("");
    await expect(chanSelect.locator("option")).toHaveCount(5); // placeholder + 4 channels/threads

    // Filter by Category "Image Archive" (mock-cat-1) -> shows #kho-anh-chinh + active thread #album-thang-12
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/settings") &&
          res.request().method() === "PUT" &&
          res.ok(),
      ),
      catSelect.selectOption("mock-cat-1"),
    ]);
    await expect(chanSelect).toHaveValue("");
    await expect(chanSelect.locator("option")).toHaveCount(3); // placeholder + 2 items in mock-cat-1
    await expect(chanSelect).toContainText("album-thang-12");

    // Reloading (even with localStorage cleared) remembers Server & Category while keeping Channel unselected!
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByTestId("guild-select")).toHaveValue("mock-guild-1");
    await expect(page.getByTestId("category-select")).toHaveValue("mock-cat-1");
    await expect(page.getByTestId("channel-select")).toHaveValue("");

    // Click Refresh button -> reloads full channel list cleanly & preserves Server + Category while keeping Channel unselected
    await page.getByTestId("refresh-channels-button").click();
    await expect(page.getByTestId("guild-select")).toHaveValue("mock-guild-1");
    await expect(catSelect).toHaveValue("mock-cat-1");
    await expect(chanSelect).toHaveValue("");
    await expect(chanSelect.locator("option")).toHaveCount(3);

    // Switch back to all categories to confirm all 4 channels/threads exist
    await catSelect.selectOption("__all__");
    await expect(chanSelect.locator("option")).toHaveCount(5);

    // Select active thread #album-thang-12
    await chanSelect.selectOption("mock-thread-301");

    // Scan fixture folder
    await page.getByTestId("folder-path-input").fill(fixtureDir);
    await page.getByTestId("scan-folder-button").click();
    await expect(page.getByTestId("gallery-grid")).toBeVisible();

    // 2. Stop button ("Dừng hẳn") closes ActiveBatchPreview completely and does NOT trigger power action
    await ensureBatchParamsExpanded(page);
    await page.getByTestId("batch-size-input").fill("2");
    await page.getByTestId("upload-delay-input").fill("800");
    await page.getByTestId("post-upload-action-select").selectOption("sleep");

    await page.getByTestId("start-upload-button").click();
    await expect(page.getByTestId("active-batch-preview")).toBeVisible();

    await page.getByTestId("stop-upload-button").click();
    await expect(page.getByTestId("active-batch-preview")).toBeHidden();
    await expect(page.getByTestId("job-status-badge")).toContainText("Đã dừng", {
      timeout: 10_000,
    });
    // Power action must NOT trigger when user clicked Stop!
    await expect(page.getByTestId("power-action-banner")).toBeHidden();

    // 3. Changing postUploadAction LIVE WHILE UPLOADING ("none" -> "shutdown") triggers countdown upon natural completion!
    await page.getByTestId("upload-delay-input").fill("220");
    await page.getByTestId("post-upload-action-select").selectOption("none");
    await page.getByTestId("start-upload-button").click();

    await expect(page.getByTestId("job-status-badge")).toContainText(
      "Đang tải lên",
    );
    await expect(page.getByTestId("post-upload-action-select")).toBeEnabled();
    await page.getByTestId("post-upload-action-select").selectOption("shutdown");

    await expect(page.getByTestId("job-status-badge")).toContainText("Hoàn tất", {
      timeout: 15_000,
    });
    await expect(page.getByTestId("active-batch-preview")).toBeHidden();
    await expect(page.getByTestId("power-action-banner")).toBeVisible();
    await expect(page.getByTestId("cancel-power-action-button")).toBeVisible();

    // Cancel power countdown cleanly
    await page.getByTestId("cancel-power-action-button").click();
    await expect(page.getByTestId("cancel-power-action-button")).toBeHidden();
    await expect(page.getByTestId("power-action-banner")).toContainText(
      "Đã hủy",
    );

    // Reloading app resets postUploadAction safely back to "none"
    await page.reload();
    await expect(page.getByTestId("post-upload-action-select")).toHaveValue(
      "none",
    );
  });

  test("supports deleting/clearing recent folders, collapsing Live Preview to a single bar (persisted), and 3-part History pagination (5/10/20 per page)", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });

    // 1. Recent Folders: remove individual item (x) & Clear All, persisted across reload
    await page.getByTestId("folder-path-input").fill(fixtureDir);
    await page.getByTestId("scan-folder-button").click();
    await expect(page.getByTestId("gallery-grid")).toBeVisible();

    await page.getByTestId("folder-path-input").fill(multiPageDir);
    await page.getByTestId("scan-folder-button").click();
    await expect(page.getByTestId("recent-folder-item")).toHaveCount(2);

    // Click 'x' on the first recent folder chip -> drops to 1 and keeps active gallery untouched
    await page.getByTestId("remove-recent-folder-button").first().click();
    await expect(page.getByTestId("recent-folder-item")).toHaveCount(1);
    await expect(page.getByTestId("gallery-grid")).toBeVisible();

    // Reload and confirm removal persisted in settings.json
    await page.reload();
    await expect(page.getByTestId("recent-folder-item")).toHaveCount(1);

    // Click Clear All -> removes section and persists across reload
    await page.getByTestId("clear-recent-folders-button").click();
    await expect(page.getByTestId("recent-folders-section")).toBeHidden();
    await page.reload();
    await expect(page.getByTestId("recent-folders-section")).toBeHidden();

    // 2. Collapsible Live Batch Preview (persisted in settings.json, skips thumbnails when collapsed)
    await page.getByTestId("folder-path-input").fill(fixtureDir);
    await page.getByTestId("scan-folder-button").click();
    await page.getByTestId("guild-select").selectOption("mock-guild-1");
    await page.getByTestId("channel-select").selectOption("mock-chan-101");
    await ensureBatchParamsExpanded(page);
    await page.getByTestId("batch-size-input").fill("2");
    await page.getByTestId("upload-delay-input").fill("900");

    await page.getByTestId("start-upload-button").click();
    await expect(page.getByTestId("active-batch-preview")).toBeVisible();
    await expect(page.getByTestId("active-batch-thumbnails")).toBeVisible();

    // Collapse to a single compact bar -> thumbnails unmount completely
    await page.getByTestId("toggle-preview-collapse").click();
    await expect(page.getByTestId("toggle-preview-collapse")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await expect(page.getByTestId("active-batch-preview")).toBeVisible();
    await expect(page.getByTestId("active-batch-thumbnails")).toBeHidden();

    // Stop upload -> entire preview section still closes completely
    await page.getByTestId("stop-upload-button").click();
    await expect(page.getByTestId("active-batch-preview")).toBeHidden();
    await expect(page.getByTestId("job-status-badge")).toContainText("Đã dừng", {
      timeout: 10_000,
    });

    // Reload and start again -> collapsed preference persisted from settings.json
    await page.reload({ waitUntil: "networkidle" });
    await page.getByTestId("folder-path-input").fill(fixtureDir);
    await page.getByTestId("scan-folder-button").click();
    await page.getByTestId("guild-select").selectOption("mock-guild-1");
    await page.getByTestId("channel-select").selectOption("mock-chan-101");
    await ensureBatchParamsExpanded(page);
    await page.getByTestId("batch-size-input").fill("2");
    await page.getByTestId("upload-delay-input").fill("500");

    await page.getByTestId("start-upload-button").click();
    await expect(page.getByTestId("active-batch-preview")).toBeVisible();
    await expect(page.getByTestId("active-batch-thumbnails")).toBeHidden();

    // Expand back -> thumbnails appear immediately, then close cleanly on finish
    await page.getByTestId("toggle-preview-collapse").click();
    await expect(page.getByTestId("active-batch-thumbnails")).toBeVisible();
    await expect(page.getByTestId("job-status-badge")).toContainText("Hoàn tất", {
      timeout: 20_000,
    });
    await expect(page.getByTestId("active-batch-preview")).toBeHidden();

    // 3. History 3-part pagination (default 5 per page + 5/10/20 selector)
    const seededHistory = Array.from({ length: 12 }, (_, idx) => ({
      id: `seed-run-${idx + 1}`,
      startedAt: `2026-12-22T0${Math.floor(idx / 6)}:${String((idx * 5) % 60).padStart(2, "0")}:00.000Z`,
      finishedAt: `2026-12-22T0${Math.floor(idx / 6)}:${String((idx * 5 + 2) % 60).padStart(2, "0")}:00.000Z`,
      status: "completed",
      folderPath: `C:\\Demo\\Album_${idx + 1}`,
      folderName: `Album_${idx + 1}`,
      channelId: "mock-chan-101",
      channelName: "kho-anh-chinh",
      dryRun: true,
      totalImages: 10,
      uploadedImages: 10,
      failedImages: 0,
      oversizedImages: 0,
      logFileName: "",
    }));
    await fs.mkdir(path.resolve("./.tmp-e2e-data"), { recursive: true });
    await fs.writeFile(
      path.resolve("./.tmp-e2e-data/history.json"),
      JSON.stringify(seededHistory, null, 2),
      "utf8",
    );

    await page.getByTestId("tab-history").click();
    await expect(page.getByTestId("history-item")).toHaveCount(5);
    await expect(
      page.getByTestId("history-pagination-current-summary"),
    ).toHaveText("1/3");
    await expect(page.getByTestId("history-pagination-page-size")).toHaveValue(
      "5",
    );

    // Horizontal page 2
    await page.getByTestId("history-pagination-page-2").click();
    await expect(
      page.getByTestId("history-pagination-current-summary"),
    ).toHaveText("2/3");
    await expect(page.getByTestId("history-list")).toContainText("Album_6");

    // Vertical combobox -> Page 3 (2 items remaining: Album_11, Album_12)
    await page.getByTestId("history-pagination-combobox").selectOption("3");
    await expect(
      page.getByTestId("history-pagination-current-summary"),
    ).toHaveText("3/3");
    await expect(page.getByTestId("history-item")).toHaveCount(2);

    // Direct Page Jump input (auto-navigates after debounce without Enter)
    const histJump = page.getByTestId("history-pagination-jump-input");
    await histJump.click();
    await page.keyboard.press("Control+A");
    await page.keyboard.type("2");
    await expect(
      page.getByTestId("history-pagination-current-summary"),
    ).toHaveText("2/3", { timeout: 3000 });

    // Switch page size 5 -> 10 -> resets cleanly to page 1/2 showing 10 items & persists across reload
    await page.getByTestId("history-pagination-page-size").selectOption("10");
    await expect(
      page.getByTestId("history-pagination-current-summary"),
    ).toHaveText("1/2");
    await expect(page.getByTestId("history-item")).toHaveCount(10);

    await page.waitForTimeout(200);
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "networkidle" });
    await page.getByTestId("tab-history").click();
    await expect(page.getByTestId("history-pagination-page-size")).toHaveValue(
      "10",
    );
    await page.getByTestId("history-pagination-page-size").selectOption("5");
  });

  test("supports configurable Gallery size/density, Uploaded tab with moveToUploaded=false after Stop, Reload Reset, History inline Log Viewer, Footer, Back-to-Top, and /docs", async ({
    page,
    context,
  }) => {
    const consoleErrors: string[] = [];
    const failedThumbRequests: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.url().includes("/api/folders/thumbnail") && res.status() >= 400) {
        failedThumbRequests.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.goto("/");

    // 1. Footer copyright is visible
    await expect(page.getByTestId("app-footer")).toBeVisible();
    await expect(page.getByTestId("app-footer")).toContainText(
      "© 2026 Phat Luu. All rights reserved.",
    );

    // 2. Gallery configurable page size (12/24/36/48) + density (Compact/Standard/Large) persisted in localStorage
    await page.getByTestId("folder-path-input").fill(multiPageDir);
    await page.getByTestId("scan-folder-button").click();
    await expect(page.getByTestId("gallery-grid")).toBeVisible();

    await page.getByTestId("gallery-page-size-select").selectOption("12");
    await expect(page.getByTestId("gallery-grid").locator("img")).toHaveCount(
      12,
    );
    await expect(page.getByTestId("pagination-current-summary")).toHaveText(
      "1/9",
    );

    await page.getByTestId("gallery-density-compact").click();
    await expect(page.getByTestId("gallery-grid")).toHaveAttribute(
      "data-density",
      "compact",
    );

    // Persist across reload EVEN after clearing localStorage (verifies settings.json persistence!)
    await page.waitForTimeout(250);
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByTestId("gallery-page-size-select")).toHaveValue("12");
    await expect(page.getByTestId("gallery-grid")).toHaveAttribute(
      "data-density",
      "compact",
    );
    await expect(page.getByTestId("gallery-grid").locator("img")).toHaveCount(
      12,
    );

    // 3. Back-to-Top button: hidden at top, appears after scrolling > 300px, scrolls smoothly back to top
    await page.getByTestId("gallery-page-size-select").selectOption("48");
    await page.getByTestId("gallery-density-large").click();
    await expect(page.getByTestId("gallery-grid").locator("img")).toHaveCount(
      48,
    );

    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.getByTestId("back-to-top-button")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    await page.evaluate(() => window.scrollTo(0, 900));
    await expect(page.getByTestId("back-to-top-button")).toHaveAttribute(
      "aria-hidden",
      "false",
    );
    await page.getByTestId("back-to-top-button").click();
    await expect
      .poll(async () => page.evaluate(() => Math.round(window.scrollY)), {
        timeout: 4000,
      })
      .toBe(0);

    // Restore standard 24/page for clean state
    await page.getByTestId("gallery-page-size-select").selectOption("24");
    await page.getByTestId("gallery-density-standard").click();

    // 4. Bug #4 fix: Uncheck moveToUploaded -> upload Batch #1 -> Stop -> click "Đã gửi" tab -> images & Lightbox load with zero 404s!
    await page.getByTestId("folder-path-input").fill(fixtureDir);
    await page.getByTestId("scan-folder-button").click();
    await expect(page.getByTestId("gallery-grid")).toBeVisible();

    const moveCheckbox = page.getByTestId("move-to-uploaded-checkbox");
    if (await moveCheckbox.isChecked()) {
      await moveCheckbox.uncheck();
    }
    await expect(moveCheckbox).not.toBeChecked();

    await page.getByTestId("guild-select").selectOption("mock-guild-1");
    await page.getByTestId("channel-select").selectOption("mock-chan-101");
    await ensureBatchParamsExpanded(page);
    await page.getByTestId("batch-size-input").fill("2");
    await page.getByTestId("upload-delay-input").fill("1000");

    await page.getByTestId("start-upload-button").click();
    // Wait until Batch #1 (2 images) finishes uploading before stopping
    await expect(page.getByTestId("kpi-uploaded")).toHaveText("2", {
      timeout: 10_000,
    });

    await page.getByTestId("stop-upload-button").click();
    await expect(page.getByTestId("job-status-badge")).toContainText("Đã dừng", {
      timeout: 10_000,
    });

    // Switch to "Đã gửi" tab and verify all 2 root-uploaded images load cleanly
    await page.getByTestId("filter-status-uploaded").click();
    await expect(page.getByTestId("gallery-grid").locator("img")).toHaveCount(2);
    await expect
      .poll(async () =>
        page
          .getByTestId("gallery-grid")
          .locator("img")
          .evaluateAll((imgs: HTMLImageElement[]) =>
            imgs.every((img) => img.complete && img.naturalWidth > 0),
          ),
      )
      .toBe(true);

    // Open Lightbox on the first uploaded image and verify it loads cleanly too
    await page.getByTestId("gallery-grid").locator("button").first().click();
    await expect(page.getByTestId("lightbox-image")).toBeVisible();
    await expect
      .poll(async () =>
        page
          .getByTestId("lightbox-image")
          .evaluate(
            (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
          ),
      )
      .toBe(true);
    await page.getByTestId("lightbox-close-button").click();
    await expect(page.getByTestId("lightbox-image")).toBeHidden();
    expect(failedThumbRequests).toEqual([]);

    // 5. Reloading after stopped/finished run resets ProgressOverview metrics & Live Logs to Ready
    await page.reload();
    await expect(page.getByTestId("job-status-badge")).toContainText("Sẵn sàng");
    await expect(page.getByTestId("progress-percent")).toHaveText("0%");
    await expect(page.getByTestId("kpi-uploaded")).toHaveText("0");
    await expect(page.getByTestId("kpi-speed")).toHaveText("—");

    await page.getByTestId("tab-logs").click();
    await expect(page.getByTestId("live-log-container")).toContainText(
      "Chưa có nhật ký hoạt động cho phiên này.",
    );

    // 6. History Tab still keeps the stopped run & opens inline Log Viewer Modal
    await page.getByTestId("tab-history").click();
    await expect(page.getByTestId("view-history-log-button").first()).toBeVisible();
    await page.getByTestId("view-history-log-button").first().click();
    await expect(page.getByTestId("history-log-modal")).toBeVisible();
    await expect(page.getByTestId("history-log-content")).toContainText(
      "Batch #1 succeeded",
    );

    // Filter inside History Log Viewer modal
    await page.getByTestId("history-log-search").fill("Batch #1 succeeded");
    await expect(page.getByTestId("history-log-content")).toContainText(
      "Batch #1 succeeded",
    );
    await page.getByTestId("history-log-close-button").click();
    await expect(page.getByTestId("history-log-modal")).toBeHidden();

    // 7. Reloading while a job is actively PAUSED preserves live job control
    await page.getByTestId("tab-gallery").click();
    await page.getByTestId("guild-select").selectOption("mock-guild-1");
    await page.getByTestId("channel-select").selectOption("mock-chan-101");
    await ensureBatchParamsExpanded(page);
    await page.getByTestId("batch-size-input").fill("2");
    await page.getByTestId("upload-delay-input").fill("1200");
    await page.getByTestId("start-upload-button").click();
    await page.getByTestId("pause-upload-button").click();
    await expect(page.getByTestId("job-status-badge")).toContainText(
      "Đang tạm dừng",
    );

    await page.reload();
    await expect(page.getByTestId("job-status-badge")).toContainText(
      "Đang tạm dừng",
      { timeout: 10_000 },
    );
    await page.getByTestId("stop-upload-button").click();
    await expect(page.getByTestId("job-status-badge")).toContainText("Đã dừng", {
      timeout: 10_000,
    });

    // 8. Neutral folder placeholder/tooltip + Docs Side Panel (blurred backdrop) + standalone /docs route
    await page.getByTestId("folder-path-input").fill("");
    await expect(page.getByTestId("folder-path-input")).toHaveAttribute(
      "placeholder",
      "Nhập đường dẫn thư mục ảnh...",
    );
    await expect(page.getByTestId("folder-path-input")).toHaveAttribute(
      "title",
      "Nhập đường dẫn thư mục ảnh...",
    );

    // Clicking Header Docs button opens Side Panel Drawer with blurred backdrop (no new tab!)
    await page.getByTestId("docs-button").click();
    await expect(page.getByTestId("docs-drawer")).toBeVisible();
    await expect(page.getByTestId("docs-drawer-backdrop")).toHaveClass(
      /backdrop-blur/,
    );

    // Search filter + highlight inside Docs Side Panel
    const docsDrawer = page.getByTestId("docs-drawer");
    await docsDrawer.getByTestId("docs-search-input").fill("429");
    await expect(page.locator("#drawer-troubleshooting")).toBeVisible();
    await expect(page.locator("#drawer-bot-setup")).toBeHidden();
    const highlights = docsDrawer.getByTestId("docs-search-highlight");
    expect(await highlights.count()).toBeGreaterThan(0);
    await expect(highlights.first()).toContainText("429");

    await docsDrawer.getByTestId("docs-search-input").fill("");
    await expect(page.locator("#drawer-bot-setup")).toBeVisible();
    await expect(highlights).toHaveCount(0);

    // Back-to-Top button inside Docs Side Panel
    const drawerScroll = page.getByTestId("docs-drawer-scroll");
    const drawerBackToTop = page.getByTestId("docs-drawer-back-to-top");
    await expect(drawerBackToTop).toHaveAttribute("aria-hidden", "true");
    await drawerScroll.evaluate((el) => {
      el.scrollTop = 900;
      el.dispatchEvent(new Event("scroll"));
    });
    await expect(drawerBackToTop).toHaveAttribute("aria-hidden", "false");
    await drawerBackToTop.click();
    await expect
      .poll(
        async () => drawerScroll.evaluate((el) => Math.round(el.scrollTop)),
        { timeout: 4000 },
      )
      .toBe(0);

    // Close Docs Side Panel cleanly via close button
    await page.getByTestId("docs-drawer-close").click();
    await expect(page.getByTestId("docs-drawer")).toBeHidden();

    // Also verify direct /docs standalone page still works cleanly with Sticky TOC & Back-to-Top
    const docsPage = await context.newPage();
    const docsConsoleErrors: string[] = [];
    docsPage.on("console", (msg) => {
      if (msg.type() === "error") docsConsoleErrors.push(msg.text());
    });

    await docsPage.goto("/docs", { waitUntil: "networkidle" });
    await expect(docsPage.getByTestId("docs-toc")).toBeVisible();
    await expect(docsPage.getByTestId("app-footer")).toContainText(
      "© 2026 Phat Luu. All rights reserved.",
    );

    // Switch language VI -> EN on /docs
    await docsPage.getByTestId("docs-language-toggle").click();
    await expect(docsPage.locator("h2")).toContainText("Documentation");
    await expect(docsPage.locator("#quick-start")).toContainText(
      "Quick Start in 3 Steps",
    );
    await docsPage.getByTestId("docs-language-toggle").click();

    // Verify Back-to-Top on /docs
    await docsPage.evaluate(() => window.scrollTo(0, 900));
    await expect(docsPage.getByTestId("back-to-top-button")).toHaveAttribute(
      "aria-hidden",
      "false",
    );
    await docsPage.getByTestId("back-to-top-button").click();
    await expect
      .poll(async () => docsPage.evaluate(() => Math.round(window.scrollY)), {
        timeout: 4000,
      })
      .toBe(0);

    await docsPage.close();

    // 9. Settings Side Panel (gear icon, blurred backdrop, no Desktop badge, hidden status while checking, Dry-Run & Safety Countdown min 10s + reset)
    await page.getByTestId("settings-button").click();
    await expect(page.getByTestId("settings-drawer")).toBeVisible();
    await expect(page.getByTestId("settings-drawer-backdrop")).toHaveClass(
      /backdrop-blur/,
    );
    await expect(page.getByTestId("settings-current-version")).toContainText(
      "v1.2.0",
    );
    await expect(page.getByTestId("settings-drawer")).not.toContainText(
      "Desktop (Auto-Update)",
    );
    await expect(page.getByTestId("settings-drawer")).not.toContainText(
      "Portable / Web",
    );
    await expect(page.getByTestId("settings-drawer")).toContainText(
      "Tự động tải dưới nền",
    );
    await expect(page.getByTestId("settings-drawer")).not.toContainText(
      "Discord / VS Code",
    );
    await expect(page.getByTestId("settings-drawer")).not.toContainText(
      ".blockmap",
    );
    await expect(page.getByTestId("settings-data-dir")).toBeVisible();
    await expect(page.getByTestId("update-mode-ask")).toBeChecked();

    // Safety Countdown config (min 10s, default 60s, Reset default)
    const countdownInput = page.getByTestId("settings-power-countdown-input");
    await expect(countdownInput).toHaveValue("60");
    await countdownInput.click();
    await page.keyboard.press("Control+A");
    await page.keyboard.type("4");
    await countdownInput.blur();
    await expect(countdownInput).toHaveValue("10");

    await countdownInput.fill("25");
    await countdownInput.blur();
    await expect(countdownInput).toHaveValue("25");

    // Switch to Mode 2 (Auto-download) & toggle autoCheckUpdates, then verify persistence across reload
    await page.getByTestId("update-mode-auto").check();
    await page.getByTestId("auto-check-updates-checkbox").uncheck();

    // Delay /api/app/updates briefly so we prove update-status-box is HIDDEN while status === "checking"!
    await page.route("**/api/app/updates", async (route) => {
      await new Promise((r) => setTimeout(r, 350));
      await route.continue();
    });
    await page.getByTestId("check-updates-button").click();
    await expect(page.getByTestId("update-status-box")).toBeHidden();
    await expect(page.getByTestId("update-status-box")).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByTestId("update-status-box")).toContainText(
      "phiên bản mới nhất",
    );
    // Re-checking hides the previous green box immediately while checking!
    await page.getByTestId("check-updates-button").click();
    await expect(page.getByTestId("update-status-box")).toBeHidden();
    await expect(page.getByTestId("update-status-box")).toBeVisible({
      timeout: 5000,
    });
    await page.unroute("**/api/app/updates");

    await page.getByTestId("settings-drawer-close").click();
    await expect(page.getByTestId("settings-drawer")).toBeHidden();

    // Reload (even with localStorage cleared) and confirm update preferences + countdown persisted in settings.json
    await page.waitForTimeout(200);
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "networkidle" });
    await page.getByTestId("settings-button").click();
    await expect(page.getByTestId("update-mode-auto")).toBeChecked();
    await expect(page.getByTestId("auto-check-updates-checkbox")).not.toBeChecked();
    await expect(
      page.getByTestId("settings-power-countdown-input"),
    ).toHaveValue("25");

    // Click Reset default on safety countdown -> returns to 60s
    await page.getByTestId("settings-reset-power-countdown").click();
    await expect(
      page.getByTestId("settings-power-countdown-input"),
    ).toHaveValue("60");

    // Restore default Mode 1 & autoCheck=true
    await page.getByTestId("update-mode-ask").check();
    await page.getByTestId("auto-check-updates-checkbox").check();

    // 10. Bot Token Modal navigation context + hiding input/save when saved + inline delete confirmation
    // 10a. Opening from Settings Side Panel -> clicking Cancel or X returns to Settings Side Panel!
    await page.getByTestId("settings-open-token-button").click();
    await expect(page.getByTestId("settings-drawer")).toBeHidden();
    await expect(page.getByTestId("bot-token-modal")).toBeVisible();
    await page.getByTestId("bot-token-cancel-button").click();
    await expect(page.getByTestId("bot-token-modal")).toBeHidden();
    await expect(page.getByTestId("settings-drawer")).toBeVisible();

    // 10b. Re-open from Settings, save token -> input & save button HIDE; delete requires confirmation
    await page.getByTestId("settings-open-token-button").click();
    await expect(page.getByTestId("bot-token-modal")).toBeVisible();
    await page.getByTestId("bot-token-input").fill("Bot e2e-demo-token-12345");
    await page.getByTestId("bot-token-save-button").click();
    await expect(page.getByTestId("bot-token-success")).toBeVisible();
    // When token is saved, input & Save button MUST be hidden!
    await expect(page.getByTestId("bot-token-save-button")).toBeHidden();
    await expect(page.getByTestId("bot-token-input")).toBeHidden();
    await expect(page.getByTestId("bot-token-clear-button")).toBeVisible();

    // Click Remove -> confirmation prompt appears; clicking Keep preserves token
    await page.getByTestId("bot-token-clear-button").click();
    await expect(page.getByTestId("bot-token-confirm-delete-box")).toBeVisible();
    await page.getByTestId("bot-token-cancel-delete-button").click();
    await expect(page.getByTestId("bot-token-confirm-delete-box")).toBeHidden();
    await expect(page.getByTestId("bot-token-clear-button")).toBeVisible();
    await expect(page.getByTestId("bot-token-save-button")).toBeHidden();

    // Click Remove -> Confirm remove -> token deleted & input + Save button reappear
    await page.getByTestId("bot-token-clear-button").click();
    await page.getByTestId("bot-token-confirm-delete-button").click();
    await expect(page.getByTestId("bot-token-clear-button")).toBeHidden();
    await expect(page.getByTestId("bot-token-input")).toBeVisible();
    await expect(page.getByTestId("bot-token-save-button")).toBeVisible();

    // Clicking X returns to Settings Side Panel (since opened from Settings)
    await page.getByTestId("bot-token-close-button").click();
    await expect(page.getByTestId("bot-token-modal")).toBeHidden();
    await expect(page.getByTestId("settings-drawer")).toBeVisible();
    await page.getByTestId("settings-drawer-close").click();
    await expect(page.getByTestId("settings-drawer")).toBeHidden();

    // 10c. Opening from main Header key button -> closing returns directly to Dashboard (Settings stays closed)
    await page.getByTestId("bot-token-settings-button").click();
    await expect(page.getByTestId("bot-token-modal")).toBeVisible();
    await page.getByTestId("bot-token-close-button").click();
    await expect(page.getByTestId("bot-token-modal")).toBeHidden();
    await expect(page.getByTestId("settings-drawer")).toBeHidden();

    expect(consoleErrors).toEqual([]);
    expect(docsConsoleErrors).toEqual([]);
  });
});

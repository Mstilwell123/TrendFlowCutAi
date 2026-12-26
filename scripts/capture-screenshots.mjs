import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT = process.env.SHOT_DIR || "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { name: "390", width: 390, height: 844 },
  { name: "1280", width: 1280, height: 800 },
];

async function waitForServer() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const response = await fetch(BASE);
      if (response.ok) return;
    } catch {
      // retry
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Server did not start");
}

async function shot(page, name) {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return file;
}

async function assertNoOverflow(page) {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
    };
  });
  if (overflow.scrollWidth > overflow.clientWidth + 1) {
    throw new Error(
      `Horizontal overflow: ${overflow.scrollWidth} > ${overflow.clientWidth}`,
    );
  }
}

async function assertApproveVisible(page) {
  const buttons = page.locator('[data-testid="approve-button"]');
  const count = await buttons.count();
  if (count === 0) throw new Error("No Approve buttons found");
  for (let i = 0; i < count; i += 1) {
    await buttons.nth(i).scrollIntoViewIfNeeded();
    const box = await buttons.nth(i).boundingBox();
    if (!box) throw new Error("Approve button has no box");
    const covered = await page.evaluate(({ x, y, w, h }) => {
      const el = document.elementFromPoint(x + w / 2, y + h / 2);
      return !el || !(el.closest('[data-testid="approve-button"]') || el.getAttribute("data-testid") === "approve-button");
    }, { x: box.x, y: box.y, w: box.width, h: box.height });
    if (covered) throw new Error("Approve button is obstructed");
  }
}

async function main() {
  await waitForServer();
  const browser = await chromium.launch();
  const notes = [];

  // Seed a real sample cut once.
  const sample = await fetch(`${BASE}/api/sample`, { method: "POST" }).then((r) => r.json());
  if (!sample.id) throw new Error(`Sample pitch failed: ${JSON.stringify(sample)}`);
  let ready = false;
  for (let i = 0; i < 90; i += 1) {
    const batch = await fetch(`${BASE}/api/batches/${sample.id}`).then((r) => r.json());
    const video = batch.videos?.[0];
    if (video?.versions?.length === 3 && video.activeCutText) {
      ready = true;
      notes.push(`activeCutText=${video.activeCutText}`);
      if (/\bum\b/i.test(video.activeCutText)) {
        throw new Error(`Active cut still contains um: ${video.activeCutText}`);
      }
      const um = (video.tokens || []).find((token) => /\bum\b/i.test(token.text));
      if (!um || !um.cut) throw new Error("um token is not marked cut");
      break;
    }
    if (video?.status === "failed") {
      throw new Error(`Pipeline failed: ${video.error}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  if (!ready) throw new Error("Sample cut did not finish in time");

  // DNA still learning first.
  for (const viewport of VIEWPORTS) {
    const page = await browser.newPage({ viewport });
    await page.goto(`${BASE}/app`, { waitUntil: "networkidle" });
    await assertNoOverflow(page);
    await shot(page, `talk-${viewport.name}`);

    await page.goto(`${BASE}/app/learn`, { waitUntil: "networkidle" });
    await assertNoOverflow(page);
    await shot(page, `learn-${viewport.name}`);

    await page.goto(`${BASE}/app/dna`, { waitUntil: "networkidle" });
    await assertNoOverflow(page);
    await shot(page, `dna-still-learning-${viewport.name}`);

    await page.goto(`${BASE}/app/connections`, { waitUntil: "networkidle" });
    await assertNoOverflow(page);
    await page.getByRole("button", { name: "Extra helpers" }).click();
    const body = await page.locator("body").innerText();
    for (const name of ["Grok Bot", "Kalodata", "BulkPublish", "HeyGen", "OpusClip", "EveryGen"]) {
      if (!body.includes(name)) throw new Error(`Connections missing ${name}`);
    }
    await shot(page, `connections-${viewport.name}`);

    await page.goto(`${BASE}/app/check?batch=${sample.id}`, { waitUntil: "networkidle" });
    await shot(page, `check-simple-${viewport.name}`);
    await page.getByRole("button", { name: "Change something" }).click();
    await page.getByRole("button", { name: "Open the detailed tools" }).click();
    await page.waitForSelector('[data-testid="live-video"]', { timeout: 20000 });
    await page.waitForSelector('[data-testid="cut-handle"]', { timeout: 20000 });
    await page.waitForSelector('[data-testid="mode-after"]', { timeout: 20000 });
    await page.waitForSelector('[data-testid="active-cut-text"]', { timeout: 20000 });
    const videoReady = await page.locator('[data-testid="live-video"]').evaluate((node) => {
      const video = node;
      return Boolean(video.currentSrc) && video.readyState >= 1;
    });
    if (!videoReady) throw new Error("Live video player is not ready");
    await page.waitForFunction(() => {
      const video = document.querySelector('[data-testid="live-video"]');
      return Boolean(video && video.readyState >= 2);
    }, { timeout: 20000 }).catch(() => undefined);
    await assertNoOverflow(page);
    const active = await page.locator('[data-testid="active-cut-text"]').innerText();
    if (/\bum\b/i.test(active)) throw new Error(`UI active cut still has um: ${active}`);
    const umButton = page.locator('[data-testid="cut-transcript"] button.cut', { hasText: /um/i });
    if ((await umButton.count()) === 0) throw new Error("UI did not mark um as cut");
    await shot(page, `check-${viewport.name}`);

    await page.goto(`${BASE}/app/send?batch=${sample.id}`, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-testid="approve-button"]', { timeout: 20000 });
    await assertNoOverflow(page);
    await assertApproveVisible(page);
    await shot(page, `send-${viewport.name}`);
    await page.close();
  }

  // Populate DNA with 3 real logged posts, including a missing metric.
  const posts = [
    { platform: "tiktok", title: "Mug one", hook: "Hey everyone", views: 100, likes: 4 },
    { platform: "tiktok", title: "Mug two", hook: "Look at this", views: 110, likes: 5 },
    { platform: "tiktok", title: "Mug three", hook: "If you spill coffee on the train", views: 260, likes: 20, saves: 9 },
  ];
  for (const post of posts) {
    const response = await fetch(`${BASE}/api/dna`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(post),
    });
    if (!response.ok) throw new Error("DNA log failed");
  }
  const dna = await fetch(`${BASE}/api/dna`).then((r) => r.json());
  if (dna.status !== "ready") throw new Error("DNA did not leave still learning");
  if (dna.posts[0].display.linkClicks !== "n/a") {
    throw new Error(`Expected n/a link clicks, got ${dna.posts[0].display.linkClicks}`);
  }

  for (const viewport of VIEWPORTS) {
    const page = await browser.newPage({ viewport });
    await page.goto(`${BASE}/app/dna`, { waitUntil: "networkidle" });
    await assertNoOverflow(page);
    if ((await page.locator('[data-testid="recap"]').count()) === 0) {
      throw new Error("Results page missing recap");
    }
    await page.getByRole("button", { name: "See all my videos" }).click();
    const text = await page.locator("body").innerText();
    if (!text.includes("Didn’t say")) throw new Error("Results page hides a missing number");
    await shot(page, `dna-ready-${viewport.name}`);

    await page.goto(`${BASE}/app`, { waitUntil: "networkidle" });
    const talk = await page.locator("body").innerText();
    if (!/From your last videos/i.test(talk)) {
      throw new Error("Step 1 did not surface DNA suggestions");
    }
    await shot(page, `talk-dna-suggestions-${viewport.name}`);
    await page.close();
  }

  const connections = await fetch(`${BASE}/api/connections`).then((r) => r.json());
  const json = JSON.stringify(connections);
  if (/api[_-]?key|secret/i.test(json)) {
    throw new Error("Connections payload looks like it leaked a secret field");
  }

  await browser.close();
  fs.writeFileSync(path.join(OUT, "playwright-notes.json"), JSON.stringify({ notes, sample }, null, 2));
  console.log("screenshots ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

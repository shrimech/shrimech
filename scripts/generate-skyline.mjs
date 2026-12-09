import { readFile, rm } from "node:fs/promises";
import { chromium } from "playwright";

function countGifFrames(gif) {
  let offset = 13;
  const screenPacked = gif[10];

  if (screenPacked & 0x80) {
    offset += 3 * (1 << ((screenPacked & 0x07) + 1));
  }

  function skipSubBlocks() {
    while (offset < gif.length) {
      const size = gif[offset++];
      if (size === 0) return;
      if (offset + size > gif.length) {
        throw new Error("The contribution site returned a truncated GIF.");
      }
      offset += size;
    }

    throw new Error("The contribution site returned a truncated GIF.");
  }

  let frames = 0;
  while (offset < gif.length) {
    const marker = gif[offset++];
    if (marker === 0x3b) return frames;

    if (marker === 0x21) {
      offset++;
      skipSubBlocks();
      continue;
    }

    if (marker !== 0x2c || offset + 9 > gif.length) {
      throw new Error("The contribution site returned an invalid GIF.");
    }

    offset += 9;
    const imagePacked = gif[offset - 1];
    if (imagePacked & 0x80) {
      offset += 3 * (1 << ((imagePacked & 0x07) + 1));
    }
    if (offset >= gif.length) {
      throw new Error("The contribution site returned a truncated GIF.");
    }

    offset++;
    skipSubBlocks();
    frames++;
  }

  throw new Error("The contribution site returned a truncated GIF.");
}

const username = "shrimech";
const outputPath = `${username}-contribution-skyline.gif`;
await rm(outputPath, { force: true });

const browser = await chromium.launch({
  args: ["--enable-webgl", "--use-gl=angle", "--use-angle=swiftshader"],
});

try {
  const page = await browser.newPage({ acceptDownloads: true });
  await page.goto("https://contribution-xeeo.vercel.app/", {
    waitUntil: "domcontentloaded",
  });

  await page.getByRole("textbox", { name: "GitHub username" }).fill(username);
  await page.getByRole("button", { name: /Show profile/ }).click();

  const downloadButton = page.getByRole("button", { name: /Download GIF/ });
  await downloadButton.waitFor({ state: "visible" });
  await page.waitForFunction(() => {
    const button = [...document.querySelectorAll("button")].find((item) =>
      item.textContent.includes("Download GIF"),
    );
    return button && !button.disabled;
  }, { timeout: 120_000 });

  const downloadPromise = page.waitForEvent("download", { timeout: 120_000 });
  await downloadButton.click();
  const download = await downloadPromise;
  await download.saveAs(outputPath);

  const gif = await readFile(outputPath);
  if (
    (gif.toString("ascii", 0, 6) !== "GIF87a" &&
      gif.toString("ascii", 0, 6) !== "GIF89a") ||
    gif.at(-1) !== 0x3b ||
    countGifFrames(gif) < 2
  ) {
    throw new Error("The contribution site did not return a valid animated GIF.");
  }
} finally {
  await browser.close();
}

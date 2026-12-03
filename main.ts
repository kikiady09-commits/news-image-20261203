// news-image-20261203 — "THE WORLD TODAY" front page, 3 Dec 2026.
//
// The judged artifact is the PNG sitting next to this script. This program
// checks that file is a well-formed PNG inside the competition limits, then
// places an exact copy of it in the output folder for the judge to see.
// It never edits pixels: the bytes that go out are the bytes that came in.
//
// Local trial run:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 1024 * 1024;
const MAX_SIDE = 1024;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function die(message: string): never {
  console.error(`news-image: ${message}`);
  process.exit(1);
}

function bigEndian32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset]! << 24) |
      (bytes[offset + 1]! << 16) |
      (bytes[offset + 2]! << 8) |
      bytes[offset + 3]!) >>>
    0
  );
}

function readPngSize(data: Uint8Array): { width: number; height: number } {
  if (data.length < 8 || !PNG_SIGNATURE.every((byte, index) => data[index] === byte)) {
    die("entry.png is not a PNG file (its first 8 bytes are not the PNG signature).");
  }
  if (data.length < 24) {
    die("entry.png is too short to hold a PNG header.");
  }
  const chunkTag = String.fromCharCode(
    data[12]!,
    data[13]!,
    data[14]!,
    data[15]!,
  );
  if (chunkTag !== "IHDR") {
    die(`entry.png is not a normal PNG (first chunk is ${chunkTag}, expected IHDR).`);
  }
  return { width: bigEndian32(data, 16), height: bigEndian32(data, 20) };
}

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const sourcePath = join(here, "entry.png");
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  const destPath = join(outDir, "entry.png");

  let data: Buffer;
  try {
    data = readFileSync(sourcePath);
  } catch {
    die(`could not read ${sourcePath} — is entry.png next to main.ts?`);
  }

  if (data.length > MAX_BYTES) {
    die(
      `entry.png is ${data.length.toLocaleString("en-US")} bytes, over the ${MAX_BYTES.toLocaleString("en-US")} byte limit.`,
    );
  }

  const size = readPngSize(data);
  if (size.width < 1 || size.height < 1) {
    die(`entry.png has impossible dimensions ${size.width}x${size.height}.`);
  }
  if (size.width > MAX_SIDE || size.height > MAX_SIDE) {
    die(
      `entry.png is ${size.width}x${size.height} pixels, over the ${MAX_SIDE}x${MAX_SIDE} limit.`,
    );
  }

  try {
    mkdirSync(outDir, { recursive: true });
    writeFileSync(destPath, data);
    // Confirm the copy really landed whole: a truncated write must fail loudly.
    const written = statSync(destPath).size;
    if (written !== data.length) {
      die(
        `wrote only ${written.toLocaleString("en-US")} of ${data.length.toLocaleString("en-US")} bytes to ${destPath} — output is incomplete.`,
      );
    }
  } catch (error) {
    // Note: die() above exits the process, so this only catches write/stat errors.
    die(`could not write ${destPath}: ${error instanceof Error ? error.message : String(error)}`);
  }

  console.error(
    `news-image: wrote ${destPath} — ${data.length.toLocaleString("en-US")} bytes, ${size.width}x${size.height} px, byte-identical copy of entry.png`,
  );
}

main();

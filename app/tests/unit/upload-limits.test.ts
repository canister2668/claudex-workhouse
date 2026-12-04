import { describe, expect, it } from "vitest";
import { addBrowserUploadBytes } from "../../src/server/upload-limits.js";

describe("browser upload budget", () => {
  it("accepts any total size without a cap", () => {
    expect(addBrowserUploadBytes(0, 90 * 1024 * 1024)).toBe(90 * 1024 * 1024);
    expect(addBrowserUploadBytes(4 * 1024 ** 3, 4 * 1024 ** 3)).toBe(8 * 1024 ** 3);
  });

  it("rejects invalid sizes", () => {
    expect(() => addBrowserUploadBytes(-1, 1)).toThrow();
    expect(() => addBrowserUploadBytes(0, Number.NaN)).toThrow();
  });
});

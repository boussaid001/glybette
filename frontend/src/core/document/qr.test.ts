import { describe, expect, it } from "vitest";
import { encodeQr } from "./qr";

describe("encodeQr", () => {
  it("produces a square matrix sized in QR versions", () => {
    const m = encodeQr("https://glybette.com");
    expect(m.length).toBeGreaterThanOrEqual(21);
    expect((m.length - 17) % 4).toBe(0); // version sizes: 21 + 4*(v-1)
    for (const row of m) expect(row.length).toBe(m.length);
  });

  it("has the three finder patterns — the QR invariant", () => {
    const m = encodeQr("hello");
    const size = m.length;
    // top-left finder corner is always dark, its inner separator light
    expect(m[0]![0]).toBe(true);
    expect(m[0]![size - 1]).toBe(true); // top-right finder
    expect(m[size - 1]![0]).toBe(true); // bottom-left finder
    expect(m[0]![size - 8]).toBe(false); // separator beside top-right finder
  });

  it("is deterministic and content-sensitive", () => {
    expect(encodeQr("same")).toEqual(encodeQr("same"));
    expect(encodeQr("a")).not.toEqual(encodeQr("b"));
  });

  it("grows version for longer payloads", () => {
    const short = encodeQr("hi");
    const long = encodeQr("https://glybette.com/some/fairly/long/path?with=query&params=yes");
    expect(long.length).toBeGreaterThanOrEqual(short.length);
  });
});

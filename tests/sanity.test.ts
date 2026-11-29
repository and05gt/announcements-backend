import { describe, it, expect } from "vitest";

describe("Vitest environment", () => {
  it("uses the test DATABASE_URL ", () => {
    expect(process.env.DATABASE_URL).toContain("announcements_test");
  });
});

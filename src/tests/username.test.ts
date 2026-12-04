import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeUsername, usernameFormatProblem } from "../utils/username";

describe("Username rules", () => {
  it("normalizes case, spaces and a leading @", () => {
    assert.equal(normalizeUsername("  @Noyon_Dev "), "noyon_dev");
  });

  it("accepts valid handles", () => {
    for (const u of ["noyon", "abu.bakr", "user_01", "a1b", "x".repeat(30)]) {
      assert.equal(usernameFormatProblem(u), null, u);
    }
  });

  it("rejects bad format", () => {
    for (const u of ["ab", "x".repeat(31), ".noyon", "noyon.", "no..yon", "noyon!", "নয়ন"]) {
      assert.notEqual(usernameFormatProblem(u), null, u);
    }
  });

  it("rejects reserved names", () => {
    assert.equal(usernameFormatProblem("admin"), "This username is reserved");
    assert.equal(usernameFormatProblem("ibadah"), "This username is reserved");
  });
});

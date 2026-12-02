import assert from "node:assert/strict";
import { test } from "node:test";
import { hasSessionCookie } from "./session-cookie.ts";

test("only the session cookie counts, not the sign-up verifier", () => {
  assert.equal(hasSessionCookie(["sb-abc-auth-token"]), true);
  assert.equal(hasSessionCookie(["sb-abc-auth-token.0", "outro"]), true);
  assert.equal(hasSessionCookie(["sb-abc-auth-token-code-verifier"]), false);
  assert.equal(hasSessionCookie([]), false);
});

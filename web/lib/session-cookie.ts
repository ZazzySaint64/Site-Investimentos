// The sign-up verifier cookie ends in "-code-verifier" and does not mean that someone signed in.
const SESSION = /^sb-.+-auth-token(\.\d+)?$/;

export function hasSessionCookie(names: string[]): boolean {
  return names.some((name) => SESSION.test(name));
}

import { createHash, randomBytes } from "node:crypto";
import type { Credentials } from "@up-rent/shared";
import { hashPassword, verifyPassword } from "@up-rent/shared/passwords";
import { ApiError } from "../middleware/errors.js";
import type { AuthRepository } from "../repositories/auth.js";

export const accessLifetime = 15 * 60 * 1000;
export const refreshLifetime = 7 * 24 * 60 * 60 * 1000;

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function createTokens(now: Date) {
  const access = randomBytes(32).toString("base64url");
  const refresh = randomBytes(32).toString("base64url");
  return {
    access,
    refresh,
    hashes: {
      accessTokenHash: tokenHash(access),
      refreshTokenHash: tokenHash(refresh),
      accessExpiresAt: new Date(+now + accessLifetime),
    },
  };
}

export function sessionRequired() {
  return new ApiError(401, "SESSION_REQUIRED", "Prijavite se za nastavak.");
}

export function authService(repository: AuthRepository) {
  return {
    async register({ username, password }: Credentials) {
      const passwordHash = await hashPassword(password);
      const now = new Date();
      const { access, refresh, hashes } = createTokens(now);
      const refreshExpiresAt = new Date(+now + refreshLifetime);
      const user = await repository.register(username, passwordHash, {
        ...hashes,
        refreshExpiresAt,
      });
      if (!user)
        throw new ApiError(409, "USERNAME_TAKEN", "Korisničko ime je zauzeto.");
      return { user, access, refresh, refreshExpiresAt };
    },
    async login({ username, password }: Credentials) {
      const record = await repository.userByUsername(username);
      if (!(await verifyPassword(password, record?.passwordHash)) || !record) {
        throw new ApiError(
          401,
          "INVALID_CREDENTIALS",
          "Korisničko ime ili lozinka nisu ispravni.",
        );
      }
      const now = new Date();
      const { access, refresh, hashes } = createTokens(now);
      const refreshExpiresAt = new Date(+now + refreshLifetime);
      await repository.createSession(
        record.id,
        { ...hashes, refreshExpiresAt },
        now,
      );
      return {
        user: { id: record.id, username: record.username },
        access,
        refresh,
        refreshExpiresAt,
      };
    },
    async requireUser(access: string | undefined) {
      const user = access
        ? await repository.userByAccess(tokenHash(access), new Date())
        : null;
      if (!user) throw sessionRequired();
      return user;
    },
    async refresh(previous: string | undefined) {
      if (!previous) throw sessionRequired();
      const now = new Date();
      const { access, refresh, hashes } = createTokens(now);
      const refreshExpiresAt = await repository.rotateSession(
        tokenHash(previous),
        hashes,
        now,
      );
      if (!refreshExpiresAt) throw sessionRequired();
      return { access, refresh, refreshExpiresAt };
    },
    logout(access?: string, refresh?: string) {
      return repository.revokeSession(
        access && tokenHash(access),
        refresh && tokenHash(refresh),
      );
    },
  };
}

import type { AuthUser } from "@up-rent/shared";

export interface SessionTokens {
  accessTokenHash: string;
  refreshTokenHash: string;
  accessExpiresAt: Date;
  refreshExpiresAt: Date;
}

export interface AuthRepository {
  userByUsername(
    username: string,
  ): Promise<(AuthUser & { passwordHash: string }) | null>;
  register(
    username: string,
    passwordHash: string,
    tokens: SessionTokens,
  ): Promise<AuthUser | null>;
  createSession(
    userId: string,
    tokens: SessionTokens,
    now: Date,
  ): Promise<void>;
  userByAccess(accessTokenHash: string, now: Date): Promise<AuthUser | null>;
  rotateSession(
    refreshTokenHash: string,
    tokens: Omit<SessionTokens, "refreshExpiresAt">,
    now: Date,
  ): Promise<Date | null>;
  revokeSession(
    accessTokenHash?: string,
    refreshTokenHash?: string,
  ): Promise<void>;
}

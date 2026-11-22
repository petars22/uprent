import { Prisma, type PrismaClient } from "@up-rent/database";
import type { AuthRepository } from "./auth.js";

const publicUser = { id: true, username: true } as const;

export function prismaAuthRepository(database: PrismaClient): AuthRepository {
  return {
    userByUsername(username) {
      return database.user.findUnique({
        where: { username },
        select: { ...publicUser, passwordHash: true },
      });
    },
    async register(username, passwordHash, tokens) {
      try {
        return await database.user.create({
          data: { username, passwordHash, sessions: { create: tokens } },
          select: publicUser,
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        )
          return null;
        throw error;
      }
    },
    async createSession(userId, tokens, now) {
      await database.$transaction(async (tx) => {
        await tx.authSession.deleteMany({
          where: { userId, refreshExpiresAt: { lte: now } },
        });
        await tx.authSession.create({ data: { userId, ...tokens } });
      });
    },
    async userByAccess(accessTokenHash, now) {
      const session = await database.authSession.findUnique({
        where: {
          accessTokenHash,
          accessExpiresAt: { gt: now },
          refreshExpiresAt: { gt: now },
        },
        select: { user: { select: publicUser } },
      });
      return session?.user ?? null;
    },
    async rotateSession(refreshTokenHash, tokens, now) {
      // A conditional update gives at most one caller the next pair of tokens.
      const [session] = await database.authSession.updateManyAndReturn({
        where: { refreshTokenHash, refreshExpiresAt: { gt: now } },
        data: { ...tokens, previousRefreshHash: refreshTokenHash },
        select: { refreshExpiresAt: true },
      });
      return session?.refreshExpiresAt ?? null;
    },
    async revokeSession(accessTokenHash, refreshTokenHash) {
      const match: Prisma.AuthSessionWhereInput[] = [];
      if (accessTokenHash) match.push({ accessTokenHash });
      if (refreshTokenHash)
        match.push(
          { refreshTokenHash },
          { previousRefreshHash: refreshTokenHash },
        );
      if (match.length)
        await database.authSession.deleteMany({ where: { OR: match } });
    },
  };
}

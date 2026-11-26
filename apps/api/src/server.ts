import { createDatabase } from "@up-rent/database";
import { isPrivateIPv4 } from "@up-rent/shared/private-ipv4";
import { createApp } from "./app.js";
import { prismaAuthRepository } from "./repositories/prisma-auth.js";
import { prismaPlanningRepository } from "./repositories/prisma-planning.js";

const database = createDatabase();
const port = Number(process.env.PORT || 3001);
const allowedOrigins = process.env.APP_ORIGINS?.split(",").map(
  (origin) => new URL(origin.trim()).origin,
);
if (allowedOrigins?.some((origin) => !origin.startsWith("https://"))) {
  throw new Error("APP_ORIGINS must contain HTTPS origins.");
}
const mobileDevHost =
  process.argv.includes("--mobile-dev") && process.env.NODE_ENV !== "production"
    ? process.env.MOBILE_DEV_HTTP_HOST
    : undefined;
if (mobileDevHost && !isPrivateIPv4(mobileDevHost)) {
  throw new Error("MOBILE_DEV_HTTP_HOST must be a private IPv4 address.");
}
const app = createApp(
  prismaPlanningRepository(database),
  prismaAuthRepository(database),
  allowedOrigins,
  mobileDevHost,
);
const server = app.listen(port, "127.0.0.1", () => {
  console.log(`UP RENT API · http://localhost:${port}/api`);
});
const mobileServer = mobileDevHost
  ? app.listen(port, mobileDevHost, () => {
      console.log(
        `UP RENT mobile dev API · http://${mobileDevHost}:${port}/api/mobile`,
      );
    })
  : undefined;

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    mobileServer?.close();
    server.close(() => {
      void database.$disconnect();
    });
  });
}

import { hashPassword } from "@up-rent/shared/passwords";
import { createDatabase } from "./index.js";

if (process.env.NODE_ENV === "production") {
  throw new Error("The demo admin seed is disabled in production.");
}

const url = new URL(process.env.DATABASE_URL ?? "");
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
  throw new Error(
    "The demo admin seed requires a loopback PostgreSQL connection.",
  );
}

const database = createDatabase();
try {
  const existing = await database.user.findUnique({
    where: { username: "admin" },
    select: { id: true },
  });
  const created = existing
    ? 0
    : (
        await database.user.createMany({
          data: {
            username: "admin",
            passwordHash: await hashPassword("admin"),
          },
          skipDuplicates: true,
        })
      ).count;
  console.log(
    created
      ? "Created the local demo admin account."
      : "The admin account already exists.",
  );
} finally {
  await database.$disconnect();
}

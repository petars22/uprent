import {
  Router,
  type CookieOptions,
  type Request,
  type RequestHandler,
  type Response,
} from "express";
import { rateLimit } from "express-rate-limit";
import { loginSchema, registrationSchema } from "@up-rent/shared";
import { accessLifetime, type authService } from "../services/auth.js";
import { ApiError } from "./errors.js";

type AuthService = ReturnType<typeof authService>;

const ACCESS = "__Secure-uprent_access";
const REFRESH = "__Secure-uprent_refresh";
const accessOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "strict",
  path: "/api",
} satisfies CookieOptions;
const refreshOptions = {
  ...accessOptions,
  path: "/api/auth",
} satisfies CookieOptions;

function readCookie(request: Request, name: string) {
  const prefix = name + "=";
  const matches = request.headers.cookie
    ?.split(";")
    .map((cookie) => cookie.trim())
    .filter((cookie) => cookie.startsWith(prefix));
  const value = matches?.length === 1 ? matches[0].slice(prefix.length) : "";
  return /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
}

function setSession(
  response: Response,
  tokens: { access: string; refresh: string; refreshExpiresAt: Date },
) {
  const remaining = Math.max(0, +tokens.refreshExpiresAt - Date.now());
  response.cookie(ACCESS, tokens.access, {
    ...accessOptions,
    maxAge: Math.min(accessLifetime, remaining),
  });
  response.cookie(REFRESH, tokens.refresh, {
    ...refreshOptions,
    maxAge: remaining,
  });
}

export function secureRequests(
  allowedOrigins: readonly string[],
): RequestHandler {
  const origins = new Set(allowedOrigins);
  return (request, response, next) => {
    response.set("Cache-Control", "no-store");
    if (!request.secure) {
      return next(
        new ApiError(403, "HTTPS_REQUIRED", "Za pristup koristite HTTPS."),
      );
    }
    if (
      !["GET", "HEAD", "OPTIONS"].includes(request.method) &&
      !origins.has(request.get("Origin") ?? "")
    ) {
      return next(
        new ApiError(
          403,
          "ORIGIN_NOT_ALLOWED",
          "Zahtjev nije pokrenut iz ove aplikacije.",
        ),
      );
    }
    next();
  };
}

export function requireAuth(service: AuthService): RequestHandler {
  return async (request, response, next) => {
    const user = await service.requireUser(readCookie(request, ACCESS));
    response.locals.userId = user.id;
    next();
  };
}

export function authRouter(service: AuthService) {
  const router = Router();
  const credentialLimit = rateLimit({
    windowMs: 60_000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_request, _response, next) =>
      next(
        new ApiError(
          429,
          "AUTH_RATE_LIMIT",
          "Previše pokušaja. Pokušajte ponovno za jednu minutu.",
        ),
      ),
  });
  router.post("/register", credentialLimit, async (request, response) => {
    const session = await service.register(
      registrationSchema.parse(request.body),
    );
    setSession(response, session);
    response.status(201).json({ data: session.user });
  });
  router.post("/login", credentialLimit, async (request, response) => {
    const session = await service.login(loginSchema.parse(request.body));
    setSession(response, session);
    response.json({ data: session.user });
  });
  router.get("/me", async (request, response) => {
    const user = await service.requireUser(readCookie(request, ACCESS));
    response.json({ data: user });
  });
  router.post("/refresh", async (request, response) => {
    const session = await service.refresh(readCookie(request, REFRESH));
    setSession(response, session);
    response.json({ data: { authenticated: true } });
  });
  router.post("/logout", async (request, response) => {
    await service.logout(
      readCookie(request, ACCESS),
      readCookie(request, REFRESH),
    );
    response.clearCookie(ACCESS, accessOptions);
    response.clearCookie(REFRESH, refreshOptions);
    response.json({ data: { authenticated: false } });
  });
  return router;
}

import {
  Router,
  type CookieOptions,
  type Request,
  type RequestHandler,
  type Response,
} from "express";
import { rateLimit } from "express-rate-limit";
import { isPrivateIPv4 } from "@up-rent/shared/private-ipv4";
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
  allowedOrigins?: readonly string[],
  mobileDevHost?: string,
): RequestHandler {
  const origins = allowedOrigins && new Set(allowedOrigins);
  return (request, response, next) => {
    response.set("Cache-Control", "no-store");
    const localMobileRequest =
      mobileDevHost &&
      request.socket.localAddress === mobileDevHost &&
      isPrivateIPv4(request.socket.remoteAddress);
    if (!request.secure && !localMobileRequest) {
      return next(
        new ApiError(403, "HTTPS_REQUIRED", "Za pristup koristite HTTPS."),
      );
    }
    if (
      origins &&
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

export function credentialRateLimit() {
  return rateLimit({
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
}

export function authRouter(
  service: AuthService,
  credentialLimit: RequestHandler,
) {
  const router = Router();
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

function bearerToken(request: Request) {
  return /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(
    request.get("Authorization") ?? "",
  )?.[1];
}

export function requireNativeAuth(service: AuthService): RequestHandler {
  return async (request, response, next) => {
    const user = await service.requireUser(bearerToken(request));
    response.locals.userId = user.id;
    next();
  };
}

function refreshToken(body: unknown) {
  if (!body || typeof body !== "object" || !("refresh" in body))
    return undefined;
  return typeof body.refresh === "string" &&
    /^[A-Za-z0-9_-]{43}$/.test(body.refresh)
    ? body.refresh
    : undefined;
}

export function nativeAuthRouter(
  service: AuthService,
  rateLimitCredentials: RequestHandler,
) {
  const router = Router();
  router.post("/register", rateLimitCredentials, async (request, response) => {
    const { user, access, refresh } = await service.register(
      registrationSchema.parse(request.body),
    );
    response.status(201).json({ data: { user, access, refresh } });
  });
  router.post("/login", rateLimitCredentials, async (request, response) => {
    const { user, access, refresh } = await service.login(
      loginSchema.parse(request.body),
    );
    response.json({ data: { user, access, refresh } });
  });
  router.get("/me", async (request, response) => {
    response.json({ data: await service.requireUser(bearerToken(request)) });
  });
  router.post("/refresh", async (request, response) => {
    const { access, refresh } = await service.refresh(
      refreshToken(request.body),
    );
    response.json({ data: { access, refresh } });
  });
  router.post("/logout", async (request, response) => {
    await service.logout(bearerToken(request), refreshToken(request.body));
    response.json({ data: { authenticated: false } });
  });
  return router;
}

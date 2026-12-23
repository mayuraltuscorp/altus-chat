import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { createRemoteJWKSet, jwtVerify, errors as joseErrors } from "jose";
import type { Request } from "express";

export interface AuthenticatedUser {
  id: string;
  email?: string;
  role?: string;
}

/**
 * Verifies the Supabase-issued JWT on every request. Supabase Auth issues
 * this token to the web and mobile clients directly — the API server never
 * generates its own session tokens, it only validates Supabase's.
 *
 * Projects created after Supabase's JWT Signing Keys migration sign tokens
 * asymmetrically (ES256 by default) rather than with a shared HS256 secret,
 * so verification uses the project's public JWKS endpoint instead of
 * SUPABASE_JWT_SECRET. The JWKS set is fetched once and cached/auto-refreshed
 * by `jose`, so key rotation (standby keys) is handled transparently.
 */
@Injectable()
export class SupabaseJwtGuard implements CanActivate {
  private readonly jwks = createRemoteJWKSet(
    new URL(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/.well-known/jwks.json`)
  );

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const authHeader = request.headers.authorization;
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : extractFromCookie(request);

    if (!token) throw new UnauthorizedException("Missing access token");
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) throw new UnauthorizedException("Auth is not configured");

    try {
      const { payload } = await jwtVerify(token, this.jwks, {
        issuer: `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1`,
      });
      request.user = {
        id: payload.sub as string,
        email: payload.email as string | undefined,
        role: payload.role as string | undefined,
      };
      return true;
    } catch (err) {
      // Older sessions may still carry a token signed by the legacy HS256
      // shared secret during the migration window ("Previously used keys").
      // Fall back to it only if explicitly configured.
      if (err instanceof joseErrors.JWSSignatureVerificationFailed && process.env.SUPABASE_JWT_SECRET) {
        try {
          const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.SUPABASE_JWT_SECRET));
          request.user = {
            id: payload.sub as string,
            email: payload.email as string | undefined,
            role: payload.role as string | undefined,
          };
          return true;
        } catch {
          // fall through to the generic rejection below
        }
      }
      throw new UnauthorizedException("Invalid or expired token");
    }
  }
}

function extractFromCookie(request: Request): string | undefined {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return undefined;
  const match = cookieHeader.match(/sb-access-token=([^;]+)/);
  return match?.[1];
}

import { Injectable, InternalServerErrorException } from "@nestjs/common";
import { USER_ROLES, type AuthenticatedUser, type LoginCredentials, type UserRole } from "@schedulo/shared";
import { scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

interface AllowedUser extends AuthenticatedUser {
  passwordHash: string;
}

@Injectable()
export class UserAllowlistService {
  private readonly users: AllowedUser[];

  constructor() {
    this.users = this.loadUsers(process.env.AUTH_USERS_JSON ?? "[]");
  }

  async authenticate(credentials: LoginCredentials): Promise<AuthenticatedUser | null> {
    const email = credentials.email.trim().toLowerCase();
    const user = this.users.find((candidate) => candidate.email === email);
    if (!user) {
      await scryptAsync(credentials.password, "schedulo-unknown-account-salt", 64);
      return null;
    }
    if (!(await verifyPassword(credentials.password, user.passwordHash))) return null;
    return {
      email: user.email,
      role: user.role,
      ...(user.peluqueroId ? { peluqueroId: user.peluqueroId } : {}),
    };
  }

  isAllowed(user: AuthenticatedUser): boolean {
    return this.users.some(
      (candidate) =>
        candidate.email === user.email &&
        candidate.role === user.role &&
        candidate.peluqueroId === user.peluqueroId,
    );
  }

  private loadUsers(value: string): AllowedUser[] {
    let parsed: unknown;
    try {
      parsed = JSON.parse(value);
    } catch {
      throw new InternalServerErrorException("AUTH_USERS_JSON must contain valid JSON.");
    }
    if (!Array.isArray(parsed)) {
      throw new InternalServerErrorException("AUTH_USERS_JSON must be a list of users.");
    }

    const emails = new Set<string>();
    const barberProfiles = new Set<string>();
    return parsed.map((entry: unknown) => {
      if (!entry || typeof entry !== "object") {
        throw new InternalServerErrorException("Each allowed account must be a valid object.");
      }
      const candidate = entry as Record<string, unknown>;
      const email = typeof candidate.email === "string" ? candidate.email.trim().toLowerCase() : "";
      const role = candidate.role;
      const passwordHash = candidate.passwordHash;
      const peluqueroId = candidate.peluqueroId;
      if (!email.includes("@") || typeof passwordHash !== "string" || parsePasswordHash(passwordHash) === null) {
        throw new InternalServerErrorException("Each allowed account requires a valid email and scrypt passwordHash.");
      }
      if (typeof role !== "string" || !USER_ROLES.includes(role as UserRole)) {
        throw new InternalServerErrorException("The account role must be ADMIN, CLIENT or BARBER.");
      }
      if (role === "BARBER" && (typeof peluqueroId !== "string" || !peluqueroId.trim())) {
        throw new InternalServerErrorException("Each BARBER account must include its professional profile peluqueroId.");
      }
      if (role === "BARBER" && barberProfiles.has((peluqueroId as string).trim())) {
        throw new InternalServerErrorException("A professional profile cannot be linked to more than one BARBER account.");
      }
      if (role !== "BARBER" && peluqueroId !== undefined) {
        throw new InternalServerErrorException("Only BARBER accounts can include peluqueroId.");
      }
      if (emails.has(email)) {
        throw new InternalServerErrorException("AUTH_USERS_JSON cannot contain duplicate email addresses.");
      }
      emails.add(email);
      if (role === "BARBER") barberProfiles.add((peluqueroId as string).trim());
      return {
        email,
        role: role as UserRole,
        ...(role === "BARBER" ? { peluqueroId: (peluqueroId as string).trim() } : {}),
        passwordHash,
      };
    });
  }
}

function parsePasswordHash(value: string): { salt: Buffer; hash: Buffer } | null {
  const parts = value.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return null;

  const encodedSalt = parts[1];
  const encodedHash = parts[2];
  if (!encodedSalt || !encodedHash) return null;

  const salt = decodeBase64Url(encodedSalt, 16);
  const hash = decodeBase64Url(encodedHash, 64);
  return salt && hash ? { salt, hash } : null;
}

function decodeBase64Url(value: string, expectedLength: number): Buffer | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const decoded = Buffer.from(value, "base64url");
  return decoded.length === expectedLength && decoded.toString("base64url") === value ? decoded : null;
}

async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
  const parsed = parsePasswordHash(encodedHash);
  if (!parsed) return false;
  const actual = (await scryptAsync(password, parsed.salt, 64)) as Buffer;
  return timingSafeEqual(parsed.hash, actual);
}

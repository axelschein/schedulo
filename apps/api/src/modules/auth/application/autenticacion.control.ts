import { Injectable, UnauthorizedException } from "@nestjs/common";
import type { AuthenticatedUser, LoginCredentials } from "@schedulo/shared";
import { UserAllowlistService } from "../infrastructure/user-allowlist.service.js";
import { PersonalControl } from "../../users/index.js";

/** Control de aplicación que autentica y valida la identidad autorizada. */
@Injectable()
export class AutenticacionControl {
  constructor(
    private readonly allowlist: UserAllowlistService,
    private readonly personal: PersonalControl,
  ) {}

  async autenticar(credenciales: LoginCredentials): Promise<AuthenticatedUser> {
    const usuario = await this.allowlist.authenticate(credenciales);
    if (!usuario) {
      throw new UnauthorizedException("The email or password is incorrect, or the account is not enabled.");
    }
    if (usuario.role === "BARBER" && !this.personal.existe(usuario.peluqueroId!)) {
      throw new UnauthorizedException("The email or password is incorrect, or the account is not enabled.");
    }
    return usuario;
  }

  autorizar(usuario: AuthenticatedUser): boolean {
    return this.allowlist.isAllowed(usuario);
  }
}

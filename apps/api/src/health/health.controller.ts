import { Controller, Get } from "@nestjs/common";
import type { ApiHealthResponse } from "@schedulo/shared";

@Controller("health")
export class HealthController {
  @Get()
  getHealth(): ApiHealthResponse {
    return {
      status: "ok",
      service: "schedulo-api",
    };
  }
}

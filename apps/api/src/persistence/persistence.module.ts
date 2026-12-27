import { Module } from "@nestjs/common";
import { ScheduloDatabase } from "./schedulo-database.js";
@Module({ providers: [ScheduloDatabase], exports: [ScheduloDatabase] })
export class PersistenceModule {}

import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Customer } from "../customers/customer.entity";
import { SeederService } from "./seeder.service";

@Module({
  imports: [TypeOrmModule.forFeature([Customer])],
  providers: [SeederService],
})
export class DatabaseModule {}

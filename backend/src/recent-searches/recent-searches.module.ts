import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RecentSearch } from "./recent-search.entity";
import { RecentSearchesController } from "./recent-searches.controller";
import { RecentSearchesService } from "./recent-searches.service";

@Module({
  imports: [TypeOrmModule.forFeature([RecentSearch])],
  controllers: [RecentSearchesController],
  providers: [RecentSearchesService],
})
export class RecentSearchesModule {}

import { Body, Controller, Delete, Get, Param, Post } from "@nestjs/common";
import { RecentSearchesService } from "./recent-searches.service";

@Controller("recent-searches")
export class RecentSearchesController {
  constructor(private readonly service: RecentSearchesService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Post()
  save(@Body() body: { query: string; searchArea?: string }) {
    return this.service.save(body.query, body.searchArea);
  }

  @Delete()
  clearAll() {
    return this.service.clearAll();
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.service.remove(id);
  }
}

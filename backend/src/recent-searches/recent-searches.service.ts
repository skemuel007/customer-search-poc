import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { RecentSearch } from "./recent-search.entity";

@Injectable()
export class RecentSearchesService {
  constructor(
    @InjectRepository(RecentSearch)
    private readonly repo: Repository<RecentSearch>,
  ) {}

  private static readonly CAP = 5;

  findAll(): Promise<RecentSearch[]> {
    return this.repo.find({ order: { lastSearchedAt: "DESC" }, take: RecentSearchesService.CAP });
  }

  async save(query: string, searchArea = "customers"): Promise<RecentSearch[]> {
    const trimmed = query.trim();
    if (!trimmed) return this.findAll();

    // Remove existing entry for the same query (case-insensitive dedup)
    await this.repo
      .createQueryBuilder()
      .delete()
      .where("LOWER(query) = LOWER(:q) AND search_area = :area", { q: trimmed, area: searchArea })
      .execute();

    const entry = this.repo.create({ query: trimmed, searchArea });
    await this.repo.save(entry);

    // Enforce cap — delete oldest entries beyond the limit immediately
    const all = await this.repo.find({ order: { lastSearchedAt: "DESC" } });
    if (all.length > RecentSearchesService.CAP) {
      const toDelete = all.slice(RecentSearchesService.CAP).map((r) => r.id);
      await this.repo.delete(toDelete);
    }

    return this.findAll();
  }

  async remove(id: string): Promise<RecentSearch[]> {
    await this.repo.delete(id);
    return this.findAll();
  }

  async clearAll(): Promise<RecentSearch[]> {
    await this.repo.clear();
    return [];
  }
}

import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("recent_searches")
export class RecentSearch {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column()
  query: string;

  @Column({ name: "search_area", default: "customers" })
  searchArea: string;

  @CreateDateColumn({ name: "last_searched_at" })
  lastSearchedAt: Date;
}

import "reflect-metadata";
import { config } from "dotenv";
import { DataSource } from "typeorm";
import { Customer } from "../customers/customer.entity";
import { RecentSearch } from "../recent-searches/recent-search.entity";

config();

export default new DataSource({
  type: "postgres",
  host: process.env.DB_HOST ?? "localhost",
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER ?? "search",
  password: process.env.DB_PASSWORD ?? "search",
  database: process.env.DB_NAME ?? "search",
  entities: [Customer, RecentSearch],
  migrations: ["src/database/migrations/*.ts"],
});

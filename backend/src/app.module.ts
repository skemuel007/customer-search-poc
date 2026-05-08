import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { LoggingMiddleware } from "./common/logging.middleware";
import { Customer } from "./customers/customer.entity";
import { CustomersModule } from "./customers/customers.module";
import { DatabaseModule } from "./database/database.module";
import { RecentSearch } from "./recent-searches/recent-search.entity";
import { RecentSearchesModule } from "./recent-searches/recent-searches.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: "postgres",
        host: config.get("DB_HOST", "localhost"),
        port: config.get<number>("DB_PORT", 5432),
        username: config.get("DB_USER", "search"),
        password: config.get("DB_PASSWORD", "search"),
        database: config.get("DB_NAME", "search"),
        entities: [Customer, RecentSearch],
        synchronize: false,
        migrations: ["dist/database/migrations/*.js"],
        migrationsRun: true,
      }),
    }),
    DatabaseModule,
    CustomersModule,
    RecentSearchesModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(LoggingMiddleware).forRoutes("*");
  }
}

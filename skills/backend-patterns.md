# Backend Patterns

How the NestJS backend is structured, and the rules for extending it.

---

## Module Structure

Each domain concept lives in its own folder with exactly four files plus an optional `dto/` subfolder:

```
backend/src/<domain>/
├── <entity>.entity.ts       # TypeORM entity
├── <domain>.service.ts      # Business logic
├── <domain>.controller.ts   # HTTP routes
├── <domain>.module.ts       # NestJS module wiring
└── dto/                     # (optional) Validated request bodies
    ├── create-<domain>.dto.ts
    └── update-<domain>.dto.ts
```

No logic in controllers — they delegate immediately to the service. No database access in controllers — all queries go through the service.

---

## DTOs and Validation

Use `class-validator` decorators on DTO classes. The global `ValidationPipe({ whitelist: true })` in `main.ts` strips unknown fields and validates automatically.

```ts
// dto/create-customer.dto.ts
import { IsEmail, IsNotEmpty, IsString, Matches } from "class-validator";

export class CreateCustomerDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  @Matches(/^[A-Z0-9-]+$/, { message: "accountNumber must be uppercase alphanumeric with dashes" })
  accountNumber: string;
}
```

For partial updates, all fields are `@IsOptional()`:

```ts
// dto/update-customer.dto.ts
export class UpdateCustomerDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() @Matches(...)  accountNumber?: string;
}
```

---

## Entities

### Naming

- Class name: PascalCase matching the domain concept (`Customer`, `RecentSearch`)
- Table name: snake_case plural in `@Entity("table_name")` decorator
- Column names: snake_case in `@Column({ name: "column_name" })` — TypeORM maps these to camelCase properties automatically

```ts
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
```

### Primary keys

Always use `@PrimaryGeneratedColumn("uuid")`. UUIDs are safe to expose in URLs and avoid sequential ID enumeration.

### Timestamps

Use `@CreateDateColumn` for `lastSearchedAt`. TypeORM sets it automatically on insert — never set it manually in service code.

### Unique constraints

Declare unique columns with `{ unique: true }` on `@Column`. The service checks for conflicts manually and throws `ConflictException` (409) with a user-readable message before hitting the DB constraint.

---

## Services

### Dependency injection

Inject the TypeORM repository via the constructor:

```ts
@Injectable()
export class CustomersService {
  constructor(
    @InjectRepository(Customer)
    private readonly repo: Repository<Customer>,
  ) {}
}
```

### Return types

Every public service method that mutates state returns the **full updated list**. This contract exists so the frontend can call `setQueryData` instead of triggering a re-fetch.

```ts
// Good — full list returned
async remove(id: string): Promise<RecentSearch[]> {
  await this.repo.delete(id);
  return this.findAll();
}

// Good — full customer list returned after create
async create(dto: CreateCustomerDto): Promise<Customer[]> {
  // ... conflict check ...
  await this.repo.save(this.repo.create(dto));
  return this.findAll();
}
```

### Conflict checking

Check for duplicates before writing. Use `createQueryBuilder` for case-insensitive or multi-column checks:

```ts
const conflict = await this.repo
  .createQueryBuilder("c")
  .where("LOWER(c.email) = LOWER(:email) OR c.account_number = :acct", {
    email: dto.email,
    acct: dto.accountNumber,
  })
  .getOne();
if (conflict) throw new ConflictException("A customer with that email or account number already exists");
```

For updates, exclude the current record from the conflict check:

```ts
.where("c.id != :id AND (LOWER(c.email) = LOWER(:email) OR c.account_number = :acct)", { id, ... })
```

### Query builder vs find options

Use `find` options for simple queries. Use `createQueryBuilder` when you need `ILIKE`, `OR` conditions, or SQL functions.

```ts
// Simple — find options
findAll(): Promise<RecentSearch[]> {
  return this.repo.find({ order: { lastSearchedAt: "DESC" }, take: RecentSearchesService.CAP });
}

// Complex — query builder
search(query: string): Promise<Customer[]> {
  const q = `%${query.trim()}%`;
  return this.repo
    .createQueryBuilder("c")
    .where("c.name ILIKE :q OR c.email ILIKE :q OR c.account_number ILIKE :q", { q })
    .orderBy("c.name", "ASC")
    .getMany();
}
```

### Deduplication + cap pattern (recent searches)

```ts
private static readonly CAP = 5;

async save(query: string, searchArea = "customers"): Promise<RecentSearch[]> {
  const trimmed = query.trim();
  if (!trimmed) return this.findAll();

  // Case-insensitive dedup — delete existing before inserting
  await this.repo.createQueryBuilder().delete()
    .where("LOWER(query) = LOWER(:q) AND search_area = :area", { q: trimmed, area: searchArea })
    .execute();

  await this.repo.save(this.repo.create({ query: trimmed, searchArea }));

  // Enforce cap immediately in the same request
  const all = await this.repo.find({ order: { lastSearchedAt: "DESC" } });
  if (all.length > RecentSearchesService.CAP) {
    await this.repo.delete(all.slice(RecentSearchesService.CAP).map((r) => r.id));
  }

  return this.findAll();
}
```

The cap is enforced **synchronously in the same request**, not via a background job. This keeps the response consistent and avoids the user briefly seeing more items than the cap allows.

---

## Controllers

Controllers are thin — they extract query params / body and delegate:

```ts
@Controller("customers")
export class CustomersController {
  constructor(private readonly service: CustomersService) {}

  @Get()
  findAll() { return this.service.findAll(); }

  @Get("search")
  search(@Query("q") q: string) { return this.service.search(q ?? ""); }

  @Post()
  create(@Body() dto: CreateCustomerDto) { return this.service.create(dto); }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateCustomerDto) {
    return this.service.update(id, dto);
  }
}
```

**Route ordering matters.** NestJS matches routes top-to-bottom. Place static routes (`/search`, `/suggestions`) before dynamic routes (`/:id`), or the dynamic segment will swallow them.

```ts
// Good — static routes declared first
@Get("search")     // matches /customers/search
@Get(":id")        // matches /customers/abc123
```

---

## Module Wiring

Every module imports `TypeOrmModule.forFeature([Entity])` so the repository is injectable:

```ts
@Module({
  imports: [TypeOrmModule.forFeature([Customer])],
  controllers: [CustomersController],
  providers: [CustomersService],
})
export class CustomersModule {}
```

Register all domain modules in `AppModule.imports`. Do not register entities or controllers directly in `AppModule`.

---

## TypeORM Configuration (`AppModule`)

```ts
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
    synchronize: false,                              // never true in any environment
    migrations: ["dist/database/migrations/*.js"],   // compiled migration files
    migrationsRun: true,                             // auto-run on startup
  }),
}),
```

**`synchronize: false`** — schema is managed exclusively through migration files. Never enable `synchronize: true` — it can silently drop columns or data.

---

## Migrations

Migrations live in `backend/src/database/migrations/`. The TypeORM CLI uses `backend/tsconfig.cli.json` (which overrides `module: commonjs`) to avoid ESM import resolution issues.

```bash
npm run migration:create   # Empty migration file
npm run migration:generate # Diff against live DB (requires running Postgres)
npm run migration:run      # Run all pending migrations
npm run migration:revert   # Revert last migration
```

---

## Seeding

`SeederService` implements `OnApplicationBootstrap` (fires after migrations complete):

```ts
@Injectable()
export class SeederService implements OnApplicationBootstrap {
  async onApplicationBootstrap(): Promise<void> {
    const count = await this.customerRepo.count();
    if (count > 0) return; // idempotent
    await this.customerRepo.save(SEED_CUSTOMERS.map((c) => this.customerRepo.create(c)));
  }
}
```

Use `OnApplicationBootstrap`, not `OnModuleInit`, so seeding runs after migrations.

---

## Logging Middleware

`LoggingMiddleware` in `backend/src/common/logging.middleware.ts` logs every HTTP request on the `finish` event:

```
GET /api/customers 200 +12ms
POST /api/customers 409 +8ms
```

Applied globally in `AppModule.configure()`.

---

## Bootstrap (`main.ts`)

```ts
const allowedOrigin = process.env.CORS_ORIGIN ?? /^http:\/\/localhost(:\d+)?$/;
app.enableCors({
  origin: allowedOrigin,
  methods: ["GET", "POST", "PATCH", "DELETE"],
  allowedHeaders: ["Content-Type"],
});
app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
app.setGlobalPrefix("api");
await app.listen(3000);
```

- **CORS**: regex accepts any localhost port in development. Set `CORS_ORIGIN` env var to lock down in production.
- **`ValidationPipe({ whitelist: true })`**: strips unknown body properties, validates DTOs automatically.
- **`setGlobalPrefix("api")`**: all routes reachable at `/api/...`. The frontend `BASE` constant must include `/api`.

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_USER` | `search` | Database user |
| `DB_PASSWORD` | `search` | Database password |
| `DB_NAME` | `search` | Database name |
| `CORS_ORIGIN` | (unset) | Production origin; unset = allow any localhost |

---

## Adding a New Backend Feature

Checklist:
- [ ] Create `<entity>.entity.ts` with `@Entity`, `@Column`, and `@PrimaryGeneratedColumn`
- [ ] Create `dto/create-<domain>.dto.ts` and `dto/update-<domain>.dto.ts` with `class-validator`
- [ ] Create `<domain>.service.ts` — inject repository, implement methods, return full list from mutations
- [ ] Create `<domain>.controller.ts` — delegate to service, no logic, static routes before dynamic
- [ ] Create `<domain>.module.ts` — import `TypeOrmModule.forFeature([Entity])`
- [ ] Register the module in `AppModule.imports`
- [ ] Register the entity in `AppModule` TypeORM `entities` array
- [ ] Create a migration file for the new table
- [ ] Add the corresponding functions to `src/api/searchApi.ts`
- [ ] Update `ARCHITECTURE.md` with the new routes

import { MigrationInterface, QueryRunner, Table } from "typeorm";

export class InitialSchema1778252172267 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: "customers",
        columns: [
          { name: "id", type: "uuid", isPrimary: true, generationStrategy: "uuid", default: "uuid_generate_v4()" },
          { name: "name", type: "varchar", isNullable: false },
          { name: "email", type: "varchar", isNullable: false, isUnique: true },
          { name: "account_number", type: "varchar", isNullable: false, isUnique: true },
        ],
      }),
      true,
    );

    await queryRunner.createTable(
      new Table({
        name: "recent_searches",
        columns: [
          { name: "id", type: "uuid", isPrimary: true, generationStrategy: "uuid", default: "uuid_generate_v4()" },
          { name: "query", type: "varchar", isNullable: false },
          { name: "search_area", type: "varchar", isNullable: false, default: "'customers'" },
          { name: "last_searched_at", type: "timestamp with time zone", isNullable: false, default: "now()" },
        ],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable("recent_searches", true);
    await queryRunner.dropTable("customers", true);
  }
}

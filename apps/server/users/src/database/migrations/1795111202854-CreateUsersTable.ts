import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUsersTable1795111202854 implements MigrationInterface {
  name = 'CreateUsersTable1795111202854';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "identity_id" character varying(255) NOT NULL, "first_name" character varying(100), "last_name" character varying(100), "phone" character varying(32), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_e134fffcefe19f60750bfc3ab87" UNIQUE ("identity_id"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "users"`);
  }
}

import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserAuditFields1795112634542 implements MigrationInterface {
  name = 'AddUserAuditFields1795112634542';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD "updated_by" uuid, ADD "deleted_at" TIMESTAMP WITH TIME ZONE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN "deleted_at", DROP COLUMN "updated_by"`,
    );
  }
}

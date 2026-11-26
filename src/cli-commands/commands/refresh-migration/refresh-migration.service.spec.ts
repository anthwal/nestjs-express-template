// @nest12-rollback: nestjs-command services replaced by the nest-commander *.command.ts next to this file. Uncomment this file to roll back.
test.todo(
  '@nest12-rollback: suite commented out, see header (delete this line when uncommenting)',
);
// import { Test, TestingModule } from '@nestjs/testing';
// import { RefreshMigrationService } from './refresh-migration.service';
// import { RunMigrationService } from '../run-migration/run-migration.service';
// import { getConnectionToken } from '@nestjs/sequelize';
//
// describe('RefreshMigrationService', () => {
//   let service: RefreshMigrationService;
//
//   beforeEach(async () => {
//     const module: TestingModule = await Test.createTestingModule({
//       providers: [
//         RefreshMigrationService,
//         {
//           provide: getConnectionToken(),
//           useValue: {},
//         },
//         {
//           provide: RunMigrationService,
//           useValue: {},
//         },
//       ],
//     }).compile();
//
//     service = module.get<RefreshMigrationService>(RefreshMigrationService);
//   });
//
//   it('should be defined', () => {
//     expect(service).toBeDefined();
//   });
// });

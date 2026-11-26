// @nest12-rollback: database:create / database:drop retired, database provisioning is an infrastructure concern (and both failed on Postgres). Uncomment this file to roll back.
test.todo(
  '@nest12-rollback: suite commented out, see header (delete this line when uncommenting)',
);
// import { Test, TestingModule } from '@nestjs/testing';
// import { DropDatabaseService } from './drop-database.service';
// import { getConnectionToken } from '@nestjs/sequelize';
//
// describe('DropDatabaseService', () => {
//   let service: DropDatabaseService;
//
//   beforeEach(async () => {
//     const module: TestingModule = await Test.createTestingModule({
//       providers: [
//         DropDatabaseService,
//         {
//           provide: getConnectionToken(),
//           useValue: {},
//         },
//       ],
//     }).compile();
//
//     service = module.get<DropDatabaseService>(DropDatabaseService);
//   });
//
//   it('should be defined', () => {
//     expect(service).toBeDefined();
//   });
// });

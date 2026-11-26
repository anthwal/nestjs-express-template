// @nest12-rollback: database:create / database:drop retired, database provisioning is an infrastructure concern (and both failed on Postgres). Uncomment this file to roll back.
test.todo(
  '@nest12-rollback: suite commented out, see header (delete this line when uncommenting)',
);
// import { Test, TestingModule } from '@nestjs/testing';
// import { CreateDatabaseService } from './create-database.service';
// import { ConfigService } from '@nestjs/config';
// import { getConnectionToken } from '@nestjs/sequelize';
// import { Logger } from '@nestjs/common';
//
// describe('CreateDatabaseService', () => {
//   let service: CreateDatabaseService;
//
//   beforeEach(async () => {
//     const module: TestingModule = await Test.createTestingModule({
//       providers: [
//         CreateDatabaseService,
//         Logger,
//         {
//           provide: ConfigService,
//           useValue: {},
//         },
//         {
//           provide: getConnectionToken(),
//           useValue: {},
//         },
//       ],
//     }).compile();
//
//     service = module.get<CreateDatabaseService>(CreateDatabaseService);
//   });
//
//   it('should be defined', () => {
//     expect(service).toBeDefined();
//   });
// });

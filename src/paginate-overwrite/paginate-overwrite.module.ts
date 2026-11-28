/* oxlint-disable unicorn/no-empty-file -- commented out for rollback (NestJS 12 migration) */
// @nest12-rollback: replaced by src/pagination (PaginationModule / PaginationService, alias PaginateService); also needs nestjs-sequelize-paginate reinstalled. Uncomment this file to roll back.
// import { Global, Module } from '@nestjs/common';
// import { OverwritePaginateService } from './services/overwrite-paginate.service';
// import { PAGINATE_OPTIONS } from 'nestjs-sequelize-paginate/dist/lib/paginate.constans';
// import { PaginateService } from 'nestjs-sequelize-paginate';
//
// @Global()
// @Module({
//   imports: [],
//   providers: [
//     OverwritePaginateService,
//     {
//       provide: PAGINATE_OPTIONS,
//       useValue: {},
//     },
//     {
//       provide: PaginateService,
//       useClass: OverwritePaginateService,
//     },
//   ],
//   exports: [
//     OverwritePaginateService,
//     {
//       provide: PAGINATE_OPTIONS,
//       useValue: {},
//     },
//     {
//       provide: PaginateService,
//       useClass: OverwritePaginateService,
//     },
//   ],
// })
// export class PaginateOverwriteModule {}

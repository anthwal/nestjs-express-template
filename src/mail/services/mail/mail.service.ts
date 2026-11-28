/* oxlint-disable unicorn/no-empty-file -- commented out for rollback (NestJS 12 migration) */
// @nest12-rollback: MailService (nodemailer/@nestjs-modules/mailer) replaced by the injectable Mailer from @nestjs/mail, see mail.module.ts. Uncomment this file to roll back.
// import { Inject, Injectable } from '@nestjs/common';
// import { ISendMailOptions } from '@nestjs-modules/mailer/dist/interfaces/send-mail-options.interface';
// import { VIEW_RENDER_ENGINE } from '../../../view-engine/constants';
// import { MailerService } from '@nestjs-modules/mailer';
// import { ConfigService } from '@nestjs/config';
// import { join } from 'path';
// import { ViewConfig } from '../../../environment/environment-types.interface';
// import * as Twig from 'twig';
// import { RenderOptions } from 'twig';
// import { SentMessageInfo } from 'nodemailer';
//
// @Injectable()
// export class MailService {
//   constructor(
//     @Inject(VIEW_RENDER_ENGINE) private twig: typeof Twig,
//     private mailer: MailerService,
//     private configService: ConfigService,
//   ) {}
//
//   /**
//    * Sends mail by compiling the template and sending it as body
//    * @param sendMailOptions
//    */
//   public async sendMail(
//     sendMailOptions: Omit<ISendMailOptions, 'template' | 'context'> &
//       Required<Pick<ISendMailOptions, 'template' | 'context'>>,
//   ): Promise<SentMessageInfo> {
//     sendMailOptions.html = await this.fileContent(
//       sendMailOptions.template,
//       sendMailOptions.context,
//     );
//     sendMailOptions.template = undefined as never;
//     return this.mailer.sendMail(sendMailOptions);
//   }
//
//   /**
//    * Returns content of file
//    * @param fileName
//    * @param contexts
//    */
//   public async fileContent(
//     fileName: string,
//     contexts: RenderOptions,
//   ): Promise<string> {
//     const viewPath = this.configService.getOrThrow<ViewConfig>('view');
//     return new Promise<string>((res, rej) => {
//       this.twig.renderFile(
//         join(viewPath.viewPath, `${fileName}.twig`),
//         contexts,
//         (err, result) => {
//           if (err) {
//             rej(err);
//             return;
//           }
//
//           res(result as string);
//         },
//       );
//     });
//   }
// }

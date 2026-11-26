import { Injectable } from '@nestjs/common';
// @nest12-rollback: import { MailerOptions, MailerOptionsFactory } from '@nestjs-modules/mailer';
import {
  LogMailTransport,
  MailModuleOptions,
  MailOptionsFactory,
  MailTransport,
  SmtpTransport,
} from '@nestjs/mail';
import { ConfigService } from '@nestjs/config';
import { MailConfig } from '../../../environment/environment-types.interface';

// @nest12-rollback: nodemailer-based options; SMTP settings now come from configs/mail.ts.
// import MailMessage = require('nodemailer/lib/mailer/mail-message');
// import { ConnectionOptions } from 'node:tls';
//
// @Injectable()
// export class MailConfigService implements MailerOptionsFactory {
//   constructor(private configService: ConfigService) {}
//
//   /**
//    * @inheritDoc
//    */
//   createMailerOptions(): Promise<MailerOptions> | MailerOptions {
//     const mailConfig = this.configService.getOrThrow<MailConfig>('mail');
//
//     switch (mailConfig.driver) {
//       case 'smtp':
//         mailConfig.transport = {
//           host: this.configService.get('MAIL_SMTP_HOST', 'localhost'),
//           port: this.configService.get('MAIL_SMTP_PORT', 1025),
//           tls: JSON.parse(
//             this.configService.get('MAIL_SMTP_TLS', JSON.stringify({})),
//           ) as ConnectionOptions | undefined,
//           secure:
//             this.configService.get('MAIL_SMTP_SECURE', 'false') === 'true',
//           auth: {
//             user: this.configService.get('MAIL_USERNAME'),
//             pass: this.configService.get('MAIL_PASSWORD'),
//           },
//         };
//         break;
//
//       case 'log':
//       default:
//         mailConfig.transport = {
//           name: 'log',
//           version: '1.0.0',
//           verify: () => {
//             return Promise.resolve(true);
//           },
//           send(
//             mail: MailMessage<any>,
//             callback: (err: Error | null, info: any) => void,
//           ) {
//             const input = mail.message.createReadStream();
//             const envelope = mail.message.getEnvelope();
//             const messageId = mail.message.messageId();
//             input.pipe(process.stdout);
//             input.on('end', function () {
//               callback(null, {
//                 envelope,
//                 messageId,
//               });
//             });
//           },
//         };
//     }
//
//     return mailConfig;
//   }
// }

@Injectable()
export class MailConfigService implements MailOptionsFactory {
  constructor(private configService: ConfigService) {}

  /**
   * Options of the @nestjs/mail module: the transport of the configured driver and the default sender
   */
  public createMailOptions(): MailModuleOptions {
    const mailConfig = this.configService.getOrThrow<MailConfig>('mail');
    return {
      transport: this.transport(mailConfig),
      from: mailConfig.from,
    };
  }

  /**
   * Transport for the configured driver.
   * Adding a third-party mail service (SendGrid, SES, Mailchimp, …): add its case here,
   * see MailConfig in environment-types.interface.ts for the steps and the available transports.
   * @param mailConfig
   */
  protected transport(mailConfig: MailConfig): MailTransport {
    switch (mailConfig.driver) {
      case 'smtp':
        return new SmtpTransport(mailConfig.smtp);

      case 'log':
      default:
        // Logs subject and recipients, and the text body at debug level (context LogMailTransport)
        return new LogMailTransport();
    }
  }
}

import type { SmtpTransportOptions } from '@nestjs/mail';
import { MailConfig } from '../environment-types.interface';
// @nest12-rollback: mail moved from @nestjs-modules/mailer to @nestjs/mail; the template settings
// were never used (MailService rendered Twig itself) and pointed into dist/.
// import { join } from 'path';
//
// export const mailConfig = () => {
//   const config: MailConfig = {
//     driver: process.env.MAIL_DRIVER,
//     template: {
//       dir: join(process.cwd(), 'dist', 'view-engine', 'views', 'emails'),
//       options: {
//         strict: true,
//       },
//       inlineCssOptions: {
//         url: ' ',
//         preserveMediaQueries: true,
//       },
//     },
//     options: {
//       partials: {
//         dir: join(
//           process.cwd(),
//           'dist',
//           'view-engine',
//           'views',
//           'emails',
//           'partials',
//         ),
//         options: {
//           strict: true,
//         },
//       },
//     },
//   } as MailConfig;
//
//   const fromName: string = process.env.MAIL_FROM_NAME || 'No Reply';
//   const fromEmail: string =
//     process.env.MAIL_FROM_EMAIL || 'noreply@nesttemplate';
//
//   config.defaults = { from: { name: fromName, address: fromEmail } };
//   return { mail: config };
// };

export const mailConfig = () => ({
  mail: {
    // Adding a third-party mail service (SendGrid, SES, Mailchimp, …): see MailConfig in
    // environment-types.interface.ts for the steps and the available transports.
    driver: process.env.MAIL_DRIVER === 'smtp' ? 'smtp' : 'log',
    from: {
      name: process.env.MAIL_FROM_NAME || 'No Reply',
      // MAIL_FROM_ADDRESS is the documented variable; the code used to read MAIL_FROM_EMAIL.
      // @nestjs/mail validates addresses at startup: the domain needs a TLD (example.com is reserved).
      address:
        process.env.MAIL_FROM_ADDRESS ||
        process.env.MAIL_FROM_EMAIL ||
        'noreply@example.com',
    },
    smtp: {
      host: process.env.MAIL_SMTP_HOST || 'localhost',
      port: Number(process.env.MAIL_SMTP_PORT || 1025),
      secure: process.env.MAIL_SMTP_SECURE === 'true',
      // Unset keeps @nestjs/mail's default: STARTTLS required, opportunistic for localhost.
      startTls: process.env.MAIL_SMTP_STARTTLS,
      tls: JSON.parse(
        process.env.MAIL_SMTP_TLS || '{}',
      ) as SmtpTransportOptions['tls'],
      auth: process.env.MAIL_USERNAME
        ? {
            user: process.env.MAIL_USERNAME,
            pass: process.env.MAIL_PASSWORD ?? '',
          }
        : undefined,
    },
  } as MailConfig,
});

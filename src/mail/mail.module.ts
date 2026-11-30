// @nest12-rollback: mail moved from @nestjs-modules/mailer to @nestjs/mail; MailService is replaced by
// the injectable Mailer (send({ to, subject, template, context }) or a Mailable class).
// import { Global, Module } from '@nestjs/common';
// import { MailerModule } from '@nestjs-modules/mailer';
// import { MailConfigService } from './services/mail-config/mail-config.service';
// import { ConfigModule, ConfigService } from '@nestjs/config';
// import { MailService } from './services/mail/mail.service';
//
// @Global()
// @Module({
//   imports: [
//     MailerModule.forRootAsync({
//       useClass: MailConfigService,
//       imports: [ConfigModule],
//     }),
//   ],
//   providers: [MailConfigService, ConfigService, MailService],
//   exports: [MailService],
// })
// export class MailModule {}
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MailModule as NestMailModule } from '@nestjs/mail';
import { MailConfigService } from './services/mail-config/mail-config.service';
import { TwigMailTemplateEngine } from './template-engines/twig-mail-template/twig-mail-template.engine';

/**
 * Registers @nestjs/mail globally: inject `Mailer` anywhere to send emails, either inline
 * (`mailer.send({ to, subject, template: 'welcome', context })`) or with a Mailable class.
 * Templates are Twig files in views/emails, rendered by TwigMailTemplateEngine.
 */
@Module({
  imports: [
    NestMailModule.forRootAsync({
      imports: [ConfigModule],
      useClass: MailConfigService,
      templates: TwigMailTemplateEngine,
      isGlobal: true,
    }),
  ],
})
export class MailModule {}

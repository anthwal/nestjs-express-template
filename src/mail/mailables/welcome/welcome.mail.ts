import { Mailable, MailTemplateContent } from '@nestjs/mail';

export interface WelcomeMailData {
  message: string;
}

/**
 * Welcome email, rendered from views/emails/welcome.twig.
 * Send it with: `mailer.send(WelcomeMail, { to, data: { message } })`.
 */
export class WelcomeMail implements Mailable<WelcomeMailData> {
  public render(data: WelcomeMailData): MailTemplateContent {
    return {
      subject: 'Welcome',
      template: 'welcome',
      context: { message: data.message },
    };
  }
}

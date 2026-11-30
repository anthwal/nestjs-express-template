import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { InMemoryMailTransport, Mailer, MailModule } from '@nestjs/mail';
import { join } from 'node:path';
import * as Twig from 'twig';
import { WelcomeMail } from './welcome.mail';
import { TwigMailTemplateEngine } from '../../template-engines/twig-mail-template/twig-mail-template.engine';

describe('WelcomeMail', () => {
  let mailer: Mailer;
  let transport: InMemoryMailTransport;

  beforeEach(async () => {
    transport = new InMemoryMailTransport();
    const templates = new TwigMailTemplateEngine(Twig, {
      getOrThrow: () => ({ viewPath: join(process.cwd(), 'views') }),
    } as unknown as ConfigService);

    const module: TestingModule = await Test.createTestingModule({
      imports: [
        MailModule.forRoot({
          transport,
          templates,
          from: { name: 'No Reply', address: 'noreply@example.com' },
        }),
      ],
    }).compile();

    mailer = module.get(Mailer);
  });

  it('should render the welcome template', () => {
    expect(new WelcomeMail().render({ message: 'Hello' })).toEqual({
      subject: 'Welcome',
      template: 'welcome',
      context: { message: 'Hello' },
    });
  });

  it('should send the welcome email rendered from views/emails/welcome.twig', async () => {
    await mailer.send(WelcomeMail, {
      to: 'user@example.com',
      data: { message: 'Hello' },
    });

    const sent = transport.assertSent({
      mail: WelcomeMail,
      to: 'user@example.com',
    });
    expect(sent.subject).toEqual('Welcome');
    expect(sent.html).toContain('Message: Hello');
  });

  it('should send the same template inline, without a Mailable class', async () => {
    await mailer.send({
      to: 'user@example.com',
      subject: 'Welcome',
      template: 'welcome',
      context: { message: 'Inline' },
    });

    const sent = transport.assertSent({ template: 'welcome' });
    expect(sent.html).toContain('Message: Inline');
  });
});

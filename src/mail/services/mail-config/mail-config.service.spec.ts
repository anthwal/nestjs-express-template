import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { LogMailTransport, SmtpTransport } from '@nestjs/mail';
import { MailConfigService } from './mail-config.service';
import { MailConfig } from '../../../environment/environment-types.interface';

describe('MailConfigService', () => {
  let service: MailConfigService;
  const configService = { getOrThrow: jest.fn() };
  const mailConfig = (driver: MailConfig['driver']): MailConfig => ({
    driver,
    from: { name: 'No Reply', address: 'noreply@example.com' },
    smtp: { host: 'localhost', port: 1025 },
  });

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MailConfigService,
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<MailConfigService>(MailConfigService);
  });

  it('should use the SMTP transport and default sender for the smtp driver', () => {
    configService.getOrThrow.mockReturnValue(mailConfig('smtp'));

    const options = service.createMailOptions();

    expect(options.transport).toBeInstanceOf(SmtpTransport);
    expect(options.from).toEqual({
      name: 'No Reply',
      address: 'noreply@example.com',
    });
    expect(configService.getOrThrow).toHaveBeenCalledWith('mail');
  });

  it('should log emails instead of sending them for the log driver', () => {
    configService.getOrThrow.mockReturnValue(mailConfig('log'));

    expect(service.createMailOptions().transport).toBeInstanceOf(
      LogMailTransport,
    );
  });
});

import { ConfigService } from '@nestjs/config';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as Twig from 'twig';
import { TwigMailTemplateEngine } from './twig-mail-template.engine';

describe('TwigMailTemplateEngine', () => {
  let viewPath: string;
  let engine: TwigMailTemplateEngine;

  beforeAll(() => {
    viewPath = mkdtempSync(join(tmpdir(), 'views-'));
    const emails = join(viewPath, 'emails');
    mkdirSync(join(emails, 'orders'), { recursive: true });
    writeFileSync(join(emails, 'greeting.twig'), 'Hello {{ name }}');
    writeFileSync(join(emails, 'greeting.pl.twig'), 'Cześć {{ name }}');
    writeFileSync(join(emails, 'orders', 'shipped.twig'), 'Order {{ id }}');
    engine = new TwigMailTemplateEngine(Twig, {
      getOrThrow: () => ({ viewPath }),
    } as unknown as ConfigService);
  });

  afterAll(() => rmSync(viewPath, { recursive: true }));

  it('should render the template with the context as html', async () => {
    await expect(
      engine.render('greeting', { name: 'Ada' }, { locale: undefined }),
    ).resolves.toEqual({ html: 'Hello Ada' });
  });

  it('should render templates in sub folders', async () => {
    await expect(
      engine.render('orders/shipped', { id: 7 }, { locale: undefined }),
    ).resolves.toEqual({ html: 'Order 7' });
  });

  it('should prefer the locale, then the language, then the default template', async () => {
    await expect(
      engine.render('greeting', { name: 'Ada' }, { locale: 'pl-PL' }),
    ).resolves.toEqual({ html: 'Cześć Ada' });
    await expect(
      engine.render('greeting', { name: 'Ada' }, { locale: 'de' }),
    ).resolves.toEqual({ html: 'Hello Ada' });
  });

  it('should ignore an invalid locale', async () => {
    await expect(
      engine.render('greeting', { name: 'Ada' }, { locale: '../pl' }),
    ).resolves.toEqual({ html: 'Hello Ada' });
  });

  it.each(['../secrets', '/etc/passwd', 'greeting.twig', 'a//b'])(
    'should reject the template name %s',
    async (name) => {
      await expect(
        engine.render(name, {}, { locale: undefined }),
      ).rejects.toThrow(`Invalid mail template name "${name}"`);
    },
  );

  it('should fail for a template that does not exist', async () => {
    await expect(
      engine.render('missing', {}, { locale: undefined }),
    ).rejects.toThrow('Mail template "missing" not found');
  });
});

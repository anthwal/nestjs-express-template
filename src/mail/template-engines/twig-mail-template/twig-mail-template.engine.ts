import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  MailTemplateEngine,
  MailTemplateOutput,
  MailTemplateRenderOptions,
} from '@nestjs/mail';
import { access } from 'node:fs/promises';
import { join } from 'node:path';
import * as Twig from 'twig';
import { RenderOptions } from 'twig';
import { VIEW_RENDER_ENGINE } from '../../../view-engine/constants';
import { ViewConfig } from '../../../environment/environment-types.interface';

/**
 * Template names: letters, digits, `-` and `_`, in folders separated by `/`;
 * never `..`, a leading `/` or an extension, so a name cannot leave the emails directory.
 */
const TEMPLATE_NAME = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/;

/**
 * BCP 47 style locales such as `pl` or `pt-BR`; anything else is ignored.
 */
const LOCALE = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

/**
 * Renders @nestjs/mail templates with the application's Twig engine, from
 * `<views>/emails/<name>.twig`, so emails share the views' engine and template functions.
 * A locale picks `<name>.<locale>.twig`, then `<name>.<language>.twig`, before `<name>.twig`.
 */
@Injectable()
export class TwigMailTemplateEngine extends MailTemplateEngine {
  constructor(
    @Inject(VIEW_RENDER_ENGINE) private readonly twig: typeof Twig,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  public async render(
    name: string,
    context: object,
    { locale }: MailTemplateRenderOptions,
  ): Promise<MailTemplateOutput> {
    if (!TEMPLATE_NAME.test(name)) {
      throw new Error(`Invalid mail template name "${name}"`);
    }
    const file = await this.resolveFile(name, locale);

    const html = await new Promise<string>((resolve, reject) => {
      this.twig.renderFile(file, context as RenderOptions, (error, result) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(result as string);
      });
    });

    return { html };
  }

  /**
   * Most specific existing template file for the locale
   * @param name
   * @param locale
   */
  protected async resolveFile(
    name: string,
    locale: string | undefined,
  ): Promise<string> {
    const directory = this.directory();
    const candidates = [...this.localeSuffixes(locale), ''].map((suffix) =>
      join(directory, `${name}${suffix}.twig`),
    );

    for (const candidate of candidates) {
      try {
        await access(candidate);
        return candidate;
      } catch {
        // not found: try the next, less specific candidate
      }
    }
    throw new Error(`Mail template "${name}" not found in ${directory}`);
  }

  /**
   * `.pt-BR`, `.pt` for `pt-BR`; nothing without, or with an invalid, locale
   * @param locale
   */
  protected localeSuffixes(locale: string | undefined): string[] {
    if (!locale || !LOCALE.test(locale)) {
      return [];
    }
    const language = locale.split('-')[0];
    return [...new Set([`.${locale}`, `.${language}`])];
  }

  /**
   * Directory holding the email templates
   */
  protected directory(): string {
    return join(
      this.configService.getOrThrow<ViewConfig>('view').viewPath,
      'emails',
    );
  }
}

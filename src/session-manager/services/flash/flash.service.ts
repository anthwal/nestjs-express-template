import { Injectable } from '@nestjs/common';
import { NodeRequest as Request } from '@nestjs/platform-node';

/**
 * Flash messages: values stored in the session for the next request, removed when read.
 *
 * Replaces connect-flash (`req.flash()`), with the same behaviour and the same session field
 * (`session.flash`), so sessions created before the switch keep their messages.
 */
@Injectable()
export class FlashService {
  /**
   * Queues messages under a key, after any already queued. Returns how many are queued for the key.
   * @param request
   * @param key
   * @param messages
   */
  public add(request: Request, key: string, ...messages: string[]): number {
    const flash = this.messages(request);
    const queued = (flash[key] ??= []);
    queued.push(...messages);
    return queued.length;
  }

  /**
   * Returns the messages queued under a key and removes them
   * @param request
   * @param key
   */
  public pull(request: Request, key: string): string[] {
    const flash = this.messages(request);
    const messages = flash[key] ?? [];
    delete flash[key];
    return messages;
  }

  /**
   * The flash messages of the request's session
   * @param request
   * @protected
   */
  protected messages(request: Request): Record<string, string[]> {
    if (!request.session) {
      throw new Error('Flash messages need a session (express-session)');
    }

    return (request.session.flash ??= {});
  }
}

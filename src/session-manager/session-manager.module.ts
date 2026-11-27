import { Module } from '@nestjs/common';
import { SessionConfigService } from './services/session-config/session-config.service';
import { SessionMapPreviousUrlInterceptor } from './interceptors/session-map-previous-url/session-map-previous-url-interceptor.service';
import { IntendManagerService } from './services/intend-manager/intend-manager.service';
import { RedirectFromLoginFilter } from './filters/redirect-to-login/redirect-to-login.filter';
import { SetupIntendInterceptor } from './interceptors/setup-intend/setup-intend.interceptor';
import { KillForApiInterceptor } from './interceptors/kill-for-api/kill-for-api.interceptor';
import { FlashService } from './services/flash/flash.service';
import { ErrorValidationFormatFilter } from '../helpers/filters/error-validation-format/error-validation-format.filter';

@Module({
  providers: [
    SessionConfigService,
    SessionMapPreviousUrlInterceptor,
    IntendManagerService,
    RedirectFromLoginFilter,
    SetupIntendInterceptor,
    KillForApiInterceptor,
    FlashService,
    // Flashes validation errors for the next page, so it needs FlashService (main.ts: app.get())
    ErrorValidationFormatFilter,
  ],
  exports: [
    SessionConfigService,
    SessionMapPreviousUrlInterceptor,
    IntendManagerService,
    RedirectFromLoginFilter,
    SetupIntendInterceptor,
    KillForApiInterceptor,
    FlashService,
    ErrorValidationFormatFilter,
  ],
})
export class SessionManagerModule {}

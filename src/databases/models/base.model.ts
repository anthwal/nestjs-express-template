import {
  Column,
  DataType,
  Default,
  PrimaryKey,
  Table,
} from 'sequelize-typescript';
import { randomUUIDv7 } from 'node:crypto';
import { DatesMapping } from './dates-mapping';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EventRegisterCallbackService } from '../../common/services/event-register-callback/event-register-callback.service';
import { UrlBuilderService } from '../../url-management/services/url-builder/url-builder.service';

@Table({})
export class BaseModel<T extends object> extends DatesMapping<T> {
  declare public static EventEmitter: EventEmitter2;

  declare public static EventCallBackService: EventRegisterCallbackService;

  declare public static UrlGenerator: UrlBuilderService;

  // @nest12-rollback: @Default(DataType.UUIDV4)
  // v7: time-ordered. Ids that must be unguessable override it with v4 (AuthorizationChallengeModel)
  @PrimaryKey
  @Default(() => randomUUIDv7())
  @Column({ type: DataType.UUID })
  declare public id: string;
}

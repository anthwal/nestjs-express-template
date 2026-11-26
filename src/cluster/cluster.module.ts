import { Module } from '@nestjs/common';
import { ClsModule } from 'nestjs-cls';
import { EnvironmentModule } from '../environment/environment.module';
import { SetupClusterService } from './services/setup-cluster/setup-cluster.service';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [
    // The cluster manager is its own Nest context (not AppModule), so it needs its own CLS root:
    // CommonModule's LoggingService injects ClsService. No middleware: this context serves no HTTP.
    // (Nest 11 injected `undefined` here, because ConsoleLogger's inherited @Optional() metadata marked
    // ClsService optional; Nest 12 reads only the class's own metadata and rejects the missing provider.)
    ClsModule.forRoot({ global: true }),
    EnvironmentModule,
    CommonModule,
  ],
  providers: [SetupClusterService],
})
export class ClusterModule {}

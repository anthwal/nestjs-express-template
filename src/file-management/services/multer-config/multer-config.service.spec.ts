import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { MulterConfigService } from './multer-config.service';

describe('MulterConfigService', () => {
  let service: MulterConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MulterConfigService,
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: () => ({ uploadDisk: 'local', maxUploadSize: 2048 }),
          },
        },
      ],
    }).compile();

    service = module.get<MulterConfigService>(MulterConfigService);
  });

  it('should store uploads with a disk storage engine, within the size limit', () => {
    const options = service.createMulterOptions();

    expect(typeof options.storage?._handleFile).toEqual('function');
    expect(typeof options.storage?._removeFile).toEqual('function');
    expect(options.limits).toEqual({ fileSize: 2048 });
  });
});

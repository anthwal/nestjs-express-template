import {
  Controller,
  INestApplication,
  Module,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import {
  FileInterceptor,
  NestNodeApplication,
  NodeAdapter,
} from '@nestjs/platform-node';
import { Storage, type StoredUpload } from '@nestjs/storage';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FileManagementModule } from './file-management.module';

// A controller in another module, with no upload options of its own
@Controller('uploads')
class UploadController {
  @Post()
  @UseInterceptors(FileInterceptor('file'))
  public upload(@UploadedFile() file: StoredUpload) {
    return { key: file.key, size: file.size, disk: file.disk };
  }
}

@Module({ controllers: [UploadController] })
class UploadFeatureModule {}

describe('FileManagementModule', () => {
  let app: INestApplication;
  let root: string;

  beforeEach(async () => {
    root = mkdtempSync(join(tmpdir(), 'uploads-'));
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              filesystem: {
                default: 'local',
                uploadDisk: 'local',
                maxUploadSize: 16,
                local: { root },
              },
            }),
          ],
        }),
        FileManagementModule,
        UploadFeatureModule,
      ],
    }).compile();

    app = module.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.listen(0);
  });

  afterEach(async () => {
    await app.close();
    rmSync(root, { recursive: true });
  });

  const upload = async (contents: string): Promise<Response> => {
    const form = new FormData();
    form.append('file', new Blob([contents]), 'note.txt');
    return fetch(`${await app.getUrl()}/uploads`, {
      method: 'POST',
      body: form,
    });
  };

  it('should stream an upload onto the upload disk on the Node adapter', async () => {
    const response = await upload('hello disk');
    const body = (await response.json()) as { key: string; size: number };

    expect(response.status).toEqual(201);
    expect(body.size).toEqual(10);
    expect(readFileSync(join(root, body.key), 'utf-8')).toEqual('hello disk');
    await expect(app.get(Storage).disk().exists(body.key)).resolves.toBe(true);
  });

  it('should reject uploads above the size limit', async () => {
    const response = await upload('more than sixteen bytes');

    expect(response.status).toEqual(413);
  });
});

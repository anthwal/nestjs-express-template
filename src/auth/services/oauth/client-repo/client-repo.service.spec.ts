import { Test, TestingModule } from '@nestjs/testing';
import { ClientRepoService } from './client-repo.service';
import { RandomByteGeneratorService } from '../../../../common/services/random-byte-generator/random-byte-generator.service';
import { ClientModel } from '../../../../databases/models/oauth/client.model';
import { getModelToken } from '@nestjs/sequelize';
import { Buffer } from 'buffer';
import { GrantTypes } from '../../../grant-types/grant-type-implementation';

describe('ClientRepoService', () => {
  let service: ClientRepoService;

  const randomByeGenerator: RandomByteGeneratorService = {
    generateRandomByte: (value: unknown) => value,
  } as any;
  const model: typeof ClientModel = {
    findByPk: (value: unknown) => value,
    findOne: (value: unknown) => value,
    build: (value: unknown) => value,
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClientRepoService,
        {
          provide: RandomByteGeneratorService,
          useValue: randomByeGenerator,
        },
        {
          provide: getModelToken(ClientModel),
          useValue: model,
        },
      ],
    }).compile();

    service = module.get<ClientRepoService>(ClientRepoService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should find or fail', async () => {
    const client: ClientModel = { id: 'test' } as any;
    const transaction = undefined;
    const findSpy = jest
      .spyOn(model, 'findByPk')
      .mockReturnValue(Promise.resolve(client));
    expect(await service.findOrFail('test', transaction)).toEqual(client);
    expect(findSpy).toHaveBeenCalledWith('test', {
      rejectOnEmpty: true,
      transaction,
    });
  });

  it('should create new oauth client', async () => {
    const client: ClientModel = {
      id: 'test',
      set: (value: unknown) => value,
      save: (value: unknown) => value,
    } as any;

    const transaction = undefined;

    const buildSpy = jest.spyOn(model, 'build').mockReturnValue(client);
    const setpy = jest.spyOn(client, 'set').mockReturnValue(client);
    const saveSpy = jest
      .spyOn(client, 'save')
      .mockReturnValue(Promise.resolve(client));

    const sample = 'sample';
    const generateSpy = jest
      .spyOn(randomByeGenerator, 'generateRandomByte')
      .mockReturnValue(Buffer.from(sample));
    expect(
      await service.create('test', GrantTypes.ImplicitPassword, transaction),
    ).toEqual(client);
    expect(buildSpy).toHaveBeenCalled();
    expect(setpy).toHaveBeenCalledWith({
      name: 'test',
      grant_type: GrantTypes.ImplicitPassword,
      secret: Buffer.from(sample).toString('hex'),
    });
    expect(generateSpy).toHaveBeenCalledWith(40);
    expect(saveSpy).toHaveBeenCalledWith({ transaction });
  });

  it('should revoke client', async () => {
    const client: ClientModel = {
      id: 'test',
      set: (value: unknown) => value,
      save: (value: unknown) => value,
    } as any;

    const setpy = jest.spyOn(client, 'set').mockReturnValue(client);
    const saveSpy = jest
      .spyOn(client, 'save')
      .mockReturnValue(Promise.resolve(client));
    const transaction = undefined;

    expect(await service.revoke(client, transaction)).toEqual(client);
    expect(setpy).toHaveBeenCalledWith({ is_revoked: true });
    expect(saveSpy).toHaveBeenCalledWith({ transaction });
  });

  it('should find only clients that are not revoked by id', async () => {
    const client: ClientModel = { id: 'client' } as any;
    const findSpy = jest
      .spyOn(model, 'findOne')
      .mockReturnValue(Promise.resolve(client));

    expect(await service.findActive('client')).toEqual(client);
    expect(findSpy).toHaveBeenCalledWith({
      where: { id: 'client', is_revoked: false },
      transaction: undefined,
    });
  });

  it('should return client when searching with both client and secret and found', async () => {
    const client: ClientModel = { id: 'client', secret: 'secret' } as any;
    const findSpy = jest
      .spyOn(model, 'findOne')
      .mockReturnValue(Promise.resolve(client));
    const transaction = undefined;

    expect(
      await service.findForIdAndSecret(
        client.id,
        client.secret as string,
        transaction,
      ),
    ).toEqual(client);

    expect(findSpy).toHaveBeenCalledWith({
      where: { id: client.id, secret: client.secret, is_revoked: false },
      transaction,
    });
  });

  it('should return null when client is not found for id and secret', async () => {
    const client: ClientModel = { id: 'client', secret: 'secret' } as any;
    const findSpy = jest
      .spyOn(model, 'findOne')
      .mockReturnValue(Promise.resolve(null));
    const transaction = undefined;

    expect(
      await service.findForIdAndSecret(
        client.id,
        client.secret as string,
        transaction,
      ),
    ).toEqual(null);

    expect(findSpy).toHaveBeenCalledWith({
      where: { id: client.id, secret: client.secret, is_revoked: false },
      transaction,
    });
  });
});

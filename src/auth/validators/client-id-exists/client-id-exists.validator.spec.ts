import { ClientIdExistsValidator } from './client-id-exists.validator';
import { ClientRepoService } from '../../services/oauth/client-repo/client-repo.service';
import { Test, TestingModule } from '@nestjs/testing';
import { GrantTypes } from '../../grant-types/grant-type-implementation';
import { ValidationArguments } from 'class-validator';
import { ClientModel } from '../../../databases/models/oauth/client.model';

/** The validation arguments class-validator passes; only `object` is read */
const validationArguments = (object: object) =>
  ({ object }) as unknown as ValidationArguments;

describe('ClientIdExistsValidator', () => {
  let service: ClientIdExistsValidator;

  const clientRepo = {
    find: (value: string) => Promise.resolve(value),
  } as unknown as ClientRepoService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClientIdExistsValidator,
        {
          provide: ClientRepoService,
          useValue: clientRepo,
        },
      ],
    }).compile();

    service = await module.resolve<ClientIdExistsValidator>(
      ClientIdExistsValidator,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return correct validation message', () =>
    expect(service.defaultMessage()).toEqual('The client id is not valid'));

  const emptyValues = [
    { value: null, type: 'null' },
    { value: undefined, type: 'undefined' },
    { value: '', type: 'empty' },
  ];

  test.each(emptyValues)(
    'should return true for $type value',
    async ({ value }) =>
      expect(await service.validate(value, validationArguments({}))).toEqual(
        true,
      ),
  );

  test.each([
    { value: ['123', { grant_type: '' }], type: 'empty' },
    { value: ['123', { grant_type: null }], type: 'null' },

    {
      value: ['123', { grant_type: undefined }],
      type: 'undefined',
    },
  ] as { value: [string, object]; type: string }[])(
    'should return true if grant type value is $type',
    async ({ value }) => {
      const [clientId, object] = value;
      expect(
        await service.validate(clientId, validationArguments(object)),
      ).toEqual(true);
    },
  );

  test.each([
    {
      value: [null, { grant_type: GrantTypes.AuthorizationCode }],
      type: 'result is null',
    },
    {
      value: [
        { is_revoked: false, grant_type: GrantTypes.PKCE },
        { grant_type: GrantTypes.AuthorizationCode },
      ],
      type: 'result exists but with grant type mismatch',
    },
    {
      value: [
        { is_revoked: true, grant_type: GrantTypes.AuthorizationCode },
        { grant_type: GrantTypes.AuthorizationCode },
      ],
      type: 'result exists but is revoked',
    },
    {
      value: [
        { is_revoked: true, grant_type: GrantTypes.PKCE },
        { grant_type: GrantTypes.AuthorizationCode },
      ],
      type: 'result exists but is revoked and grant type mismatch',
    },
  ] as { value: [object | null, object]; type: string }[])(
    `should return false for failed conditions when $type`,
    async ({ value }) => {
      const [findResult, object] = value;
      const findSpy = jest
        .spyOn(clientRepo, 'find')
        .mockReturnValue(
          Promise.resolve(findResult as unknown as ClientModel | null),
        );

      expect(
        await service.validate('123', validationArguments(object)),
      ).toEqual(false);
      expect(findSpy).toHaveBeenCalledWith('123');
    },
  );

  it('should return true when client repo exists and is not revoked and grant type matches', async () => {
    const findSpy = jest.spyOn(clientRepo, 'find').mockReturnValue(
      Promise.resolve({
        grant_type: GrantTypes.AuthorizationCode,
        is_revoked: false,
      } as unknown as ClientModel),
    );

    expect(
      await service.validate(
        '123',
        validationArguments({ grant_type: GrantTypes.AuthorizationCode }),
      ),
    ).toEqual(true);

    expect(findSpy).toHaveBeenCalledWith('123');
  });
});

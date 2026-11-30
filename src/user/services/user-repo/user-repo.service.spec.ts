import { Test, TestingModule } from '@nestjs/testing';
import { UserRepoService } from './user-repo.service';
import { UserModel } from '../../../databases/models/user.model';
import { getModelToken } from '@nestjs/sequelize';
import { HashEncryptService } from '../../../auth/services/hash-encrypt/hash-encrypt.service';

const FakedEmail = 'email@email.com';
describe('UserRepoService', () => {
  let service: UserRepoService;

  const model: typeof UserModel = {
    findOne: (value: unknown) => value,
    findByPk: (value: unknown) => value,
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserRepoService,
        {
          provide: getModelToken(UserModel),
          useValue: model,
        },
        {
          provide: HashEncryptService,
          useValue: {},
        },
      ],
    }).compile();

    service = module.get<UserRepoService>(UserRepoService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return user model by email when found', async () => {
    const userModel: UserModel = {
      id: '0193b6f0-0000-7000-8000-000000000001',
      email: FakedEmail,
    } as any;
    const findOneSpy = jest
      .spyOn(model, 'findOne')
      .mockReturnValueOnce(Promise.resolve(userModel));

    const transaction = undefined;

    expect(await service.findByEmail(userModel.email, transaction)).toEqual(
      userModel,
    );

    expect(findOneSpy).toHaveBeenCalledWith({
      where: { email: userModel.email },
      transaction,
    });
  });

  it('should return null when find by email fails to find user', async () => {
    const userModel: UserModel = {
      id: '0193b6f0-0000-7000-8000-000000000001',
      email: FakedEmail,
    } as any;
    const findOneSpy = jest
      .spyOn(model, 'findOne')
      .mockReturnValueOnce(Promise.resolve(null));

    const transaction = undefined;

    expect(await service.findByEmail(userModel.email, transaction)).toEqual(
      null,
    );

    expect(findOneSpy).toHaveBeenCalledWith({
      where: { email: userModel.email },
      transaction,
    });
  });

  it('should find the user by id', async () => {
    const userModel: UserModel = {
      id: '0193b6f0-0000-7000-8000-000000000001',
      email: FakedEmail,
    } as any;
    const findSpy = jest
      .spyOn(model, 'findByPk')
      .mockReturnValueOnce(Promise.resolve(userModel));

    const transaction = undefined;

    expect(await service.findOrFail(userModel.id, transaction)).toEqual(
      userModel,
    );

    expect(findSpy).toHaveBeenCalledWith(userModel.id, {
      transaction,
      rejectOnEmpty: true,
    });
  });

  it('should find the user by id without rejecting when missing', async () => {
    const userModel: UserModel = {
      id: '0193b6f0-0000-7000-8000-000000000001',
      email: FakedEmail,
    } as any;
    const findSpy = jest
      .spyOn(model, 'findByPk')
      .mockReturnValueOnce(Promise.resolve(userModel));

    expect(await service.find(userModel.id)).toEqual(userModel);
    expect(findSpy).toHaveBeenCalledWith(userModel.id, {
      transaction: undefined,
    });
  });

  it('should return null when the user by id does not exist', async () => {
    jest.spyOn(model, 'findByPk').mockReturnValueOnce(Promise.resolve(null));

    expect(await service.find('missing')).toEqual(null);
  });

  it('should return user when find by email results in user', async () => {
    const userModel: UserModel = {
      id: '0193b6f0-0000-7000-8000-000000000001',
      email: FakedEmail,
    } as any;

    const transaction = undefined;

    const findSpy = jest
      .spyOn(model, 'findOne')
      .mockReturnValueOnce(Promise.resolve(userModel));

    expect(
      await service.findByEmailOrFail(userModel.email, transaction),
    ).toEqual(userModel);

    expect(findSpy).toHaveBeenCalledWith({
      where: { email: userModel.email },
      transaction,
      rejectOnEmpty: true,
    });
  });
});

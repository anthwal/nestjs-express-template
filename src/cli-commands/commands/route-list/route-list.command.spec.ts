import { Test, TestingModule } from '@nestjs/testing';
import {
  Controller,
  Get,
  Logger,
  Post,
  Version,
  VERSION_NEUTRAL,
} from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { RouteListCommand } from './route-list.command';

@Controller('media')
class MediaController {
  @Get('*path/thumbnail')
  public thumbnail() {}

  @Post()
  public upload() {}
}

@Controller({ path: ['users', 'members'], version: '1' })
class UserController {
  @Get(':id')
  public show() {}

  @Version(VERSION_NEUTRAL)
  @Get()
  public index() {}

  public helper() {}
}

describe('RouteListCommand', () => {
  let command: RouteListCommand;
  const logger = { log: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [DiscoveryModule],
      controllers: [MediaController, UserController],
      providers: [RouteListCommand, { provide: Logger, useValue: logger }],
    }).compile();

    command = module.get<RouteListCommand>(RouteListCommand);
  });

  it('should list every route declared by controllers, including wildcards, path arrays and versions', () => {
    expect(command.routes().sort()).toEqual(
      [
        'GET /media/*path/thumbnail',
        'POST /media',
        'GET /users/:id (version: 1)',
        'GET /members/:id (version: 1)',
        'GET /users (version: neutral)',
        'GET /members (version: neutral)',
      ].sort(),
    );
  });

  it('should log the routes between the list markers, with the command as context', async () => {
    await command.run();

    expect(logger.log).toHaveBeenCalledWith(
      '-------------START OF ROUTE LIST--------------------',
      RouteListCommand.name,
    );
    expect(logger.log).toHaveBeenCalledWith(
      'POST /media',
      RouteListCommand.name,
    );
    expect(logger.log).toHaveBeenLastCalledWith(
      '-------------END OF ROUTE LIST----------------------',
      RouteListCommand.name,
    );
  });
});

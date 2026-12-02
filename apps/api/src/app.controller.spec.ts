import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { DataStoreService } from './data/data-store.service.js';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        {
          provide: DataStoreService,
          useValue: { mongoConnected: () => false },
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('health', () => {
    it('should return ok', () => {
      expect(appController.health()).toEqual({
        ok: true,
        database: 'local_file',
      });
    });
  });
});

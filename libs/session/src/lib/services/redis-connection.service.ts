import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';

const CONNECT_TIMEOUT_MS = 5000;

type RedisEnv = {
  REDIS_HOST: string;
  REDIS_PORT: number;
};

@Injectable()
export class RedisConnection implements OnModuleInit, OnModuleDestroy {
  private readonly _logger = new Logger(RedisConnection.name);

  readonly client: ReturnType<typeof createClient>;

  constructor(config: ConfigService<RedisEnv, true>) {
    this.client = createClient({
      socket: {
        host: config.getOrThrow('REDIS_HOST', {
          infer: true,
        }),
        port: config.getOrThrow('REDIS_PORT', {
          infer: true,
        }),
        reconnectStrategy: (retries) => Math.min(retries * 100, 3000),
      },
    });

    this.client.on('error', (error) => {
      this._logger.error('Redis client error', error);
    });
  }

  async onModuleInit(): Promise<void> {
    let timer: NodeJS.Timeout | undefined;

    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error('Redis connection unavailable')),
        CONNECT_TIMEOUT_MS,
      );
    });

    try {
      await Promise.race([this.client.connect(), timeout]);
    } catch (error) {
      if (this.client.isOpen) {
        this.client.destroy();
      }

      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client.isOpen) {
      await this.client.close();
    }
  }
}

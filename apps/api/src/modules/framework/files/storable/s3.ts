import { createHash } from 'node:crypto';

import { HeadBucketCommand, PutBucketCorsCommand, S3Client as S3 } from '@aws-sdk/client-s3';
import { Inject, Injectable, OnApplicationBootstrap } from '@nestjs/common';

import * as time from '../../../../utils/time';
import { API_CONFIG_TOKEN, ApiConfig } from '../../config';
import { WideEvent } from '../../wide-event';
import { timeStorageCalls } from '../storage-calls';

import { StorablePath } from './storable.types';

@Injectable()
export class S3Client implements Pick<S3, 'send'>, OnApplicationBootstrap {
  readonly client: S3;
  private readonly bucketName: string;
  private readonly sseHeaders:
    | {
        SSECustomerKey: string;
        SSECustomerKeyMD5: string;
        SSECustomerAlgorithm: 'AES256';
      }
    | Record<string, never> = {};

  readonly send: S3['send'];

  constructor(
    @Inject(API_CONFIG_TOKEN)
    private readonly config: ApiConfig,
    wideEvent: WideEvent,
  ) {
    const { encryptionKeyBase64: SSECustomerKey } = config.s3;
    if (SSECustomerKey) {
      const SSECustomerKeyMD5 = createHash('md5')
        .update(Buffer.from(SSECustomerKey, 'base64'))
        .digest('base64');

      this.sseHeaders = {
        SSECustomerAlgorithm: 'AES256',
        SSECustomerKey,
        SSECustomerKeyMD5,
      };
    }

    this.bucketName = config.s3.bucket;
    // TODO: see Files, which builds the same client, encryption and CORS rules until this module replaces it
    this.client = new S3({
      credentials: config.s3.credentials,
      endpoint: config.s3.endpoint,
      forcePathStyle: config.s3.forcePathStyle,
      maxAttempts: 3,
      region: config.s3.region,
    });
    timeStorageCalls(this.client, wideEvent);

    this.send = this.client.send.bind(this.client);
  }

  buildCommand<T>(
    builder: (helper: {
      key: (storable: { path: StorablePath }) => string;
      command: {
        Bucket: string;
        SSECustomerKey?: string;
        SSECustomerKeyMD5?: string;
        SSECustomerAlgorithm?: string;
      };
    }) => T,
  ): T {
    return builder({
      command: { Bucket: this.bucketName, ...this.sseHeaders },
      key: (x) => S3Client.buildKey(x),
    });
  }

  private static buildKey(stored: { path: StorablePath }): string {
    return encodeURI(stored.path.join('/'));
  }

  async onApplicationBootstrap() {
    if (this.config.isProduction) {
      await this.ensureBucketExists();
      await this.putBucketCors();
    }
  }

  private async ensureBucketExists(): Promise<void> {
    await this.send(this.buildCommand(({ command }) => new HeadBucketCommand(command)));
  }

  private async putBucketCors(): Promise<void> {
    await this.send(
      this.buildCommand(
        ({ command }) =>
          new PutBucketCorsCommand({
            ...command,
            CORSConfiguration: {
              CORSRules: [
                {
                  AllowedHeaders: ['*'],
                  AllowedMethods: ['GET', 'PUT', 'POST', 'DELETE', 'HEAD'],
                  AllowedOrigins: [this.config.originUrl],
                  ExposeHeaders: ['ETag'],
                  MaxAgeSeconds: (12 * time.HOURS) / time.SECONDS,
                },
                {
                  AllowedHeaders: ['*'],
                  AllowedMethods: ['GET', 'HEAD'],
                  AllowedOrigins: [this.config.frontendOriginUrl],
                  ExposeHeaders: ['ETag'],
                  MaxAgeSeconds: (12 * time.HOURS) / time.SECONDS,
                },
              ],
            },
          }),
      ),
    );
  }
}

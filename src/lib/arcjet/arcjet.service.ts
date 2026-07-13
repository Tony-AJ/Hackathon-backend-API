import { Injectable } from '@nestjs/common';
import arcjet, {
  detectBot,
  shield,
  slidingWindow,
  type ArcjetDecision,
} from '@arcjet/node';
import type { Request } from 'express';

const mode = process.env.ARCJET_MODE === 'LIVE' ? 'LIVE' : 'DRY_RUN';

@Injectable()
export class ArcjetService {
  private readonly aj = arcjet({
    key: process.env.ARCJET_KEY!,
    rules: [
      shield({ mode }),
      detectBot({
        mode,
        allow: ['CATEGORY:SEARCH_ENGINE'],
      }),
      slidingWindow({
        mode,
        interval: 60,
        max: 10,
      }),
    ],
  });

  protect(req: Request): Promise<ArcjetDecision> {
    return this.aj.protect(req);
  }
}

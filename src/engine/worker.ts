import { buildPlans } from './optimizer';
import type { AppState } from '../types';

self.onmessage = (e: MessageEvent<{ seq: number; state: AppState }>) => {
  const plans = buildPlans(e.data.state);
  (self as unknown as Worker).postMessage({ seq: e.data.seq, plans });
};

// UI resolvers. These run as the signed-in user from the Avalon page, which is
// the only place Teamwork Graph reads work (HANDOFF §5 #6).
import Resolver from '@forge/resolver';
import { DEFAULT_CONFIG, VERDICTS } from '../engine/evaluate';

const resolver = new Resolver();

// Health check used by the placeholder page: proves the bundled engine loads.
resolver.define('getStatus', () => ({
  app: 'Avalon',
  engine: { verdicts: VERDICTS, defaults: DEFAULT_CONFIG },
}));

export const handler = resolver.getDefinitions();

import * as migration_20261223_064532_initial from './20261223_064532_initial';
import * as migration_20261223_082246_drafts_kept_safe from './20261223_082246_drafts_kept_safe';

export const migrations = [
  {
    up: migration_20261223_064532_initial.up,
    down: migration_20261223_064532_initial.down,
    name: '20261223_064532_initial',
  },
  {
    up: migration_20261223_082246_drafts_kept_safe.up,
    down: migration_20261223_082246_drafts_kept_safe.down,
    name: '20261223_082246_drafts_kept_safe'
  },
];

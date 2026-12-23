import * as migration_20261223_064532_initial from './20261223_064532_initial';

export const migrations = [
  {
    up: migration_20261223_064532_initial.up,
    down: migration_20261223_064532_initial.down,
    name: '20261223_064532_initial'
  },
];

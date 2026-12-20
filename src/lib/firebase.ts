'use client';

/** Push is disabled until OMNIX has its own notification provider and credentials. */
export type PushState = 'unsupported' | 'denied' | 'enabled' | 'disabled';
export function pushSupported(): boolean { return false; }
export async function enablePush(): Promise<PushState> { return 'unsupported'; }
export function currentPushState(): PushState { return 'unsupported'; }

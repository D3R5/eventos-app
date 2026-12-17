import type { AuthService, EventRepository, ImageStorage } from '../contracts';
import { createMockAuth } from './mock/auth';
import { createMockEvents } from './mock/events';
import { createMockStorage } from './mock/storage';

export interface AppServices {
  auth: AuthService;
  events: EventRepository;
  storage: ImageStorage;
}

export function createMockServices(): AppServices {
  const { auth, getUserId, requireUserId } = createMockAuth();
  const { storage, getOwnedImageUrl } = createMockStorage(requireUserId);
  const events = createMockEvents(getUserId, requireUserId, getOwnedImageUrl);
  return { auth, events, storage };
}

export const services: AppServices = createMockServices();

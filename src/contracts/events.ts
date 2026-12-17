export interface EventCoordinates {
  latitude: number;
  longitude: number;
}

export interface Event {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: string;
  location: string;
  coordinates: EventCoordinates | null;
  startsAt: string;
  endsAt: string | null;
  photoPath: string | null;
  photoUrl: string | null;
  attendeeCount: number;
  isAttending: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CreateEventInput = Pick<
  Event,
  'title' | 'description' | 'category' | 'location' | 'startsAt'
> & Partial<Pick<Event, 'endsAt' | 'coordinates' | 'photoPath'>>;

export type UpdateEventInput = Partial<CreateEventInput>;

export interface EventFilters {
  search?: string;
  category?: string;
  startsFrom?: string;
  startsBefore?: string;
  page?: number;
  pageSize?: number;
}

export interface EventPage {
  items: Event[];
  page: number;
  pageSize: number;
  total: number;
  hasNextPage: boolean;
}

export interface EventRepository {
  list(filters?: EventFilters): Promise<EventPage>;
  getById(eventId: string): Promise<Event | null>;
  listCreatedByMe(filters?: EventFilters): Promise<EventPage>;
  listAttending(filters?: EventFilters): Promise<EventPage>;
  create(input: CreateEventInput): Promise<Event>;
  update(eventId: string, input: UpdateEventInput): Promise<Event>;
  delete(eventId: string): Promise<void>;
  attend(eventId: string): Promise<Event>;
  cancelAttendance(eventId: string): Promise<Event>;
}

export type EventRow = {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  category: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  starts_at: string;
  ends_at: string | null;
  photo_path: string | null;
  created_at: string;
  updated_at: string;
};

export type EventUpdate = Partial<Omit<EventRow, 'id' | 'owner_id' | 'created_at' | 'updated_at'>>;
type EventInsert = EventUpdate &
  Pick<EventRow, 'title' | 'description' | 'category' | 'location' | 'starts_at'> &
  { owner_id?: string };

type AttendeeRow = { event_id: string; user_id: string; created_at: string };

export type AttendanceSummary = {
  event_id: string;
  attendee_count: number;
  is_attending: boolean;
};

export type Database = {
  public: {
    Tables: {
      events: {
        Row: EventRow;
        Insert: EventInsert;
        Update: EventUpdate;
        Relationships: [];
      };
      event_attendees: {
        Row: AttendeeRow;
        Insert: { event_id: string; user_id?: string };
        Update: never;
        Relationships: [{
          foreignKeyName: 'event_attendees_event_id_fkey';
          columns: ['event_id'];
          isOneToOne: false;
          referencedRelation: 'events';
          referencedColumns: ['id'];
        }];
      };
    };
    Views: Record<never, never>;
    Functions: {
      event_attendance_summary: {
        Args: { event_ids: string[] };
        Returns: AttendanceSummary[];
      };
    };
  };
};

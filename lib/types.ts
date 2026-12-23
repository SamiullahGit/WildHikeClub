// Strict types mirroring supabase/schema.sql.
// NOTE: these must be `type` aliases (not interfaces) so they satisfy
// supabase-js's Record<string, unknown> constraints.

export type TripType = "hike" | "tour";
export type Difficulty = "Easy" | "Moderate" | "Challenging";
export type Role = "member" | "admin";
export type PaymentMethod = "raast_bank" | "card_intl";
export type RefundMethod = "jazzcash" | "easypaisa" | "bank";
export type PaymentStatus = "pending_verification" | "approved" | "rejected" | "refunded" | "cancelled";
export type CustomRequestStatus = "new" | "quoted" | "confirmed" | "archived";

export const DIFFICULTIES: Difficulty[] = ["Easy", "Moderate", "Challenging"];
export const PAYMENT_STATUSES: PaymentStatus[] = ["pending_verification", "approved", "rejected", "refunded", "cancelled"];

/**
 * The status changes an admin may make. Rejected and refunded are final: a
 * rejected booking can never be approved later (the member books again).
 * Keep in step with set_booking_status() in supabase/cancel-booking.sql,
 * which enforces the same rules in the database.
 */
export const ADMIN_NEXT_STATUS: Record<PaymentStatus, PaymentStatus[]> = {
  pending_verification: ["approved", "rejected"],
  approved: ["refunded", "rejected"],
  cancelled: ["refunded"],
  rejected: [],
  refunded: [],
};
export const CUSTOM_STATUSES: CustomRequestStatus[] = ["new", "quoted", "confirmed", "archived"];

export type Profile = {
  id: string;
  full_name: string | null;
  phone: string | null;
  role: Role;
  created_at: string;
};

export type Trip = {
  id: string;
  slug: string;
  type: TripType;
  title: string;
  region: string;
  days: number;
  difficulty: Difficulty;
  date_label: string;
  start_date: string | null;
  seats_left: number;
  total_seats: number;
  pkr_price: number;
  old_pkr_price: number | null;
  image_url: string | null;
  summary: string;
  itinerary: string[];
  includes: string[];
  is_published: boolean;
  created_at: string;
};

export type TripInsert = Omit<Trip, "id" | "created_at"> & { id?: string; created_at?: string };

export type Booking = {
  id: string;
  booking_code: string;
  trip_id: string;
  user_id: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  seats_booked: number;
  currency_code: string;
  amount_paid: number;
  amount_pkr: number;
  payment_method: PaymentMethod;
  payment_proof_url: string | null;
  transaction_ref: string | null;
  payment_status: PaymentStatus;
  admin_notes: string | null;
  created_at: string;
  /** Set by cancel_my_booking(); absent until supabase/cancel-booking.sql has been run. */
  cancelled_at?: string | null;
  cancel_days_before?: number | null;
  refund_pct?: number | null;
  refund_due_pkr?: number | null;
  /** Where the member asked for the refund to go: jazzcash | easypaisa | bank. */
  refund_method?: RefundMethod | null;
  refund_bank?: string | null;
  refund_account_name?: string | null;
  refund_account_number?: string | null;
  /** When the admin marked the booking refunded (last step of the member's refund timeline). */
  refunded_at?: string | null;
};

export type BookingInsert = {
  trip_id: string;
  user_id?: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  seats_booked: number;
  currency_code?: string;
  amount_paid?: number;
  amount_pkr?: number;
  payment_method: PaymentMethod;
  payment_proof_url?: string | null;
  transaction_ref?: string | null;
  payment_status?: PaymentStatus;
  admin_notes?: string | null;
  booking_code?: string;
  id?: string;
  created_at?: string;
};

export type BookingWithTrip = Booking & {
  trips: Pick<Trip, "id" | "title" | "date_label" | "start_date" | "slug" | "type"> | null;
};

export type CustomTripRequest = {
  id: string;
  customer_name: string;
  customer_phone: string;
  destination: string;
  group_size: number;
  notes: string | null;
  status: CustomRequestStatus;
  quoted_pkr: number | null;
  created_at: string;
  /** The member who sent it (null for requests sent before accounts were required). */
  user_id?: string | null;
  customer_email?: string | null;
};

export type CustomTripRequestInsert = {
  user_id?: string | null;
  customer_email?: string | null;
  customer_name: string;
  customer_phone: string;
  destination: string;
  group_size: number;
  notes?: string | null;
  status?: CustomRequestStatus;
  quoted_pkr?: number | null;
  id?: string;
  created_at?: string;
};

export type GalleryItem = {
  id: string;
  title: string;
  location_label: string;
  image_url: string;
  created_at: string;
};

export type GalleryItemInsert = {
  title: string;
  location_label?: string;
  image_url: string;
  id?: string;
  created_at?: string;
};

export type PlaceRating = {
  place_slug: string;
  user_id: string;
  stars: number;
  created_at: string;
  updated_at: string;
};

/** Average stars and number of ratings for one gallery place. */
export type PlaceRatingSummary = { place_slug: string; average: number; ratings: number };

export type ContentTranslation = {
  lang: string;
  source_hash: string;
  source: string;
  translated: string;
  created_at: string;
};

type Tbl<Row, Insert, Rel = []> = {
  Row: Row;
  Insert: Insert;
  Update: Partial<Insert>;
  Relationships: Rel;
};

export type Database = {
  public: {
    Tables: {
      profiles: Tbl<Profile, { id: string; full_name?: string | null; phone?: string | null; role?: Role; created_at?: string }>;
      trips: Tbl<Trip, TripInsert>;
      bookings: Tbl<
        Booking,
        BookingInsert,
        [
          {
            foreignKeyName: "bookings_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ]
      >;
      custom_trip_requests: Tbl<CustomTripRequest, CustomTripRequestInsert>;
      gallery_items: Tbl<GalleryItem, GalleryItemInsert>;
      content_translations: Tbl<ContentTranslation, Omit<ContentTranslation, "created_at"> & { created_at?: string }>;
      place_ratings: Tbl<PlaceRating, { place_slug: string; user_id?: string; stars: number; created_at?: string; updated_at?: string }>;
    };
    Views: { [_ in never]: never };
    Functions: {
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      place_rating_summary: { Args: Record<PropertyKey, never>; Returns: PlaceRatingSummary[] };
      approve_booking: { Args: { p_booking_id: string }; Returns: Booking };
      reject_booking: { Args: { p_booking_id: string; p_reason: string }; Returns: Booking };
      cancel_my_booking: {
        Args: {
          p_booking_id: string;
          p_reason?: string | null;
          p_refund_method?: RefundMethod | null;
          p_refund_bank?: string | null;
          p_account_name?: string | null;
          p_account_number?: string | null;
        };
        Returns: Booking;
      };
      set_booking_status: {
        Args: { p_booking_id: string; p_status: PaymentStatus; p_note?: string | null };
        Returns: Booking;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type RatesPayload = {
  base: "PKR";
  rates: Record<string, number>;
  source: "live" | "fallback";
  updatedAt: string;
};

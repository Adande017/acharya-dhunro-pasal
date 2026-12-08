export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Table<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        {
          id: string;
          display_name: string;
          avatar_path: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id: string;
          display_name: string;
          avatar_path?: string | null;
        },
        {
          display_name?: string;
          avatar_path?: string | null;
          updated_at?: string;
        }
      >;
      posts: Table<
        {
          id: string;
          author_id: string;
          content: string;
          created_at: string;
          updated_at: string;
        },
        { author_id: string; content: string },
        { content?: string; updated_at?: string }
      >;
      comments: Table<
        {
          id: string;
          post_id: string;
          author_id: string;
          content: string;
          created_at: string;
          updated_at: string;
        },
        { post_id: string; author_id: string; content: string },
        { content?: string; updated_at?: string }
      >;
      post_likes: Table<
        { post_id: string; user_id: string; created_at: string },
        { post_id: string; user_id: string },
        never
      >;
      friendships: Table<
        {
          user_low: string;
          user_high: string;
          requester_id: string;
          status: "pending" | "accepted" | "declined";
          created_at: string;
          updated_at: string;
        },
        never,
        never
      >;
      conversations: Table<
        { id: string; created_at: string },
        Record<string, never>,
        never
      >;
      conversation_members: Table<
        { conversation_id: string; user_id: string; joined_at: string },
        { conversation_id: string; user_id: string },
        never
      >;
      messages: Table<
        {
          id: string;
          conversation_id: string;
          sender_id: string;
          content: string;
          created_at: string;
        },
        { conversation_id: string; sender_id: string; content: string },
        never
      >;
      inventory_items: Table<
        {
          product_id: string;
          barcode: string;
          quantity_on_hand: number;
          low_stock_threshold: number;
          updated_at: string;
          updated_by: string | null;
        },
        {
          product_id: string;
          barcode: string;
          quantity_on_hand?: number;
          low_stock_threshold?: number;
          updated_at?: string;
          updated_by?: string | null;
        },
        {
          barcode?: string;
          quantity_on_hand?: number;
          low_stock_threshold?: number;
          updated_at?: string;
          updated_by?: string | null;
        }
      >;
      inventory_transactions: Table<
        {
          id: number;
          product_id: string;
          transaction_type: "received" | "sale";
          quantity: number;
          stock_after: number;
          sale_id: string | null;
          created_by: string | null;
          created_at: string;
        },
        {
          product_id: string;
          transaction_type: "received" | "sale";
          quantity: number;
          stock_after: number;
          sale_id?: string | null;
          created_by?: string | null;
          created_at?: string;
        },
        never
      >;
      inventory_staff_emails: Table<
        {
          email: string;
          user_id?: string | null;
          added_by: string | null;
          created_at: string;
        },
        {
          email: string;
          user_id?: string | null;
          added_by?: string | null;
          created_at?: string;
        },
        never
      >;
      inventory_audit_log: Table<
        {
          id: number;
          entity_type: "inventory_items" | "inventory_products" | "inventory_staff_emails";
          entity_id: string;
          operation: "INSERT" | "UPDATE" | "DELETE";
          actor_id: string | null;
          actor_email: string | null;
          details: Json;
          created_at: string;
        },
        never,
        never
      >;
      customer_orders: Table<
        {
          id: string;
          customer_name: string;
          customer_phone: string;
          note: string;
          product_id: string;
          quantity: number;
          status?: "pending" | "confirmed" | "cancelled";
          delivery_status?: "unassigned" | "assigned" | "picked_up" | "en_route" | "delivered" | "cancelled";
          delivery_qr_hint?: string | null;
          created_by: string | null;
          created_at: string;
        },
        never,
        never
      >;
      rider_profiles: Table<
        {
          user_id: string;
          full_name: string;
          phone: string;
          vehicle_type: "motorbike" | "scooter" | "bicycle" | "van" | "on_foot";
          vehicle_plate: string;
          license_ref?: string;
          emergency_contact_name: string;
          emergency_contact_phone: string;
          active: boolean;
          on_duty: boolean;
          total_deliveries?: number;
          avg_accept_sec?: number | null;
          avg_delivery_sec?: number | null;
          last_lat: number | null;
          last_lng: number | null;
          last_speed_kmh: number | null;
          last_battery_pct: number | null;
          last_telemetry_at: string | null;
          created_at: string;
          updated_at: string;
        },
        never,
        never
      >;
      rider_applications: Table<
        {
          id: string;
          user_id: string;
          email: string;
          full_name: string;
          phone: string;
          vehicle_type: "motorbike" | "scooter" | "bicycle" | "van" | "on_foot";
          vehicle_plate: string;
          license_ref: string;
          emergency_contact_name: string;
          emergency_contact_phone: string;
          status: "pending" | "approved" | "rejected";
          review_note: string;
          reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        },
        never,
        never
      >;
      delivery_assignments: Table<
        {
          id: string;
          order_id: string;
          rider_id: string;
          status: "assigned" | "picked_up" | "en_route" | "delivered" | "cancelled";
          handoff_code_hint: string;
          failed_qr_attempts: number;
          notes: string;
          picked_up_at: string | null;
          delivered_at: string | null;
          created_at: string;
          updated_at: string;
        },
        never,
        never
      >;
      delivery_verification_proofs: Table<
        {
          id: string;
          assignment_id: string;
          order_id: string;
          rider_id: string;
          customer_name_confirmed: string;
          delivery_lat: number;
          delivery_lng: number;
          proof_digest_sha256: string;
          created_at: string;
        },
        never,
        never
      >;
      rider_safety_alerts: Table<
        {
          id: string;
          rider_id: string;
          assignment_id: string | null;
          alert_type: "sos_manual" | "crash_detected" | "hard_brake" | "low_battery" | "sensor_offline";
          severity: "warning" | "critical";
          lat: number | null;
          lng: number | null;
          speed_kmh: number | null;
          g_force: number | null;
          battery_pct: number | null;
          message: string;
          status: "open" | "acknowledged" | "resolved" | "false_alarm";
          ack_response_sec?: number | null;
          resolve_response_sec?: number | null;
          created_at: string;
        },
        never,
        never
      >;
      user_blocks: Table<
        {
          blocker_id: string;
          blocked_id: string;
          created_at: string;
        },
        never,
        never
      >;
      arcade_wallets: Table<
        {
          user_id: string;
          points_balance: number;
          lifetime_points: number;
          best_score: number;
          best_combo: number;
          best_time_sec: number;
          total_runs: number;
          updated_at: string;
        },
        never,
        never
      >;
      arcade_runs: Table<
        {
          id: string;
          user_id: string;
          run_nonce: string;
          score: number;
          duration_sec: number;
          max_combo: number;
          tier_reached: number;
          puffs_caught: number;
          grazes: number;
          rank: "S+" | "S" | "A" | "B" | "C";
          created_at: string;
        },
        never,
        never
      >;
      arcade_vouchers: Table<
        {
          id: string;
          user_id: string;
          reward_id: string;
          pack_id: string;
          qty: number;
          reward_name: string;
          points_cost: number;
          code_hint: string;
          status: "active" | "redeemed" | "expired" | "revoked";
          expires_at: string;
          redeemed_by: string | null;
          redeemed_at: string | null;
          created_at: string;
        },
        never,
        never
      >;
      inventory_products: Table<
        {
          product_id: string;
          name: string;
          kicker: string;
          description: string;
          image: string;
          image_alt: string;
          suited: string;
          active: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        },
        never,
        never
      >;
      customer_appointments: Table<
        {
          id: string;
          customer_name: string;
          customer_phone: string;
          normalized_phone: string;
          preferred_date: string;
          preferred_time: string;
          channel: "phone_call" | "in_person" | "whatsapp";
          topic: string;
          status: "pending" | "confirmed" | "completed" | "cancelled";
          idempotency_key: string | null;
          handled_by: string | null;
          handled_at: string | null;
          created_at: string;
        },
        never,
        never
      >;
    };
    Views: {
      inventory_availability: {
        Row: {
          product_id: string;
          status: "unavailable" | "low_stock" | "in_stock";
        };
        Relationships: [];
      };
    };
    Functions: {
      start_conversation: {
        Args: { target_user: string };
        Returns: string;
      };
      request_friend: {
        Args: { target_user: string };
        Returns: string;
      };
      respond_to_friend_request: {
        Args: { requester: string; accept_request: boolean };
        Returns: string;
      };
      receive_inventory: {
        Args: { p_items: Json };
        Returns: Json;
      };
      complete_inventory_sale: {
        Args: { p_items: Json };
        Returns: Json;
      };
      is_inventory_staff: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      is_inventory_owner: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      place_customer_order: {
        Args: {
          p_customer_name: string;
          p_customer_phone: string;
          p_note: string;
          p_items: Json;
          p_idempotency_key?: string | null;
          p_captcha_verified?: boolean;
        };
        Returns: {
          order_id: string;
          product_id: string;
          quantity: number;
          status?: "pending" | "confirmed" | "cancelled";
          created_at: string;
          delivery_qr_token?: string | null;
          delivery_qr_payload?: string | null;
          delivery_qr_hint?: string | null;
          deduplicated?: boolean;
        };
      };
      confirm_customer_order: {
        Args: { p_order_id: string };
        Returns: {
          order_id: string;
          status: string;
          product_id: string;
          stock_after: number;
          confirmed_at: string;
        };
      };
      cancel_customer_order: {
        Args: { p_order_id: string };
        Returns: {
          order_id: string;
          status: string;
          cancelled_at: string;
        };
      };
      record_arcade_run: {
        Args: {
          p_run_nonce: string;
          p_score: number;
          p_duration_sec: number;
          p_max_combo: number;
          p_tier_reached: number;
          p_puffs_caught: number;
          p_grazes: number;
        };
        Returns: {
          points_balance: number;
          lifetime_points: number;
          best_score: number;
          best_combo: number;
          best_time_sec: number;
          total_runs: number;
          rank: "S+" | "S" | "A" | "B" | "C";
        };
      };
      issue_arcade_voucher: {
        Args: {
          p_reward_id: string;
          p_idempotency_key?: string | null;
        };
        Returns: {
          voucher_id: string;
          code: string;
          code_hint: string;
          reward_id: string;
          pack_id: string;
          qty: number;
          reward_name: string;
          points_cost: number;
          expires_at: string;
          points_balance: number;
        };
      };
      redeem_arcade_voucher: {
        Args: { p_voucher_code: string };
        Returns: {
          voucher_id: string;
          reward_name: string;
          pack_id: string;
          qty: number;
          points_cost: number;
          code_hint: string;
          status: string;
          redeemed_at: string;
        };
      };
      block_user: {
        Args: { target_user: string };
        Returns: undefined;
      };
      unblock_user: {
        Args: { target_user: string };
        Returns: undefined;
      };
      save_inventory_product: {
        Args: {
          p_product_id: string;
          p_name: string;
          p_kicker: string;
          p_description: string;
          p_image: string;
          p_image_alt: string;
          p_suited: string;
          p_barcode: string;
          p_low_stock_threshold: number;
        };
        Returns: undefined;
      };
      set_inventory_product_active: {
        Args: { p_product_id: string; p_active: boolean };
        Returns: undefined;
      };
      book_customer_appointment: {
        Args: {
          p_customer_name: string;
          p_customer_phone: string;
          p_preferred_date: string;
          p_preferred_time: string;
          p_channel?: "phone_call" | "in_person" | "whatsapp";
          p_topic?: string;
          p_idempotency_key?: string | null;
        };
        Returns: {
          appointment_id: string;
          status: "pending" | "confirmed" | "completed" | "cancelled";
          preferred_date: string;
          preferred_time: string;
          channel: "phone_call" | "in_person" | "whatsapp";
          created_at: string;
          deduplicated?: boolean;
        };
      };
      update_customer_appointment_status: {
        Args: {
          p_appointment_id: string;
          p_status: "confirmed" | "completed" | "cancelled";
        };
        Returns: {
          appointment_id: string;
          status: "confirmed" | "completed" | "cancelled";
          handled_at: string;
        };
      };
      approve_rider_by_email: {
        Args: {
          p_email: string;
          p_full_name: string;
          p_phone: string;
          p_vehicle_type?: string;
          p_vehicle_plate?: string;
          p_emergency_contact_name?: string;
          p_emergency_contact_phone?: string;
        };
        Returns: {
          user_id: string;
          full_name: string;
          phone: string;
          vehicle_type: string;
          active: boolean;
        };
      };
      assign_order_to_rider: {
        Args: {
          p_order_id: string;
          p_rider_user_id: string;
          p_notes?: string;
          p_regenerate_qr?: boolean;
        };
        Returns: {
          assignment_id: string;
          order_id: string;
          rider_id: string;
          status: string;
          handoff_code_hint: string;
          delivery_qr_token: string | null;
          delivery_qr_payload: string | null;
        };
      };
      resolve_rider_safety_alert: {
        Args: {
          p_alert_id: string;
          p_status?: "acknowledged" | "resolved" | "false_alarm";
        };
        Returns: {
          alert_id: string;
          status: string;
          ack_response_sec?: number | null;
          resolve_response_sec?: number | null;
        };
      };
      submit_rider_application: {
        Args: {
          p_full_name: string;
          p_phone: string;
          p_vehicle_type?: string;
          p_vehicle_plate?: string;
          p_license_ref?: string;
          p_emergency_contact_name: string;
          p_emergency_contact_phone: string;
        };
        Returns: {
          application_id: string;
          status: "pending" | "approved" | "rejected";
          created_at: string;
        };
      };
      review_rider_application: {
        Args: {
          p_application_id: string;
          p_approve: boolean;
          p_review_note?: string;
        };
        Returns: {
          application_id: string;
          user_id: string;
          status: string;
        };
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

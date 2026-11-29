export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          actor_member: string | null
          actor_user: string | null
          id: number
          new_data: Json | null
          occurred_at: string
          old_data: Json | null
          reason: string | null
          row_id: string | null
          table_name: string
        }
        Insert: {
          action: string
          actor_member?: string | null
          actor_user?: string | null
          id?: never
          new_data?: Json | null
          occurred_at?: string
          old_data?: Json | null
          reason?: string | null
          row_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor_member?: string | null
          actor_user?: string | null
          id?: never
          new_data?: Json | null
          occurred_at?: string
          old_data?: Json | null
          reason?: string | null
          row_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      balance_adjustments: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          id: string
          member_id: string
          period_id: string
          reason: string
          rice_pots: number
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          member_id: string
          period_id: string
          reason: string
          rice_pots?: number
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          member_id?: string
          period_id?: string
          reason?: string
          rice_pots?: number
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "balance_adjustments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "balance_adjustments_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "balance_adjustments_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "balance_adjustments_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_periods: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          created_at: string
          ends_on: string | null
          id: string
          meal_manager_id: string | null
          min_billable_meals: number | null
          month: number
          needs_reclose: boolean
          rice_used_pots: number | null
          starts_on: string | null
          status: Database["public"]["Enums"]["period_status"]
          year: number
        }
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          ends_on?: string | null
          id?: string
          meal_manager_id?: string | null
          min_billable_meals?: number | null
          month: number
          needs_reclose?: boolean
          rice_used_pots?: number | null
          starts_on?: string | null
          status?: Database["public"]["Enums"]["period_status"]
          year: number
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          ends_on?: string | null
          id?: string
          meal_manager_id?: string | null
          min_billable_meals?: number | null
          month?: number
          needs_reclose?: boolean
          rice_used_pots?: number | null
          starts_on?: string | null
          status?: Database["public"]["Enums"]["period_status"]
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "billing_periods_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_periods_meal_manager_id_fkey"
            columns: ["meal_manager_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_handovers: {
        Row: {
          created_at: string
          difference: number | null
          from_member_id: string
          handed_amount: number
          handover_date: string
          id: string
          note: string | null
          system_balance: number
          to_member_id: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          created_at?: string
          difference?: number | null
          from_member_id: string
          handed_amount: number
          handover_date?: string
          id?: string
          note?: string | null
          system_balance: number
          to_member_id: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          created_at?: string
          difference?: number | null
          from_member_id?: string
          handed_amount?: number
          handover_date?: string
          id?: string
          note?: string | null
          system_balance?: number
          to_member_id?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cash_handovers_from_member_id_fkey"
            columns: ["from_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_handovers_to_member_id_fkey"
            columns: ["to_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_handovers_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      cleaning_duties: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          cleaned_toilet_id: number | null
          completed_at: string | null
          completed_by: string | null
          created_at: string
          created_by: string | null
          done_on: string | null
          duty_date: string
          id: string
          is_makeup: boolean
          member_id: string
          note: string | null
          replaced_by_id: string | null
          status: Database["public"]["Enums"]["duty_status"]
          toilet_id: number
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          cleaned_toilet_id?: number | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          done_on?: string | null
          duty_date: string
          id?: string
          is_makeup?: boolean
          member_id: string
          note?: string | null
          replaced_by_id?: string | null
          status?: Database["public"]["Enums"]["duty_status"]
          toilet_id: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          cleaned_toilet_id?: number | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          done_on?: string | null
          duty_date?: string
          id?: string
          is_makeup?: boolean
          member_id?: string
          note?: string | null
          replaced_by_id?: string | null
          status?: Database["public"]["Enums"]["duty_status"]
          toilet_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "cleaning_duties_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cleaning_duties_cleaned_toilet_id_fkey"
            columns: ["cleaned_toilet_id"]
            isOneToOne: false
            referencedRelation: "toilets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cleaning_duties_completed_by_fkey"
            columns: ["completed_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cleaning_duties_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cleaning_duties_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cleaning_duties_replaced_by_id_fkey"
            columns: ["replaced_by_id"]
            isOneToOne: false
            referencedRelation: "cleaning_duties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cleaning_duties_toilet_id_fkey"
            columns: ["toilet_id"]
            isOneToOne: false
            referencedRelation: "toilets"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string | null
          handled: boolean
          id: string
          message: string
          name: string
          phone: string | null
        }
        Insert: {
          created_at?: string
          email?: string | null
          handled?: boolean
          id?: string
          message: string
          name: string
          phone?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          handled?: boolean
          id?: string
          message?: string
          name?: string
          phone?: string | null
        }
        Relationships: []
      }
      deposits: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          deposited_on: string
          id: string
          member_id: string
          method: Database["public"]["Enums"]["pay_method"]
          note: string | null
          period_id: string
          proof_path: string | null
          received_by: string | null
          rice_pots: number
          txn_ref: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        Insert: {
          amount?: number
          created_at?: string
          created_by?: string | null
          deposited_on?: string
          id?: string
          member_id: string
          method?: Database["public"]["Enums"]["pay_method"]
          note?: string | null
          period_id: string
          proof_path?: string | null
          received_by?: string | null
          rice_pots?: number
          txn_ref?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          deposited_on?: string
          id?: string
          member_id?: string
          method?: Database["public"]["Enums"]["pay_method"]
          note?: string | null
          period_id?: string
          proof_path?: string | null
          received_by?: string | null
          rice_pots?: number
          txn_ref?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deposits_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deposits_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deposits_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deposits_received_by_fkey"
            columns: ["received_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deposits_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      dev_fund_txns: {
        Row: {
          amount: number
          approved_by: string | null
          created_at: string
          description: string | null
          id: string
          kind: Database["public"]["Enums"]["fund_txn_kind"]
          member_id: string | null
          receipt_path: string | null
          recorded_by: string | null
          txn_date: string
          void_reason: string | null
          voided_at: string | null
        }
        Insert: {
          amount: number
          approved_by?: string | null
          created_at?: string
          description?: string | null
          id?: string
          kind: Database["public"]["Enums"]["fund_txn_kind"]
          member_id?: string | null
          receipt_path?: string | null
          recorded_by?: string | null
          txn_date?: string
          void_reason?: string | null
          voided_at?: string | null
        }
        Update: {
          amount?: number
          approved_by?: string | null
          created_at?: string
          description?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["fund_txn_kind"]
          member_id?: string | null
          receipt_path?: string | null
          recorded_by?: string | null
          txn_date?: string
          void_reason?: string | null
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dev_fund_txns_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dev_fund_txns_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dev_fund_txns_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      duty_makeup_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          duty_id: string
          id: string
          kind: string
          member_id: string
          missed_on: string
          note: string | null
          replacement_id: string | null
          requested_date: string | null
          status: string
          swap_duty_id: string | null
        }
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          duty_id: string
          id?: string
          kind: string
          member_id: string
          missed_on: string
          note?: string | null
          replacement_id?: string | null
          requested_date?: string | null
          status?: string
          swap_duty_id?: string | null
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          duty_id?: string
          id?: string
          kind?: string
          member_id?: string
          missed_on?: string
          note?: string | null
          replacement_id?: string | null
          requested_date?: string | null
          status?: string
          swap_duty_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "duty_makeup_requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duty_makeup_requests_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duty_makeup_requests_replacement_id_fkey"
            columns: ["replacement_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      email_outbox: {
        Row: {
          attempts: number
          body_html: string
          confirmed_at: string | null
          created_at: string
          error: string | null
          failed_at: string | null
          id: string
          kind: string
          member_id: string | null
          next_try_at: string
          ref: string
          request_id: number | null
          sent_at: string | null
          subject: string
          to_email: string
        }
        Insert: {
          attempts?: number
          body_html: string
          confirmed_at?: string | null
          created_at?: string
          error?: string | null
          failed_at?: string | null
          id?: string
          kind: string
          member_id?: string | null
          next_try_at?: string
          ref: string
          request_id?: number | null
          sent_at?: string | null
          subject: string
          to_email: string
        }
        Update: {
          attempts?: number
          body_html?: string
          confirmed_at?: string | null
          created_at?: string
          error?: string | null
          failed_at?: string | null
          id?: string
          kind?: string
          member_id?: string | null
          next_try_at?: string
          ref?: string
          request_id?: number | null
          sent_at?: string | null
          subject?: string
          to_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_outbox_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          created_by: string | null
          description: string | null
          event_date: string
          id: string
          is_public: boolean
          kind: string
          title: string
        }
        Insert: {
          created_by?: string | null
          description?: string | null
          event_date: string
          id?: string
          is_public?: boolean
          kind: string
          title: string
        }
        Update: {
          created_by?: string | null
          description?: string | null
          event_date?: string
          id?: string
          is_public?: boolean
          kind?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_categories: {
        Row: {
          code: string
          id: number
          is_active: boolean
          name_bn: string
          name_en: string
          sort_order: number
        }
        Insert: {
          code: string
          id?: number
          is_active?: boolean
          name_bn: string
          name_en: string
          sort_order?: number
        }
        Update: {
          code?: string
          id?: number
          is_active?: boolean
          name_bn?: string
          name_en?: string
          sort_order?: number
        }
        Relationships: []
      }
      feast_participants: {
        Row: {
          contribution: number
          feast_id: string
          guest_count: number
          member_id: string
        }
        Insert: {
          contribution?: number
          feast_id: string
          guest_count?: number
          member_id: string
        }
        Update: {
          contribution?: number
          feast_id?: string
          guest_count?: number
          member_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feast_participants_feast_id_fkey"
            columns: ["feast_id"]
            isOneToOne: false
            referencedRelation: "feasts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feast_participants_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      feasts: {
        Row: {
          album_id: string | null
          budget: number | null
          cost_policy: string
          created_at: string
          feast_date: string
          id: string
          market_day_id: string | null
          menu: string | null
          period_id: string | null
          title: string
        }
        Insert: {
          album_id?: string | null
          budget?: number | null
          cost_policy?: string
          created_at?: string
          feast_date: string
          id?: string
          market_day_id?: string | null
          menu?: string | null
          period_id?: string | null
          title: string
        }
        Update: {
          album_id?: string | null
          budget?: number | null
          cost_policy?: string
          created_at?: string
          feast_date?: string
          id?: string
          market_day_id?: string | null
          menu?: string | null
          period_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "feasts_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "gallery_albums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feasts_market_day_id_fkey"
            columns: ["market_day_id"]
            isOneToOne: false
            referencedRelation: "market_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feasts_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      fines: {
        Row: {
          amount: number
          created_at: string
          fine_date: string
          id: string
          imposed_by: string | null
          member_id: string
          period_id: string
          reason: string
          ref_date: string | null
          rule_code: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          fine_date?: string
          id?: string
          imposed_by?: string | null
          member_id: string
          period_id: string
          reason: string
          ref_date?: string | null
          rule_code?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          fine_date?: string
          id?: string
          imposed_by?: string | null
          member_id?: string
          period_id?: string
          reason?: string
          ref_date?: string | null
          rule_code?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fines_imposed_by_fkey"
            columns: ["imposed_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fines_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fines_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fines_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      gallery_albums: {
        Row: {
          category: string
          cover_path: string | null
          created_at: string
          created_by: string | null
          description: string | null
          event_date: string | null
          id: string
          is_public: boolean
          title: string
        }
        Insert: {
          category: string
          cover_path?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_date?: string | null
          id?: string
          is_public?: boolean
          title: string
        }
        Update: {
          category?: string
          cover_path?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_date?: string | null
          id?: string
          is_public?: boolean
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "gallery_albums_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      gallery_media: {
        Row: {
          album_id: string
          caption: string | null
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["media_kind"]
          path: string
          sort_order: number
          uploaded_by: string | null
        }
        Insert: {
          album_id: string
          caption?: string | null
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["media_kind"]
          path: string
          sort_order?: number
          uploaded_by?: string | null
        }
        Update: {
          album_id?: string
          caption?: string | null
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["media_kind"]
          path?: string
          sort_order?: number
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gallery_media_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "gallery_albums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gallery_media_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      grocery_items: {
        Row: {
          est_price: number | null
          id: number
          is_active: boolean
          name_bn: string
          name_en: string | null
          sort_order: number
          unit: string | null
        }
        Insert: {
          est_price?: number | null
          id?: number
          is_active?: boolean
          name_bn: string
          name_en?: string | null
          sort_order?: number
          unit?: string | null
        }
        Update: {
          est_price?: number | null
          id?: number
          is_active?: boolean
          name_bn?: string
          name_en?: string | null
          sort_order?: number
          unit?: string | null
        }
        Relationships: []
      }
      guest_meals: {
        Row: {
          count: number
          created_at: string
          created_by: string | null
          guest_name: string | null
          host_member_id: string
          id: string
          meal_date: string
          period_id: string
          slot: string
        }
        Insert: {
          count: number
          created_at?: string
          created_by?: string | null
          guest_name?: string | null
          host_member_id: string
          id?: string
          meal_date: string
          period_id: string
          slot: string
        }
        Update: {
          count?: number
          created_at?: string
          created_by?: string | null
          guest_name?: string | null
          host_member_id?: string
          id?: string
          meal_date?: string
          period_id?: string
          slot?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_meals_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_meals_host_member_id_fkey"
            columns: ["host_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_meals_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          generated_at: string
          generated_by: string | null
          id: string
          invoice_no: string
          member_id: string
          pdf_path: string | null
          period_id: string
          revision_reason: string | null
          statement_id: string
          supersedes_id: string | null
          version: number
        }
        Insert: {
          generated_at?: string
          generated_by?: string | null
          id?: string
          invoice_no: string
          member_id: string
          pdf_path?: string | null
          period_id: string
          revision_reason?: string | null
          statement_id: string
          supersedes_id?: string | null
          version: number
        }
        Update: {
          generated_at?: string
          generated_by?: string | null
          id?: string
          invoice_no?: string
          member_id?: string
          pdf_path?: string | null
          period_id?: string
          revision_reason?: string | null
          statement_id?: string
          supersedes_id?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoices_generated_by_fkey"
            columns: ["generated_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_statement_id_fkey"
            columns: ["statement_id"]
            isOneToOne: true
            referencedRelation: "member_statements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      market_days: {
        Row: {
          actual_amount: number | null
          advance_amount: number | null
          approved_at: string | null
          approved_by: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          id: string
          is_feast: boolean
          lunch_meals: number | null
          market_date: string
          night_meals: number | null
          note: string | null
          paid_by: string | null
          period_id: string
          receipt_paths: string[]
          return_amount: number | null
          status: Database["public"]["Enums"]["market_status"]
        }
        Insert: {
          actual_amount?: number | null
          advance_amount?: number | null
          approved_at?: string | null
          approved_by?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          is_feast?: boolean
          lunch_meals?: number | null
          market_date: string
          night_meals?: number | null
          note?: string | null
          paid_by?: string | null
          period_id: string
          receipt_paths?: string[]
          return_amount?: number | null
          status?: Database["public"]["Enums"]["market_status"]
        }
        Update: {
          actual_amount?: number | null
          advance_amount?: number | null
          approved_at?: string | null
          approved_by?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          is_feast?: boolean
          lunch_meals?: number | null
          market_date?: string
          night_meals?: number | null
          note?: string | null
          paid_by?: string | null
          period_id?: string
          receipt_paths?: string[]
          return_amount?: number | null
          status?: Database["public"]["Enums"]["market_status"]
        }
        Relationships: [
          {
            foreignKeyName: "market_days_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_days_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_days_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_days_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_days_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      market_items: {
        Row: {
          amount: number | null
          custom_name: string | null
          grocery_item_id: number | null
          id: string
          market_day_id: string
          planned_amount: number | null
          planned_qty: number | null
          qty: number | null
          unit: string | null
        }
        Insert: {
          amount?: number | null
          custom_name?: string | null
          grocery_item_id?: number | null
          id?: string
          market_day_id: string
          planned_amount?: number | null
          planned_qty?: number | null
          qty?: number | null
          unit?: string | null
        }
        Update: {
          amount?: number | null
          custom_name?: string | null
          grocery_item_id?: number | null
          id?: string
          market_day_id?: string
          planned_amount?: number | null
          planned_qty?: number | null
          qty?: number | null
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "market_items_grocery_item_id_fkey"
            columns: ["grocery_item_id"]
            isOneToOne: false
            referencedRelation: "grocery_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_items_market_day_id_fkey"
            columns: ["market_day_id"]
            isOneToOne: false
            referencedRelation: "market_days"
            referencedColumns: ["id"]
          },
        ]
      }
      market_shoppers: {
        Row: {
          created_at: string
          id: string
          market_day_id: string
          member_id: string
          note: string | null
          replaced_by_id: string | null
          status: Database["public"]["Enums"]["duty_status"]
        }
        Insert: {
          created_at?: string
          id?: string
          market_day_id: string
          member_id: string
          note?: string | null
          replaced_by_id?: string | null
          status?: Database["public"]["Enums"]["duty_status"]
        }
        Update: {
          created_at?: string
          id?: string
          market_day_id?: string
          member_id?: string
          note?: string | null
          replaced_by_id?: string | null
          status?: Database["public"]["Enums"]["duty_status"]
        }
        Relationships: [
          {
            foreignKeyName: "market_shoppers_market_day_id_fkey"
            columns: ["market_day_id"]
            isOneToOne: false
            referencedRelation: "market_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_shoppers_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_shoppers_replaced_by_id_fkey"
            columns: ["replaced_by_id"]
            isOneToOne: false
            referencedRelation: "market_shoppers"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_adjustments: {
        Row: {
          guest_meals: number
          member_id: string
          own_meals: number
          period_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          guest_meals?: number
          member_id: string
          own_meals?: number
          period_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          guest_meals?: number
          member_id?: string
          own_meals?: number
          period_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meal_adjustments_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_adjustments_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_adjustments_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_entries: {
        Row: {
          lunch: number
          meal_date: string
          member_id: string
          night: number
          period_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          lunch?: number
          meal_date: string
          member_id: string
          night?: number
          period_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          lunch?: number
          meal_date?: string
          member_id?: string
          night?: number
          period_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meal_entries_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_entries_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_entries_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_hold_overrides: {
        Row: {
          allow_meal: boolean
          allow_rice: boolean
          member_id: string
          period_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          allow_meal?: boolean
          allow_rice?: boolean
          member_id: string
          period_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          allow_meal?: boolean
          allow_rice?: boolean
          member_id?: string
          period_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meal_hold_overrides_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_hold_overrides_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_hold_overrides_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_charges: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          kind: Database["public"]["Enums"]["charge_kind"]
          member_id: string
          period_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          kind: Database["public"]["Enums"]["charge_kind"]
          member_id: string
          period_id: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["charge_kind"]
          member_id?: string
          period_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_charges_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_charges_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_charges_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_charges_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_link_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          email: string | null
          id: string
          member_id: string
          note: string | null
          requested_role: string | null
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          email?: string | null
          id?: string
          member_id: string
          note?: string | null
          requested_role?: string | null
          status?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          email?: string | null
          id?: string
          member_id?: string
          note?: string | null
          requested_role?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_link_requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_link_requests_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_private: {
        Row: {
          guardian_name: string | null
          guardian_phone: string | null
          home_address: string | null
          member_id: string
          nid_number: string | null
          nid_photo_path: string | null
          updated_at: string
        }
        Insert: {
          guardian_name?: string | null
          guardian_phone?: string | null
          home_address?: string | null
          member_id: string
          nid_number?: string | null
          nid_photo_path?: string | null
          updated_at?: string
        }
        Update: {
          guardian_name?: string | null
          guardian_phone?: string | null
          home_address?: string | null
          member_id?: string
          nid_number?: string | null
          nid_photo_path?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_private_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_statements: {
        Row: {
          adjustments: number
          billable_meals: number
          closing_balance: number
          deposits: number
          extra_share: number
          fines: number
          guest_cost: number
          guest_meals: number
          id: string
          is_current: boolean
          meal_cost: number
          meal_rate: number
          member_id: string
          opening_balance: number
          other_charges: number
          own_meals: number
          period_id: string
          rice_closing: number
          rice_deposit: number
          rice_opening: number
          rice_used: number
          room_rent: number
          snapshot_id: string
          total_cost: number
          version: number
        }
        Insert: {
          adjustments: number
          billable_meals: number
          closing_balance: number
          deposits: number
          extra_share: number
          fines: number
          guest_cost: number
          guest_meals: number
          id?: string
          is_current?: boolean
          meal_cost: number
          meal_rate: number
          member_id: string
          opening_balance: number
          other_charges: number
          own_meals: number
          period_id: string
          rice_closing: number
          rice_deposit: number
          rice_opening: number
          rice_used: number
          room_rent: number
          snapshot_id: string
          total_cost: number
          version: number
        }
        Update: {
          adjustments?: number
          billable_meals?: number
          closing_balance?: number
          deposits?: number
          extra_share?: number
          fines?: number
          guest_cost?: number
          guest_meals?: number
          id?: string
          is_current?: boolean
          meal_cost?: number
          meal_rate?: number
          member_id?: string
          opening_balance?: number
          other_charges?: number
          own_meals?: number
          period_id?: string
          rice_closing?: number
          rice_deposit?: number
          rice_opening?: number
          rice_used?: number
          room_rent?: number
          snapshot_id?: string
          total_cost?: number
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "member_statements_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_statements_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_statements_snapshot_id_fkey"
            columns: ["snapshot_id"]
            isOneToOne: false
            referencedRelation: "period_snapshots"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          bio: string | null
          blood_group: string | null
          created_at: string
          display_order: number
          education: string | null
          email: string | null
          full_name: string
          full_name_bn: string | null
          home_address: string | null
          id: string
          institution: string | null
          joined_on: string
          left_on: string | null
          member_type: Database["public"]["Enums"]["member_type"]
          phone: string | null
          photo_path: string | null
          rent_amount: number | null
          rent_mode: string
          rice_lunch_pots: number
          rice_night_pots: number
          show_contact_public: boolean
          socials: Json
          status: Database["public"]["Enums"]["member_status"]
          updated_at: string
          user_id: string | null
          whatsapp: string | null
        }
        Insert: {
          bio?: string | null
          blood_group?: string | null
          created_at?: string
          display_order?: number
          education?: string | null
          email?: string | null
          full_name: string
          full_name_bn?: string | null
          home_address?: string | null
          id?: string
          institution?: string | null
          joined_on?: string
          left_on?: string | null
          member_type?: Database["public"]["Enums"]["member_type"]
          phone?: string | null
          photo_path?: string | null
          rent_amount?: number | null
          rent_mode?: string
          rice_lunch_pots?: number
          rice_night_pots?: number
          show_contact_public?: boolean
          socials?: Json
          status?: Database["public"]["Enums"]["member_status"]
          updated_at?: string
          user_id?: string | null
          whatsapp?: string | null
        }
        Update: {
          bio?: string | null
          blood_group?: string | null
          created_at?: string
          display_order?: number
          education?: string | null
          email?: string | null
          full_name?: string
          full_name_bn?: string | null
          home_address?: string | null
          id?: string
          institution?: string | null
          joined_on?: string
          left_on?: string | null
          member_type?: Database["public"]["Enums"]["member_type"]
          phone?: string | null
          photo_path?: string | null
          rent_amount?: number | null
          rent_mode?: string
          rice_lunch_pots?: number
          rice_night_pots?: number
          show_contact_public?: boolean
          socials?: Json
          status?: Database["public"]["Enums"]["member_status"]
          updated_at?: string
          user_id?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      membership_applications: {
        Row: {
          admin_note: string | null
          created_at: string
          email: string | null
          full_name: string
          home_address: string | null
          id: string
          intended_join: string | null
          message: string | null
          phone: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["application_status"]
          whatsapp: string | null
        }
        Insert: {
          admin_note?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          home_address?: string | null
          id?: string
          intended_join?: string | null
          message?: string | null
          phone: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          whatsapp?: string | null
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          home_address?: string | null
          id?: string
          intended_join?: string | null
          message?: string | null
          phone?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "membership_applications_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_template_items: {
        Row: {
          amount: number
          day_no: number
          grocery_item_id: number
          id: number
          qty: number | null
          slot: string
          sort_order: number
          unit: string | null
        }
        Insert: {
          amount?: number
          day_no: number
          grocery_item_id: number
          id?: number
          qty?: number | null
          slot: string
          sort_order?: number
          unit?: string | null
        }
        Update: {
          amount?: number
          day_no?: number
          grocery_item_id?: number
          id?: number
          qty?: number | null
          slot?: string
          sort_order?: number
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "menu_template_items_grocery_item_id_fkey"
            columns: ["grocery_item_id"]
            isOneToOne: false
            referencedRelation: "grocery_items"
            referencedColumns: ["id"]
          },
        ]
      }
      mess_contacts: {
        Row: {
          address: string | null
          created_at: string
          id: string
          kind: string
          name: string
          note: string | null
          phone: string | null
          photo_path: string | null
          show_phone: boolean
          since: string | null
          sort_order: number
          title_bn: string | null
        }
        Insert: {
          address?: string | null
          created_at?: string
          id?: string
          kind: string
          name: string
          note?: string | null
          phone?: string | null
          photo_path?: string | null
          show_phone?: boolean
          since?: string | null
          sort_order?: number
          title_bn?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          id?: string
          kind?: string
          name?: string
          note?: string | null
          phone?: string | null
          photo_path?: string | null
          show_phone?: boolean
          since?: string | null
          sort_order?: number
          title_bn?: string | null
        }
        Relationships: []
      }
      mess_rules: {
        Row: {
          id: string
          is_active: boolean
          sort_order: number
          text_bn: string
          text_en: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          id?: string
          is_active?: boolean
          sort_order: number
          text_bn: string
          text_en?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: string
          is_active?: boolean
          sort_order?: number
          text_bn?: string
          text_en?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mess_rules_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      mess_settings: {
        Row: {
          address_bn: string
          auto_deposit_fines: boolean
          contact_numbers: Json
          deposit_due_amount_1: number
          deposit_due_amount_2: number
          deposit_due_day_1: number
          deposit_due_day_2: number
          development_fee: number
          feast_day_of_month: number
          fine_after_20th: number
          fine_late_deposit: number
          fine_late_rent: number
          fine_missed_cleaning: number
          fine_missed_market: number
          fine_missed_meeting: number
          fixed_meal_day: number
          guest_meal_surcharge: number
          hero_image_path: string | null
          id: number
          location_text: string | null
          logo_path: string | null
          manager_edit_window_months: number
          map_url: string | null
          meeting_days_before_end: number
          min_billable_meals: number
          min_stay_months: number
          money_owed_limit: number
          name_bn: string
          name_en: string
          phone: string | null
          receipt_required: boolean
          rent_due_day: number
          rent_fine_auto: boolean
          rent_tracking_from: string
          rice_owed_limit: number
          room_rent_enabled: boolean
          show_allah_names: boolean
          slot_meal_value: number
          updated_at: string
          use_bangla_digits: boolean
        }
        Insert: {
          address_bn?: string
          auto_deposit_fines?: boolean
          contact_numbers?: Json
          deposit_due_amount_1?: number
          deposit_due_amount_2?: number
          deposit_due_day_1?: number
          deposit_due_day_2?: number
          development_fee?: number
          feast_day_of_month?: number
          fine_after_20th?: number
          fine_late_deposit?: number
          fine_late_rent?: number
          fine_missed_cleaning?: number
          fine_missed_market?: number
          fine_missed_meeting?: number
          fixed_meal_day?: number
          guest_meal_surcharge?: number
          hero_image_path?: string | null
          id?: number
          location_text?: string | null
          logo_path?: string | null
          manager_edit_window_months?: number
          map_url?: string | null
          meeting_days_before_end?: number
          min_billable_meals?: number
          min_stay_months?: number
          money_owed_limit?: number
          name_bn?: string
          name_en?: string
          phone?: string | null
          receipt_required?: boolean
          rent_due_day?: number
          rent_fine_auto?: boolean
          rent_tracking_from?: string
          rice_owed_limit?: number
          room_rent_enabled?: boolean
          show_allah_names?: boolean
          slot_meal_value?: number
          updated_at?: string
          use_bangla_digits?: boolean
        }
        Update: {
          address_bn?: string
          auto_deposit_fines?: boolean
          contact_numbers?: Json
          deposit_due_amount_1?: number
          deposit_due_amount_2?: number
          deposit_due_day_1?: number
          deposit_due_day_2?: number
          development_fee?: number
          feast_day_of_month?: number
          fine_after_20th?: number
          fine_late_deposit?: number
          fine_late_rent?: number
          fine_missed_cleaning?: number
          fine_missed_market?: number
          fine_missed_meeting?: number
          fixed_meal_day?: number
          guest_meal_surcharge?: number
          hero_image_path?: string | null
          id?: number
          location_text?: string | null
          logo_path?: string | null
          manager_edit_window_months?: number
          map_url?: string | null
          meeting_days_before_end?: number
          min_billable_meals?: number
          min_stay_months?: number
          money_owed_limit?: number
          name_bn?: string
          name_en?: string
          phone?: string | null
          receipt_required?: boolean
          rent_due_day?: number
          rent_fine_auto?: boolean
          rent_tracking_from?: string
          rice_owed_limit?: number
          room_rent_enabled?: boolean
          show_allah_names?: boolean
          slot_meal_value?: number
          updated_at?: string
          use_bangla_digits?: boolean
        }
        Relationships: []
      }
      notices: {
        Row: {
          body: string | null
          created_at: string
          expires_at: string | null
          id: string
          is_public: boolean
          priority: Database["public"]["Enums"]["notice_priority"]
          published_by: string | null
          show_in_ticker: boolean
          starts_at: string
          title_bn: string
          title_en: string | null
        }
        Insert: {
          body?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          is_public?: boolean
          priority?: Database["public"]["Enums"]["notice_priority"]
          published_by?: string | null
          show_in_ticker?: boolean
          starts_at?: string
          title_bn: string
          title_en?: string | null
        }
        Update: {
          body?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          is_public?: boolean
          priority?: Database["public"]["Enums"]["notice_priority"]
          published_by?: string | null
          show_in_ticker?: boolean
          starts_at?: string
          title_bn?: string
          title_en?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notices_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          emailed_at: string | null
          id: string
          kind: string
          link: string | null
          member_id: string
          read_at: string | null
          title: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          emailed_at?: string | null
          id?: string
          kind: string
          link?: string | null
          member_id: string
          read_at?: string | null
          title: string
        }
        Update: {
          body?: string | null
          created_at?: string
          emailed_at?: string | null
          id?: string
          kind?: string
          link?: string | null
          member_id?: string
          read_at?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      opening_balances: {
        Row: {
          amount: number
          member_id: string
          note: string | null
          period_id: string
          rice_pots: number
        }
        Insert: {
          amount?: number
          member_id: string
          note?: string | null
          period_id: string
          rice_pots?: number
        }
        Update: {
          amount?: number
          member_id?: string
          note?: string | null
          period_id?: string
          rice_pots?: number
        }
        Relationships: [
          {
            foreignKeyName: "opening_balances_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opening_balances_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      period_snapshots: {
        Row: {
          extra_per_member: number
          generated_at: string
          generated_by: string | null
          id: string
          is_current: boolean
          meal_rate: number
          member_count: number
          period_id: string
          reason: string | null
          rice_per_count: number
          rules: Json
          total_extra: number
          total_market: number
          total_meals: number
          version: number
        }
        Insert: {
          extra_per_member: number
          generated_at?: string
          generated_by?: string | null
          id?: string
          is_current?: boolean
          meal_rate: number
          member_count: number
          period_id: string
          reason?: string | null
          rice_per_count: number
          rules: Json
          total_extra: number
          total_market: number
          total_meals: number
          version: number
        }
        Update: {
          extra_per_member?: number
          generated_at?: string
          generated_by?: string | null
          id?: string
          is_current?: boolean
          meal_rate?: number
          member_count?: number
          period_id?: string
          reason?: string | null
          rice_per_count?: number
          rules?: Json
          total_extra?: number
          total_market?: number
          total_meals?: number
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "period_snapshots_generated_by_fkey"
            columns: ["generated_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "period_snapshots_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      rent_payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          member_id: string
          month: number
          note: string | null
          paid_on: string
          recorded_by: string | null
          status: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
          year: number
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          member_id: string
          month: number
          note?: string | null
          paid_on?: string
          recorded_by?: string | null
          status?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
          year: number
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          member_id?: string
          month?: number
          note?: string | null
          paid_on?: string
          recorded_by?: string | null
          status?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "rent_payments_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rent_payments_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rent_payments_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      rice_entries: {
        Row: {
          count: number
          entry_date: string
          lunch_pots: number | null
          member_id: string
          night_pots: number | null
          period_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          count: number
          entry_date: string
          lunch_pots?: number | null
          member_id: string
          night_pots?: number | null
          period_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          count?: number
          entry_date?: string
          lunch_pots?: number | null
          member_id?: string
          night_pots?: number | null
          period_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rice_entries_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rice_entries_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rice_entries_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      rice_overrides: {
        Row: {
          deposit_pots: number | null
          member_id: string
          note: string | null
          opening_pots: number | null
          period_id: string
          updated_at: string
          updated_by: string | null
          used_pots: number | null
        }
        Insert: {
          deposit_pots?: number | null
          member_id: string
          note?: string | null
          opening_pots?: number | null
          period_id: string
          updated_at?: string
          updated_by?: string | null
          used_pots?: number | null
        }
        Update: {
          deposit_pots?: number | null
          member_id?: string
          note?: string | null
          opening_pots?: number | null
          period_id?: string
          updated_at?: string
          updated_by?: string | null
          used_pots?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "rice_overrides_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rice_overrides_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rice_overrides_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      role_assignments: {
        Row: {
          created_at: string
          ends_on: string | null
          id: string
          member_id: string
          note: string | null
          role: string
          starts_on: string
        }
        Insert: {
          created_at?: string
          ends_on?: string | null
          id?: string
          member_id: string
          note?: string | null
          role: string
          starts_on?: string
        }
        Update: {
          created_at?: string
          ends_on?: string | null
          id?: string
          member_id?: string
          note?: string | null
          role?: string
          starts_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_assignments_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      role_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          member_id: string
          note: string | null
          role: string
          status: string
        }
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          member_id: string
          note?: string | null
          role: string
          status?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          member_id?: string
          note?: string | null
          role?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_requests_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      room_assignments: {
        Row: {
          from_date: string
          id: string
          member_id: string
          room_id: string
          to_date: string | null
        }
        Insert: {
          from_date: string
          id?: string
          member_id: string
          room_id: string
          to_date?: string | null
        }
        Update: {
          from_date?: string
          id?: string
          member_id?: string
          room_id?: string
          to_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "room_assignments_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_assignments_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      room_rent_rates: {
        Row: {
          created_at: string
          created_by: string | null
          effective_from: string
          monthly_rent: number
          room_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          effective_from: string
          monthly_rent: number
          room_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          effective_from?: string
          monthly_rent?: number
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_rent_rates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_rent_rates_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          capacity: number
          id: string
          is_active: boolean
          notes: string | null
          room_no: string
        }
        Insert: {
          capacity: number
          id?: string
          is_active?: boolean
          notes?: string | null
          room_no: string
        }
        Update: {
          capacity?: number
          id?: string
          is_active?: boolean
          notes?: string | null
          room_no?: string
        }
        Relationships: []
      }
      shared_expenses: {
        Row: {
          amount: number
          bill_image_path: string | null
          category_id: number
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          expense_date: string
          id: string
          paid_by: string | null
          paid_on: string | null
          period_id: string
          status: Database["public"]["Enums"]["bill_status"]
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        Insert: {
          amount: number
          bill_image_path?: string | null
          category_id: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          expense_date?: string
          id?: string
          paid_by?: string | null
          paid_on?: string | null
          period_id: string
          status?: Database["public"]["Enums"]["bill_status"]
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          bill_image_path?: string | null
          category_id?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          expense_date?: string
          id?: string
          paid_by?: string | null
          paid_on?: string | null
          period_id?: string
          status?: Database["public"]["Enums"]["bill_status"]
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shared_expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "expense_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_expenses_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_expenses_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_expenses_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      site_pages: {
        Row: {
          content_md: string
          slug: string
          title_bn: string
          title_en: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          content_md?: string
          slug: string
          title_bn: string
          title_en?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          content_md?: string
          slug?: string
          title_bn?: string
          title_en?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "site_pages_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      toilets: {
        Row: {
          code: string
          id: number
          is_active: boolean
          name_bn: string
        }
        Insert: {
          code: string
          id?: number
          is_active?: boolean
          name_bn: string
        }
        Update: {
          code?: string
          id?: number
          is_active?: boolean
          name_bn?: string
        }
        Relationships: []
      }
      weekly_menu: {
        Row: {
          dishes: string
          slot: string
          updated_at: string
          updated_by: string | null
          weekday: number
        }
        Insert: {
          dishes: string
          slot: string
          updated_at?: string
          updated_by?: string | null
          weekday: number
        }
        Update: {
          dishes?: string
          slot?: string
          updated_at?: string
          updated_by?: string | null
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "weekly_menu_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      activity_log: {
        Args: { p_before?: number; p_limit?: number; p_table?: string }
        Returns: {
          action: string
          actor: string
          id: number
          new_data: Json
          occurred_at: string
          old_data: Json
          reason: string
          row_id: string
          table_name: string
        }[]
      }
      admin_account_guard: { Args: { p_user: string }; Returns: undefined }
      admin_delete_account: { Args: { p_user: string }; Returns: undefined }
      admin_list_accounts: {
        Args: never
        Returns: {
          created_at: string
          email: string
          is_me: boolean
          last_sign_in_at: string
          member_id: string
          member_name: string
          pending_member: string
          provider: string
          user_id: string
        }[]
      }
      admin_unlink_account: { Args: { p_user: string }; Returns: undefined }
      assign_role: {
        Args: {
          p_from?: string
          p_member: string
          p_note?: string
          p_role: string
        }
        Returns: undefined
      }
      auto_impose_deposit_fines: { Args: never; Returns: number }
      can_approve_members: { Args: never; Returns: boolean }
      can_edit_period: { Args: { p_period: string }; Returns: boolean }
      can_manage_bills: { Args: never; Returns: boolean }
      cancel_role_request: { Args: { p_request: string }; Returns: undefined }
      check_email_results: { Args: never; Returns: undefined }
      close_period: {
        Args: { p_period: string; p_reason?: string }
        Returns: number
      }
      complete_market_day: {
        Args: { p_actual: number; p_day: string; p_receipts?: string[] }
        Returns: undefined
      }
      compute_period: {
        Args: { p_period: string }
        Returns: {
          adjustments: number
          billable_meals: number
          closing_balance: number
          deposits: number
          extra_per_member: number
          extra_share: number
          fines: number
          full_name: string
          guest_cost: number
          guest_meals: number
          meal_cost: number
          meal_rate: number
          member_count: number
          member_id: string
          opening_balance: number
          other_charges: number
          own_meals: number
          rice_closing: number
          rice_deposit: number
          rice_opening: number
          rice_per_count: number
          rice_used: number
          room_rent: number
          total_cost: number
          total_extra: number
          total_market: number
          total_meals: number
        }[]
      }
      current_member_id: { Args: never; Returns: string }
      decide_cleaning: {
        Args: { p_approve: boolean; p_duty: string }
        Returns: undefined
      }
      decide_duty_makeup: {
        Args: { p_approve: boolean; p_request: string }
        Returns: undefined
      }
      decide_duty_makeup_note: {
        Args: { p_approve: boolean; p_note?: string; p_request: string }
        Returns: undefined
      }
      decide_member_link: {
        Args: { p_approve: boolean; p_request: string }
        Returns: undefined
      }
      decide_role_request: {
        Args: { p_approve: boolean; p_from?: string; p_request: string }
        Returns: undefined
      }
      dev_fund_summary: {
        Args: never
        Returns: {
          balance: number
          income: number
          spent: number
        }[]
      }
      email_html: {
        Args: {
          p_body: string
          p_button_label?: string
          p_button_path?: string
          p_title: string
        }
        Returns: string
      }
      email_log: {
        Args: { p_limit?: number }
        Returns: {
          attempts: number
          created_at: string
          error: string
          id: string
          kind: string
          state: string
          subject: string
          to_email: string
        }[]
      }
      email_status: {
        Args: never
        Returns: {
          configured: boolean
          email_from: string
          failed_7d: number
          key_hint: string
          queued: number
          sent_7d: number
          site_url: string
        }[]
      }
      fill_market_from_menu: { Args: { p_day: string }; Returns: number }
      fill_period_markets: { Args: { p_period: string }; Returns: number }
      free_stale_member_email: {
        Args: { p_email: string; p_keep: string }
        Returns: undefined
      }
      generate_cleaning_schedule: {
        Args: { p_first_date: string; p_weeks?: number }
        Returns: number
      }
      generate_market_schedule: {
        Args: {
          p_every?: number
          p_from: string
          p_per_day?: number
          p_period: string
        }
        Returns: number
      }
      has_role: { Args: { p_role: string }; Returns: boolean }
      impose_rent_fine: { Args: { p_member: string }; Returns: undefined }
      impose_rule_fine: {
        Args: {
          p_member: string
          p_period: string
          p_ref_date: string
          p_rule: string
        }
        Returns: string
      }
      is_admin: { Args: never; Returns: boolean }
      is_meal_manager_now: { Args: never; Returns: boolean }
      is_staff: { Args: never; Returns: boolean }
      is_top: { Args: never; Returns: boolean }
      link_member_by_email: { Args: never; Returns: string }
      mark_cleaning_done: { Args: { p_duty: string }; Returns: undefined }
      mark_missed_duties: { Args: never; Returns: number }
      mark_rent_paid: {
        Args: { p_id: string; p_paid_on?: string }
        Returns: undefined
      }
      market_day_span: {
        Args: { p_day: string }
        Returns: {
          d: string
        }[]
      }
      meal_manager_suggestions: {
        Args: { p_month: number; p_year: number }
        Returns: {
          full_name: string
          last_managed: string
          member_id: string
          reason_bn: string
        }[]
      }
      meal_stop_list: {
        Args: { p_period: string }
        Returns: {
          balance: number
          full_name: string
          member_id: string
        }[]
      }
      member_approvers: { Args: never; Returns: string[] }
      member_delete: { Args: { p_member: string }; Returns: undefined }
      member_directory: {
        Args: never
        Returns: {
          bio: string
          blood_group: string
          current_roles: string[]
          display_order: number
          education: string
          email: string
          full_name: string
          home_address: string
          id: string
          institution: string
          is_admin: boolean
          is_current_meal_manager: boolean
          joined_on: string
          left_on: string
          member_type: Database["public"]["Enums"]["member_type"]
          phone: string
          photo_path: string
          socials: Json
          status: Database["public"]["Enums"]["member_status"]
          whatsapp: string
        }[]
      }
      member_email: { Args: { p_member: string }; Returns: string }
      member_flags: {
        Args: never
        Returns: {
          cleaning_due: number
          member_id: string
          rent_due: boolean
        }[]
      }
      member_holds: {
        Args: { p_period: string }
        Returns: {
          allow_meal: boolean
          allow_rice: boolean
          full_name: string
          meal_held: boolean
          member_id: string
          money_due: number
          rice_due: number
          rice_held: boolean
        }[]
      }
      member_leave: {
        Args: { p_left_on: string; p_member: string }
        Returns: number
      }
      member_rejoin: { Args: { p_member: string }; Returns: undefined }
      menu_day_for: { Args: { p_date: string }; Returns: number }
      menu_for_date: {
        Args: { p_date: string }
        Returns: {
          amount: number
          day_no: number
          grocery_item_id: number
          name: string
          qty: number
          slot: string
          unit: string
        }[]
      }
      min_stay_warning: {
        Args: { p_leave_on: string; p_member: string }
        Returns: string
      }
      my_roles: { Args: never; Returns: string[] }
      open_period: {
        Args: { p_meal_manager: string; p_month: number; p_year: number }
        Returns: string
      }
      period_close_checklist: {
        Args: { p_period: string }
        Returns: {
          code: string
          count: number
          message_bn: string
        }[]
      }
      period_meal_days: {
        Args: { p_period: string }
        Returns: {
          meal_days: number
          min_active: boolean
          min_meals: number
        }[]
      }
      public_cleaning_schedule: {
        Args: never
        Returns: {
          duty_date: string
          full_name: string
          status: Database["public"]["Enums"]["duty_status"]
          toilet: string
        }[]
      }
      public_electricity_bill: {
        Args: never
        Returns: {
          amount: number
          due_date: string
          expense_date: string
          paid_on: string
          status: Database["public"]["Enums"]["bill_status"]
        }[]
      }
      public_electricity_bills: {
        Args: never
        Returns: {
          amount: number
          bill_image_path: string
          description: string
          due_date: string
          expense_date: string
          id: string
          month: number
          paid_on: string
          status: Database["public"]["Enums"]["bill_status"]
          year: number
        }[]
      }
      public_gallery_albums: {
        Args: never
        Returns: {
          category: string
          cover_path: string
          description: string
          event_date: string
          id: string
          media_count: number
          title: string
        }[]
      }
      public_home_stats: {
        Args: never
        Returns: {
          active_members: number
          current_meal_rate: number
          month_market: number
          month_meals: number
          today_lunch: number
          today_night: number
          total_rooms: number
        }[]
      }
      public_manager_history: {
        Args: never
        Returns: {
          ends_on: string
          full_name: string
          is_current: boolean
          member_id: string
          photo_path: string
          role: string
          starts_on: string
        }[]
      }
      public_market_schedule: {
        Args: never
        Returns: {
          market_date: string
          shoppers: string[]
          status: Database["public"]["Enums"]["market_status"]
        }[]
      }
      public_member_cards: {
        Args: never
        Returns: {
          bio: string
          blood_group: string
          current_roles: string[]
          display_order: number
          education: string
          email: string
          full_name: string
          full_name_bn: string
          home_address: string
          id: string
          institution: string
          is_current_meal_manager: boolean
          joined_on: string
          left_on: string
          member_type: Database["public"]["Enums"]["member_type"]
          phone: string
          photo_path: string
          socials: Json
          status: Database["public"]["Enums"]["member_status"]
          whatsapp: string
        }[]
      }
      public_mess_contacts: {
        Args: never
        Returns: {
          address: string
          id: string
          kind: string
          name: string
          note: string
          phone: string
          photo_path: string
          since: string
          title_bn: string
        }[]
      }
      public_site_info: {
        Args: never
        Returns: {
          address_bn: string
          location_text: string
          logo_path: string
          map_url: string
          name_bn: string
          numbers: Json
          show_allah_names: boolean
        }[]
      }
      public_ticker: {
        Args: never
        Returns: {
          priority: Database["public"]["Enums"]["notice_priority"]
          starts_at: string
          title_bn: string
          title_en: string
        }[]
      }
      public_today_market: {
        Args: never
        Returns: {
          actual_amount: number
          market_date: string
          shoppers: string[]
          status: Database["public"]["Enums"]["market_status"]
        }[]
      }
      queue_duty_reminders: { Args: never; Returns: number }
      queue_email: {
        Args: {
          p_body: string
          p_button?: string
          p_kind: string
          p_member: string
          p_path?: string
          p_ref: string
          p_subject: string
        }
        Returns: undefined
      }
      record_rent_payment: {
        Args: {
          p_amount: number
          p_member: string
          p_month: number
          p_note: string
          p_paid_on: string
          p_status?: string
          p_year: number
        }
        Returns: string
      }
      reject_market_day: {
        Args: { p_day: string; p_reason?: string }
        Returns: undefined
      }
      rent_board: {
        Args: never
        Returns: {
          full_name: string
          is_paid: boolean
          rent_mode: string
        }[]
      }
      rent_daily: { Args: never; Returns: number }
      rent_month_board: {
        Args: { p_month: number; p_year: number }
        Returns: {
          arrears_months: number
          full_name: string
          has_due_entry: boolean
          is_paid: boolean
          member_id: string
          paid_on: string
          rent_mode: string
        }[]
      }
      rent_status: {
        Args: { p_today?: string }
        Returns: {
          arrears_amount: number
          arrears_months: number
          due_month: number
          due_on: string
          due_year: number
          fined: boolean
          full_name: string
          is_paid: boolean
          late: boolean
          member_id: string
          paid: number
          photo_path: string
          rent_amount: number
          rent_mode: string
        }[]
      }
      rent_status_all: {
        Args: { p_today?: string }
        Returns: {
          arrears_amount: number
          arrears_months: number
          due_month: number
          due_on: string
          due_year: number
          fined: boolean
          full_name: string
          is_paid: boolean
          late: boolean
          member_id: string
          paid: number
          photo_path: string
          rent_amount: number
          rent_mode: string
        }[]
      }
      reopen_period: {
        Args: { p_period: string; p_reason: string }
        Returns: undefined
      }
      report_cleaning_done: {
        Args: { p_done_on?: string; p_duty: string; p_toilet?: number }
        Returns: undefined
      }
      request_duty_makeup: {
        Args: {
          p_date: string
          p_duty: string
          p_kind: string
          p_note?: string
          p_replacement?: string
          p_swap?: string
        }
        Returns: string
      }
      request_member_link: {
        Args: { p_member: string; p_note?: string; p_role?: string }
        Returns: undefined
      }
      request_role: {
        Args: { p_note?: string; p_role: string }
        Returns: undefined
      }
      restore_market_day: { Args: { p_day: string }; Returns: undefined }
      rule_fine_candidates: {
        Args: { p_period: string }
        Returns: {
          amount: number
          full_name: string
          member_id: string
          reason_bn: string
          ref_date: string
          rule_code: string
        }[]
      }
      save_meal_day: { Args: { p_date: string; p_rows: Json }; Returns: number }
      send_pending_emails: { Args: { p_limit?: number }; Returns: number }
      send_test_email: { Args: { p_to: string }; Returns: undefined }
      set_bill_image: {
        Args: { p_expense: string; p_path: string }
        Returns: undefined
      }
      set_email_config: {
        Args: { p_api_key: string; p_from: string; p_site_url: string }
        Returns: undefined
      }
      set_fixed_meals: {
        Args: { p_meals: number; p_period: string }
        Returns: undefined
      }
      set_loader_names: { Args: { p_on: boolean }; Returns: undefined }
      set_meal_hold_override: {
        Args: {
          p_allow_meal: boolean
          p_allow_rice: boolean
          p_member: string
          p_period: string
        }
        Returns: undefined
      }
      set_meal_manager: {
        Args: { p_member: string; p_period: string }
        Returns: undefined
      }
      set_meal_totals: {
        Args: {
          p_guest_total: number
          p_member: string
          p_own_total: number
          p_period: string
        }
        Returns: undefined
      }
      set_member_rent: {
        Args: { p_amount: number; p_member: string; p_mode: string }
        Returns: undefined
      }
      set_my_photo: { Args: { p_path: string }; Returns: undefined }
      set_rice_pots: {
        Args: { p_lunch: number; p_member: string; p_night: number }
        Returns: undefined
      }
      set_site_logo: { Args: { p_path: string }; Returns: undefined }
      swappable_turns: {
        Args: { p_kind: string }
        Returns: {
          duty_id: string
          member_id: string
          on_date: string
        }[]
      }
      trash_market_day: { Args: { p_day: string }; Returns: undefined }
      unapprove_market_day: { Args: { p_day: string }; Returns: undefined }
      unlinked_members: {
        Args: never
        Returns: {
          full_name: string
          id: string
        }[]
      }
      update_my_profile: {
        Args: {
          p_bio: string
          p_blood_group: string
          p_education: string
          p_email: string
          p_home_address: string
          p_institution: string
          p_phone: string
          p_show_contact_public: boolean
          p_socials: Json
          p_whatsapp: string
        }
        Returns: undefined
      }
      update_rent_settings: {
        Args: {
          p_auto: boolean
          p_due_day: number
          p_fine: number
          p_from: string
        }
        Returns: undefined
      }
      update_site_info: {
        Args: {
          p_address: string
          p_location: string
          p_map_url: string
          p_numbers: Json
        }
        Returns: undefined
      }
      vault_put: {
        Args: { p_name: string; p_value: string }
        Returns: undefined
      }
      viewer_context: {
        Args: never
        Returns: {
          full_name: string
          member_id: string
          photo_path: string
          roles: string[]
        }[]
      }
      void_rent_payment: {
        Args: { p_id: string; p_reason: string }
        Returns: undefined
      }
    }
    Enums: {
      application_status: "new" | "contacted" | "approved" | "rejected"
      bill_status: "paid" | "unpaid"
      charge_kind: "room_rent" | "development_fee" | "other"
      duty_status: "assigned" | "done" | "missed" | "reassigned" | "cancelled"
      fund_txn_kind: "fee" | "contribution" | "expense" | "adjustment"
      market_status: "planned" | "done" | "approved" | "missed" | "cancelled"
      media_kind: "image" | "video"
      member_status: "active" | "past"
      member_type: "boarder" | "owner" | "cook" | "staff"
      notice_priority: "low" | "normal" | "high" | "urgent"
      pay_method: "cash" | "bkash" | "nagad" | "rocket" | "bank" | "other"
      period_status: "open" | "closed" | "reopened"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      application_status: ["new", "contacted", "approved", "rejected"],
      bill_status: ["paid", "unpaid"],
      charge_kind: ["room_rent", "development_fee", "other"],
      duty_status: ["assigned", "done", "missed", "reassigned", "cancelled"],
      fund_txn_kind: ["fee", "contribution", "expense", "adjustment"],
      market_status: ["planned", "done", "approved", "missed", "cancelled"],
      media_kind: ["image", "video"],
      member_status: ["active", "past"],
      member_type: ["boarder", "owner", "cook", "staff"],
      notice_priority: ["low", "normal", "high", "urgent"],
      pay_method: ["cash", "bkash", "nagad", "rocket", "bank", "other"],
      period_status: ["open", "closed", "reopened"],
    },
  },
} as const

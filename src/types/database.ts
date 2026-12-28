export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      admin_actions: {
        Row: {
          action: string;
          actor: string;
          admin_id: string | null;
          created_at: string;
          id: string;
          meta: Json | null;
          reason: string | null;
          target_id: string;
          target_type: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor?: string;
          admin_id?: string | null;
          created_at?: string;
          id?: string;
          meta?: Json | null;
          reason?: string | null;
          target_id: string;
          target_type: string;
        };
        Update: {
          action?: string;
          actor?: string;
          admin_id?: string | null;
          created_at?: string;
          id?: string;
          meta?: Json | null;
          reason?: string | null;
          target_id?: string;
          target_type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "admin_actions_admin_id_fkey";
            columns: ["admin_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      admin_notes: {
        Row: {
          admin_id: string | null;
          body: string;
          created_at: string;
          id: string;
          resolved_at: string | null;
          resolved_by: string | null;
          target_id: string;
          target_type: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          admin_id?: string | null;
          body: string;
          created_at?: string;
          id?: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
          target_id: string;
          target_type: string;
          updated_at?: string;
        };
        Update: {
          admin_id?: string | null;
          body?: string;
          created_at?: string;
          id?: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
          target_id?: string;
          target_type?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "admin_notes_admin_id_fkey";
            columns: ["admin_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "admin_notes_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      admin_settings: {
        Row: {
          key: string;
          updated_at: string;
          updated_by: string | null;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          key: string;
          updated_at?: string;
          updated_by?: string | null;
          value: NonNullable<Json>;
        };
        Update: {
          key?: string;
          updated_at?: string;
          updated_by?: string | null;
          value?: NonNullable<Json>;
        };
        Relationships: [];
      };
      application_result_emails: {
        Row: {
          application_id: string;
          result: string;
          sent_at: string;
        };
        ComputedFields: never;
        Insert: {
          application_id: string;
          result: string;
          sent_at?: string;
        };
        Update: {
          application_id?: string;
          result?: string;
          sent_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "application_result_emails_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
        ];
      };
      application_reviews: {
        Row: {
          application_id: string;
          note: string | null;
          seen_at: string | null;
          status: string;
          status_by: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          application_id: string;
          note?: string | null;
          seen_at?: string | null;
          status?: string;
          status_by?: string | null;
          updated_at?: string;
        };
        Update: {
          application_id?: string;
          note?: string | null;
          seen_at?: string | null;
          status?: string;
          status_by?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "application_reviews_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: true;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "application_reviews_status_by_fkey";
            columns: ["status_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      applications: {
        Row: {
          bid_amount: number | null;
          campaign_id: string;
          contact_revealed_at: string | null;
          created_at: string;
          creator_id: string;
          id: string;
          message: string | null;
          result: string | null;
          result_at: string | null;
          result_note: string | null;
          result_reason: string | null;
        };
        ComputedFields: never;
        Insert: {
          bid_amount?: number | null;
          campaign_id: string;
          contact_revealed_at?: string | null;
          created_at?: string;
          creator_id: string;
          id?: string;
          message?: string | null;
          result?: string | null;
          result_at?: string | null;
          result_note?: string | null;
          result_reason?: string | null;
        };
        Update: {
          bid_amount?: number | null;
          campaign_id?: string;
          contact_revealed_at?: string | null;
          created_at?: string;
          creator_id?: string;
          id?: string;
          message?: string | null;
          result?: string | null;
          result_at?: string | null;
          result_note?: string | null;
          result_reason?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "applications_campaign_id_fkey";
            columns: ["campaign_id"];
            isOneToOne: false;
            referencedRelation: "campaigns";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: false;
            referencedRelation: "creators";
            referencedColumns: ["id"];
          },
        ];
      };
      brand_contacts: {
        Row: {
          brand_id: string;
          email: string | null;
          instagram: string | null;
          phone: string | null;
        };
        ComputedFields: never;
        Insert: {
          brand_id: string;
          email?: string | null;
          instagram?: string | null;
          phone?: string | null;
        };
        Update: {
          brand_id?: string;
          email?: string | null;
          instagram?: string | null;
          phone?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "brand_contacts_brand_id_fkey";
            columns: ["brand_id"];
            isOneToOne: true;
            referencedRelation: "brands";
            referencedColumns: ["id"];
          },
        ];
      };
      brand_email_counts: {
        Row: {
          day: string;
          kind: string;
          profile_id: string;
          sent: number;
        };
        ComputedFields: never;
        Insert: {
          day: string;
          kind: string;
          profile_id: string;
          sent?: number;
        };
        Update: {
          day?: string;
          kind?: string;
          profile_id?: string;
          sent?: number;
        };
        Relationships: [
          {
            foreignKeyName: "brand_email_counts_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      brand_invites: {
        Row: {
          accepted_at: string | null;
          brand_id: string;
          created_at: string;
          email: string;
          expires_at: string;
          id: string;
          invited_by: string | null;
          revoked_at: string | null;
          role: string;
          token_hash: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          brand_id: string;
          created_at?: string;
          email: string;
          expires_at: string;
          id?: string;
          invited_by?: string | null;
          revoked_at?: string | null;
          role?: string;
          token_hash: string;
        };
        Update: {
          accepted_at?: string | null;
          brand_id?: string;
          created_at?: string;
          email?: string;
          expires_at?: string;
          id?: string;
          invited_by?: string | null;
          revoked_at?: string | null;
          role?: string;
          token_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: "brand_invites_brand_id_fkey";
            columns: ["brand_id"];
            isOneToOne: false;
            referencedRelation: "brands";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "brand_invites_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      brand_members: {
        Row: {
          brand_id: string;
          created_at: string;
          invited_by: string | null;
          profile_id: string;
          role: string;
        };
        ComputedFields: never;
        Insert: {
          brand_id: string;
          created_at?: string;
          invited_by?: string | null;
          profile_id: string;
          role?: string;
        };
        Update: {
          brand_id?: string;
          created_at?: string;
          invited_by?: string | null;
          profile_id?: string;
          role?: string;
        };
        Relationships: [
          {
            foreignKeyName: "brand_members_brand_id_fkey";
            columns: ["brand_id"];
            isOneToOne: false;
            referencedRelation: "brands";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "brand_members_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "brand_members_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      brand_notification_log: {
        Row: {
          campaign_id: string;
          day: string;
          kind: string;
          sent_at: string;
        };
        ComputedFields: never;
        Insert: {
          campaign_id: string;
          day: string;
          kind: string;
          sent_at?: string;
        };
        Update: {
          campaign_id?: string;
          day?: string;
          kind?: string;
          sent_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "brand_notification_log_campaign_id_fkey";
            columns: ["campaign_id"];
            isOneToOne: false;
            referencedRelation: "campaigns";
            referencedColumns: ["id"];
          },
        ];
      };
      brand_notification_prefs: {
        Row: {
          chat_messages: boolean;
          daily_summary: boolean;
          deadline_soon: boolean;
          email_token: string;
          new_application: boolean;
          new_application_mode: string;
          post_submitted: boolean;
          profile_id: string;
          team_joined: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          chat_messages?: boolean;
          daily_summary?: boolean;
          deadline_soon?: boolean;
          email_token?: string;
          new_application?: boolean;
          new_application_mode?: string;
          post_submitted?: boolean;
          profile_id: string;
          team_joined?: boolean;
          updated_at?: string;
        };
        Update: {
          chat_messages?: boolean;
          daily_summary?: boolean;
          deadline_soon?: boolean;
          email_token?: string;
          new_application?: boolean;
          new_application_mode?: string;
          post_submitted?: boolean;
          profile_id?: string;
          team_joined?: boolean;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "brand_notification_prefs_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      brands: {
        Row: {
          about: string | null;
          agreed_to_pay: boolean;
          agreed_to_pay_at: string | null;
          category: string;
          created_at: string;
          id: string;
          logo_url: string | null;
          name: string;
          profile_id: string;
          review_status: Database["public"]["Enums"]["review_status"];
          slug: string | null;
          updated_at: string;
          website: string | null;
        };
        ComputedFields: never;
        Insert: {
          about?: string | null;
          agreed_to_pay?: boolean;
          agreed_to_pay_at?: string | null;
          category: string;
          created_at?: string;
          id?: string;
          logo_url?: string | null;
          name: string;
          profile_id: string;
          review_status?: Database["public"]["Enums"]["review_status"];
          slug?: string | null;
          updated_at?: string;
          website?: string | null;
        };
        Update: {
          about?: string | null;
          agreed_to_pay?: boolean;
          agreed_to_pay_at?: string | null;
          category?: string;
          created_at?: string;
          id?: string;
          logo_url?: string | null;
          name?: string;
          profile_id?: string;
          review_status?: Database["public"]["Enums"]["review_status"];
          slug?: string | null;
          updated_at?: string;
          website?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "brands_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      campaign_daily_views: {
        Row: {
          campaign_id: string;
          day: string;
          views: number;
        };
        ComputedFields: never;
        Insert: {
          campaign_id: string;
          day: string;
          views?: number;
        };
        Update: {
          campaign_id?: string;
          day?: string;
          views?: number;
        };
        Relationships: [
          {
            foreignKeyName: "campaign_daily_views_campaign_id_fkey";
            columns: ["campaign_id"];
            isOneToOne: false;
            referencedRelation: "campaigns";
            referencedColumns: ["id"];
          },
        ];
      };
      campaigns: {
        Row: {
          archived_at: string | null;
          brand_id: string;
          category: string | null;
          city: string | null;
          collaboration_model: Database["public"]["Enums"]["collaboration_model"];
          compensation_details: string | null;
          compensation_type: Database["public"]["Enums"]["compensation_type"];
          compensation_value: number | null;
          created_at: string;
          creators_needed: number;
          currency: string;
          deadline: string | null;
          deliverables: NonNullable<Json>;
          description: string | null;
          gift_type: string;
          id: string;
          min_followers: number;
          network: Database["public"]["Enums"]["social_network"];
          published_at: string | null;
          requirements: string | null;
          slug: string | null;
          status: Database["public"]["Enums"]["campaign_status"];
          title: string | null;
          updated_at: string;
          usage_rights: string | null;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          brand_id: string;
          category?: string | null;
          city?: string | null;
          collaboration_model?: Database["public"]["Enums"]["collaboration_model"];
          compensation_details?: string | null;
          compensation_type: Database["public"]["Enums"]["compensation_type"];
          compensation_value?: number | null;
          created_at?: string;
          creators_needed?: number;
          currency?: string;
          deadline?: string | null;
          deliverables?: NonNullable<Json>;
          description?: string | null;
          gift_type?: string;
          id?: string;
          min_followers?: number;
          network: Database["public"]["Enums"]["social_network"];
          published_at?: string | null;
          requirements?: string | null;
          slug?: string | null;
          status?: Database["public"]["Enums"]["campaign_status"];
          title?: string | null;
          updated_at?: string;
          usage_rights?: string | null;
        };
        Update: {
          archived_at?: string | null;
          brand_id?: string;
          category?: string | null;
          city?: string | null;
          collaboration_model?: Database["public"]["Enums"]["collaboration_model"];
          compensation_details?: string | null;
          compensation_type?: Database["public"]["Enums"]["compensation_type"];
          compensation_value?: number | null;
          created_at?: string;
          creators_needed?: number;
          currency?: string;
          deadline?: string | null;
          deliverables?: NonNullable<Json>;
          description?: string | null;
          gift_type?: string;
          id?: string;
          min_followers?: number;
          network?: Database["public"]["Enums"]["social_network"];
          published_at?: string | null;
          requirements?: string | null;
          slug?: string | null;
          status?: Database["public"]["Enums"]["campaign_status"];
          title?: string | null;
          updated_at?: string;
          usage_rights?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "campaigns_brand_id_fkey";
            columns: ["brand_id"];
            isOneToOne: false;
            referencedRelation: "brands";
            referencedColumns: ["id"];
          },
        ];
      };
      creator_contacts: {
        Row: {
          creator_id: string;
          instagram: string | null;
          phone: string | null;
        };
        ComputedFields: never;
        Insert: {
          creator_id: string;
          instagram?: string | null;
          phone?: string | null;
        };
        Update: {
          creator_id?: string;
          instagram?: string | null;
          phone?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "creator_contacts_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: true;
            referencedRelation: "creators";
            referencedColumns: ["id"];
          },
        ];
      };
      creator_interest_sends: {
        Row: {
          created_at: string;
          creator_id: string;
          id: string;
          kind: string;
          sent: boolean;
          signals: number;
          week: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          creator_id: string;
          id?: string;
          kind: string;
          sent?: boolean;
          signals?: number;
          week?: string | null;
        };
        Update: {
          created_at?: string;
          creator_id?: string;
          id?: string;
          kind?: string;
          sent?: boolean;
          signals?: number;
          week?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "creator_interest_sends_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: false;
            referencedRelation: "creators";
            referencedColumns: ["id"];
          },
        ];
      };
      creator_notification_prefs: {
        Row: {
          chat_messages: boolean;
          application_results: boolean;
          brand_interest: boolean;
          email_token: string;
          profile_id: string;
          updated_at: string;
          weekly_digest: boolean;
        };
        ComputedFields: never;
        Insert: {
          chat_messages?: boolean;
          application_results?: boolean;
          brand_interest?: boolean;
          email_token?: string;
          profile_id: string;
          updated_at?: string;
          weekly_digest?: boolean;
        };
        Update: {
          chat_messages?: boolean;
          application_results?: boolean;
          brand_interest?: boolean;
          email_token?: string;
          profile_id?: string;
          updated_at?: string;
          weekly_digest?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "creator_notification_prefs_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      creator_prices: {
        Row: {
          amount: number;
          creator_id: string;
          currency: string;
          format: Database["public"]["Enums"]["post_format"];
          id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          creator_id: string;
          currency?: string;
          format: Database["public"]["Enums"]["post_format"];
          id?: string;
        };
        Update: {
          amount?: number;
          creator_id?: string;
          currency?: string;
          format?: Database["public"]["Enums"]["post_format"];
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "creator_prices_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: false;
            referencedRelation: "creators";
            referencedColumns: ["id"];
          },
        ];
      };
      creator_signals: {
        Row: {
          actor_id: string | null;
          brand_id: string;
          campaign_id: string | null;
          created_at: string;
          creator_id: string;
          handled: string | null;
          handled_at: string | null;
          id: string;
          kind: string;
          last_at: string;
          times: number;
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          brand_id: string;
          campaign_id?: string | null;
          created_at?: string;
          creator_id: string;
          handled?: string | null;
          handled_at?: string | null;
          id?: string;
          kind: string;
          last_at?: string;
          times?: number;
        };
        Update: {
          actor_id?: string | null;
          brand_id?: string;
          campaign_id?: string | null;
          created_at?: string;
          creator_id?: string;
          handled?: string | null;
          handled_at?: string | null;
          id?: string;
          kind?: string;
          last_at?: string;
          times?: number;
        };
        Relationships: [
          {
            foreignKeyName: "creator_signals_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "creator_signals_brand_id_fkey";
            columns: ["brand_id"];
            isOneToOne: false;
            referencedRelation: "brands";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "creator_signals_campaign_id_fkey";
            columns: ["campaign_id"];
            isOneToOne: false;
            referencedRelation: "campaigns";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "creator_signals_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: false;
            referencedRelation: "creators";
            referencedColumns: ["id"];
          },
        ];
      };
      creator_social_stats: {
        Row: {
          attempted_at: string;
          avatar_url: string | null;
          avg_likes: number | null;
          avg_views: number | null;
          bio: string | null;
          creator_id: string;
          error: string | null;
          fetched_at: string | null;
          followers: number | null;
          handle: string;
          network: Database["public"]["Enums"]["social_network"];
          posts: number | null;
          recent: NonNullable<Json>;
          source: string | null;
        };
        ComputedFields: never;
        Insert: {
          attempted_at?: string;
          avatar_url?: string | null;
          avg_likes?: number | null;
          avg_views?: number | null;
          bio?: string | null;
          creator_id: string;
          error?: string | null;
          fetched_at?: string | null;
          followers?: number | null;
          handle: string;
          network: Database["public"]["Enums"]["social_network"];
          posts?: number | null;
          recent?: NonNullable<Json>;
          source?: string | null;
        };
        Update: {
          attempted_at?: string;
          avatar_url?: string | null;
          avg_likes?: number | null;
          avg_views?: number | null;
          bio?: string | null;
          creator_id?: string;
          error?: string | null;
          fetched_at?: string | null;
          followers?: number | null;
          handle?: string;
          network?: Database["public"]["Enums"]["social_network"];
          posts?: number | null;
          recent?: NonNullable<Json>;
          source?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "creator_social_stats_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: false;
            referencedRelation: "creators";
            referencedColumns: ["id"];
          },
        ];
      };
      creator_socials: {
        Row: {
          avg_views: number | null;
          creator_id: string;
          followers: number;
          handle: string;
          id: string;
          network: Database["public"]["Enums"]["social_network"];
          verified: boolean;
        };
        ComputedFields: never;
        Insert: {
          avg_views?: number | null;
          creator_id: string;
          followers?: number;
          handle: string;
          id?: string;
          network: Database["public"]["Enums"]["social_network"];
          verified?: boolean;
        };
        Update: {
          avg_views?: number | null;
          creator_id?: string;
          followers?: number;
          handle?: string;
          id?: string;
          network?: Database["public"]["Enums"]["social_network"];
          verified?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "creator_socials_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: false;
            referencedRelation: "creators";
            referencedColumns: ["id"];
          },
        ];
      };
      creators: {
        Row: {
          avatar_url: string | null;
          barter_open: boolean;
          bio: string | null;
          birth_year: number | null;
          categories: string[];
          city: string;
          country: string;
          created_at: string;
          display_name: string;
          gender: string | null;
          handle: string;
          id: string;
          languages: string[];
          paid_open: boolean;
          prefilled_from: Json | null;
          profile_id: string;
          repost_open: boolean;
          review_status: Database["public"]["Enums"]["review_status"];
          shoot_options: string[];
          skills: string[];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          barter_open?: boolean;
          bio?: string | null;
          birth_year?: number | null;
          categories?: string[];
          city: string;
          country?: string;
          created_at?: string;
          display_name: string;
          gender?: string | null;
          handle: string;
          id?: string;
          languages?: string[];
          paid_open?: boolean;
          prefilled_from?: Json | null;
          profile_id: string;
          repost_open?: boolean;
          review_status?: Database["public"]["Enums"]["review_status"];
          shoot_options?: string[];
          skills?: string[];
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          barter_open?: boolean;
          bio?: string | null;
          birth_year?: number | null;
          categories?: string[];
          city?: string;
          country?: string;
          created_at?: string;
          display_name?: string;
          gender?: string | null;
          handle?: string;
          id?: string;
          languages?: string[];
          paid_open?: boolean;
          prefilled_from?: Json | null;
          profile_id?: string;
          repost_open?: boolean;
          review_status?: Database["public"]["Enums"]["review_status"];
          shoot_options?: string[];
          skills?: string[];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "creators_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      email_events: {
        Row: {
          created_at: string;
          id: string;
          occurred_at: string;
          payload: NonNullable<Json>;
          recipient_id: string | null;
          resend_id: string;
          type: string;
          url: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id: string;
          occurred_at: string;
          payload?: NonNullable<Json>;
          recipient_id?: string | null;
          resend_id: string;
          type: string;
          url?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          occurred_at?: string;
          payload?: NonNullable<Json>;
          recipient_id?: string | null;
          resend_id?: string;
          type?: string;
          url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "email_events_recipient_id_fkey";
            columns: ["recipient_id"];
            isOneToOne: false;
            referencedRelation: "email_recipients";
            referencedColumns: ["id"];
          },
        ];
      };
      email_flow_enrollments: {
        Row: {
          attempts: number;
          claimed_at: string | null;
          completed_at: string | null;
          ended_at: string | null;
          entered_at: string;
          exit_reason: string | null;
          flow_key: string;
          id: string;
          last_error: string | null;
          last_progress_at: string | null;
          next_send_at: string | null;
          profile_id: string;
          score_at_entry: number;
          score_now: number;
          series: number;
          state: string;
          step: number;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          claimed_at?: string | null;
          completed_at?: string | null;
          ended_at?: string | null;
          entered_at?: string;
          exit_reason?: string | null;
          flow_key: string;
          id?: string;
          last_error?: string | null;
          last_progress_at?: string | null;
          next_send_at?: string | null;
          profile_id: string;
          score_at_entry?: number;
          score_now?: number;
          series?: number;
          state?: string;
          step?: number;
        };
        Update: {
          attempts?: number;
          claimed_at?: string | null;
          completed_at?: string | null;
          ended_at?: string | null;
          entered_at?: string;
          exit_reason?: string | null;
          flow_key?: string;
          id?: string;
          last_error?: string | null;
          last_progress_at?: string | null;
          next_send_at?: string | null;
          profile_id?: string;
          score_at_entry?: number;
          score_now?: number;
          series?: number;
          state?: string;
          step?: number;
        };
        Relationships: [
          {
            foreignKeyName: "email_flow_enrollments_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      email_flow_sends: {
        Row: {
          created_at: string;
          enrollment_id: string;
          id: string;
          missing_at_send: string[];
          recipient_id: string | null;
          score_after_72h: number | null;
          score_at_send: number;
          step: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          enrollment_id: string;
          id?: string;
          missing_at_send?: string[];
          recipient_id?: string | null;
          score_after_72h?: number | null;
          score_at_send?: number;
          step: number;
        };
        Update: {
          created_at?: string;
          enrollment_id?: string;
          id?: string;
          missing_at_send?: string[];
          recipient_id?: string | null;
          score_after_72h?: number | null;
          score_at_send?: number;
          step?: number;
        };
        Relationships: [
          {
            foreignKeyName: "email_flow_sends_enrollment_id_fkey";
            columns: ["enrollment_id"];
            isOneToOne: false;
            referencedRelation: "email_flow_enrollments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "email_flow_sends_recipient_id_fkey";
            columns: ["recipient_id"];
            isOneToOne: false;
            referencedRelation: "email_recipients";
            referencedColumns: ["id"];
          },
        ];
      };
      email_flows: {
        Row: {
          enabled: boolean;
          enabled_at: string | null;
          first_wait_minutes: number | null;
          interval_minutes: number | null;
          key: string;
          max_sends: number | null;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          enabled?: boolean;
          enabled_at?: string | null;
          first_wait_minutes?: number | null;
          interval_minutes?: number | null;
          key: string;
          max_sends?: number | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          enabled?: boolean;
          enabled_at?: string | null;
          first_wait_minutes?: number | null;
          interval_minutes?: number | null;
          key?: string;
          max_sends?: number | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "email_flows_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      email_messages: {
        Row: {
          audience: NonNullable<Json>;
          body: NonNullable<Json>;
          claimed_at: string | null;
          created_at: string;
          created_by: string | null;
          greeting: boolean;
          id: string;
          lang: string;
          last_error: string | null;
          preheader: string | null;
          recipient_count: number;
          scheduled_at: string | null;
          sent_at: string | null;
          source: string;
          status: string;
          subject: string;
          template: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          audience?: NonNullable<Json>;
          body?: NonNullable<Json>;
          claimed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          greeting?: boolean;
          id?: string;
          lang?: string;
          last_error?: string | null;
          preheader?: string | null;
          recipient_count?: number;
          scheduled_at?: string | null;
          sent_at?: string | null;
          source?: string;
          status?: string;
          subject?: string;
          template?: string | null;
          updated_at?: string;
        };
        Update: {
          audience?: NonNullable<Json>;
          body?: NonNullable<Json>;
          claimed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          greeting?: boolean;
          id?: string;
          lang?: string;
          last_error?: string | null;
          preheader?: string | null;
          recipient_count?: number;
          scheduled_at?: string | null;
          sent_at?: string | null;
          source?: string;
          status?: string;
          subject?: string;
          template?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "email_messages_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      email_recipients: {
        Row: {
          bounced_at: string | null;
          click_count: number;
          complained_at: string | null;
          created_at: string;
          delivered_at: string | null;
          email: string;
          error: string | null;
          first_clicked_at: string | null;
          first_opened_at: string | null;
          html: string | null;
          id: string;
          message_id: string;
          name: string | null;
          open_count: number;
          profile_id: string | null;
          resend_id: string | null;
          sent_at: string | null;
          status: string;
          subject: string | null;
          unsubscribe_token: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          bounced_at?: string | null;
          click_count?: number;
          complained_at?: string | null;
          created_at?: string;
          delivered_at?: string | null;
          email: string;
          error?: string | null;
          first_clicked_at?: string | null;
          first_opened_at?: string | null;
          html?: string | null;
          id?: string;
          message_id: string;
          name?: string | null;
          open_count?: number;
          profile_id?: string | null;
          resend_id?: string | null;
          sent_at?: string | null;
          status?: string;
          subject?: string | null;
          unsubscribe_token?: string;
          updated_at?: string;
        };
        Update: {
          bounced_at?: string | null;
          click_count?: number;
          complained_at?: string | null;
          created_at?: string;
          delivered_at?: string | null;
          email?: string;
          error?: string | null;
          first_clicked_at?: string | null;
          first_opened_at?: string | null;
          html?: string | null;
          id?: string;
          message_id?: string;
          name?: string | null;
          open_count?: number;
          profile_id?: string | null;
          resend_id?: string | null;
          sent_at?: string | null;
          status?: string;
          subject?: string | null;
          unsubscribe_token?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "email_recipients_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "email_messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "email_recipients_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      email_suppressions: {
        Row: {
          created_at: string;
          email: string;
          reason: string;
          recipient_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          reason: string;
          recipient_id?: string | null;
        };
        Update: {
          created_at?: string;
          email?: string;
          reason?: string;
          recipient_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "email_suppressions_recipient_id_fkey";
            columns: ["recipient_id"];
            isOneToOne: false;
            referencedRelation: "email_recipients";
            referencedColumns: ["id"];
          },
        ];
      };
      lead_events: {
        Row: {
          actor: string;
          admin_id: string | null;
          created_at: string;
          from_status: string | null;
          id: string;
          kind: string;
          lead_id: string;
          payload: NonNullable<Json>;
          reason: string | null;
          to_status: string | null;
        };
        ComputedFields: never;
        Insert: {
          actor: string;
          admin_id?: string | null;
          created_at?: string;
          from_status?: string | null;
          id?: string;
          kind: string;
          lead_id: string;
          payload?: NonNullable<Json>;
          reason?: string | null;
          to_status?: string | null;
        };
        Update: {
          actor?: string;
          admin_id?: string | null;
          created_at?: string;
          from_status?: string | null;
          id?: string;
          kind?: string;
          lead_id?: string;
          payload?: NonNullable<Json>;
          reason?: string | null;
          to_status?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "lead_events_admin_id_fkey";
            columns: ["admin_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lead_events_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["id"];
          },
        ];
      };
      lead_reports: {
        Row: {
          body: string;
          created_at: string;
          id: string;
          kind: string;
          notified_at: string | null;
          replied_at: string | null;
          replied_by: string | null;
          reply: string | null;
          report_date: string;
          stats: NonNullable<Json>;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          id?: string;
          kind: string;
          notified_at?: string | null;
          replied_at?: string | null;
          replied_by?: string | null;
          reply?: string | null;
          report_date: string;
          stats?: NonNullable<Json>;
          updated_at?: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          id?: string;
          kind?: string;
          notified_at?: string | null;
          replied_at?: string | null;
          replied_by?: string | null;
          reply?: string | null;
          report_date?: string;
          stats?: NonNullable<Json>;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lead_reports_replied_by_fkey";
            columns: ["replied_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      lead_tasks: {
        Row: {
          assignee_id: string;
          body: string;
          created_at: string;
          created_by: string | null;
          done_at: string | null;
          done_by: string | null;
          due_at: string;
          id: string;
          lead_id: string;
          notified_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          assignee_id: string;
          body: string;
          created_at?: string;
          created_by?: string | null;
          done_at?: string | null;
          done_by?: string | null;
          due_at: string;
          id?: string;
          lead_id: string;
          notified_at?: string | null;
          updated_at?: string;
        };
        Update: {
          assignee_id?: string;
          body?: string;
          created_at?: string;
          created_by?: string | null;
          done_at?: string | null;
          done_by?: string | null;
          due_at?: string;
          id?: string;
          lead_id?: string;
          notified_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lead_tasks_assignee_id_fkey";
            columns: ["assignee_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lead_tasks_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lead_tasks_done_by_fkey";
            columns: ["done_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lead_tasks_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["id"];
          },
        ];
      };
      leads: {
        Row: {
          about: string | null;
          added_by: string;
          added_by_admin: string | null;
          address: string | null;
          batch_id: string | null;
          best_channel: string | null;
          best_time: string | null;
          bot_note: string | null;
          call_attempts: number;
          callback_at: string | null;
          callback_notified_at: string | null;
          category: string | null;
          city: string | null;
          contact_name: string | null;
          contact_role: string | null;
          contact_source_url: string | null;
          created_at: string;
          domain: string | null;
          email: string | null;
          external_id: string | null;
          followers: number | null;
          handle: string | null;
          id: string;
          language: string | null;
          matched_brand_id: string | null;
          matched_creator_id: string | null;
          name: string;
          new_signal_at: string | null;
          on_platform_at: string | null;
          opener: string | null;
          phone: string | null;
          proof_url: string | null;
          reject_reason: string | null;
          reopen_status: string | null;
          score: number | null;
          signal: string | null;
          smm_agency: string | null;
          source: string;
          status: string;
          status_at: string;
          temperature: string;
          type: string;
          updated_at: string;
          website: string | null;
          whatsapp: string | null;
        };
        ComputedFields: never;
        Insert: {
          about?: string | null;
          added_by: string;
          added_by_admin?: string | null;
          address?: string | null;
          batch_id?: string | null;
          best_channel?: string | null;
          best_time?: string | null;
          bot_note?: string | null;
          call_attempts?: number;
          callback_at?: string | null;
          callback_notified_at?: string | null;
          category?: string | null;
          city?: string | null;
          contact_name?: string | null;
          contact_role?: string | null;
          contact_source_url?: string | null;
          created_at?: string;
          domain?: string | null;
          email?: string | null;
          external_id?: string | null;
          followers?: number | null;
          handle?: string | null;
          id?: string;
          language?: string | null;
          matched_brand_id?: string | null;
          matched_creator_id?: string | null;
          name: string;
          new_signal_at?: string | null;
          on_platform_at?: string | null;
          opener?: string | null;
          phone?: string | null;
          proof_url?: string | null;
          reject_reason?: string | null;
          reopen_status?: string | null;
          score?: number | null;
          signal?: string | null;
          smm_agency?: string | null;
          source?: string;
          status?: string;
          status_at?: string;
          temperature?: string;
          type: string;
          updated_at?: string;
          website?: string | null;
          whatsapp?: string | null;
        };
        Update: {
          about?: string | null;
          added_by?: string;
          added_by_admin?: string | null;
          address?: string | null;
          batch_id?: string | null;
          best_channel?: string | null;
          best_time?: string | null;
          bot_note?: string | null;
          call_attempts?: number;
          callback_at?: string | null;
          callback_notified_at?: string | null;
          category?: string | null;
          city?: string | null;
          contact_name?: string | null;
          contact_role?: string | null;
          contact_source_url?: string | null;
          created_at?: string;
          domain?: string | null;
          email?: string | null;
          external_id?: string | null;
          followers?: number | null;
          handle?: string | null;
          id?: string;
          language?: string | null;
          matched_brand_id?: string | null;
          matched_creator_id?: string | null;
          name?: string;
          new_signal_at?: string | null;
          on_platform_at?: string | null;
          opener?: string | null;
          phone?: string | null;
          proof_url?: string | null;
          reject_reason?: string | null;
          reopen_status?: string | null;
          score?: number | null;
          signal?: string | null;
          smm_agency?: string | null;
          source?: string;
          status?: string;
          status_at?: string;
          temperature?: string;
          type?: string;
          updated_at?: string;
          website?: string | null;
          whatsapp?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "leads_added_by_admin_fkey";
            columns: ["added_by_admin"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_matched_brand_id_fkey";
            columns: ["matched_brand_id"];
            isOneToOne: false;
            referencedRelation: "brands";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_matched_creator_id_fkey";
            columns: ["matched_creator_id"];
            isOneToOne: false;
            referencedRelation: "creators";
            referencedColumns: ["id"];
          },
        ];
      };
      portfolio_brand_items: {
        Row: {
          created_at: string;
          portfolio_brand_id: string;
          portfolio_item_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          portfolio_brand_id: string;
          portfolio_item_id: string;
        };
        Update: {
          created_at?: string;
          portfolio_brand_id?: string;
          portfolio_item_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "portfolio_brand_items_portfolio_brand_id_fkey";
            columns: ["portfolio_brand_id"];
            isOneToOne: false;
            referencedRelation: "portfolio_brands";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "portfolio_brand_items_portfolio_item_id_fkey";
            columns: ["portfolio_item_id"];
            isOneToOne: false;
            referencedRelation: "portfolio_items";
            referencedColumns: ["id"];
          },
        ];
      };
      portfolio_brands: {
        Row: {
          avatar_url: string | null;
          brand_id: string | null;
          created_at: string;
          creator_id: string;
          handle: string;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          brand_id?: string | null;
          created_at?: string;
          creator_id: string;
          handle: string;
          id?: string;
          name: string;
        };
        Update: {
          avatar_url?: string | null;
          brand_id?: string | null;
          created_at?: string;
          creator_id?: string;
          handle?: string;
          id?: string;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "portfolio_brands_brand_id_fkey";
            columns: ["brand_id"];
            isOneToOne: false;
            referencedRelation: "brands";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "portfolio_brands_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: false;
            referencedRelation: "creators";
            referencedColumns: ["id"];
          },
        ];
      };
      portfolio_folder_items: {
        Row: {
          created_at: string;
          folder_id: string;
          portfolio_item_id: string;
          position: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          folder_id: string;
          portfolio_item_id: string;
          position?: number;
        };
        Update: {
          created_at?: string;
          folder_id?: string;
          portfolio_item_id?: string;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: "portfolio_folder_items_folder_id_fkey";
            columns: ["folder_id"];
            isOneToOne: false;
            referencedRelation: "portfolio_folders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "portfolio_folder_items_portfolio_item_id_fkey";
            columns: ["portfolio_item_id"];
            isOneToOne: false;
            referencedRelation: "portfolio_items";
            referencedColumns: ["id"];
          },
        ];
      };
      portfolio_folder_slugs: {
        Row: {
          created_at: string;
          creator_id: string;
          folder_id: string;
          slug: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          creator_id: string;
          folder_id: string;
          slug: string;
        };
        Update: {
          created_at?: string;
          creator_id?: string;
          folder_id?: string;
          slug?: string;
        };
        Relationships: [
          {
            foreignKeyName: "portfolio_folder_slugs_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: false;
            referencedRelation: "creators";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "portfolio_folder_slugs_folder_id_fkey";
            columns: ["folder_id"];
            isOneToOne: false;
            referencedRelation: "portfolio_folders";
            referencedColumns: ["id"];
          },
        ];
      };
      portfolio_folders: {
        Row: {
          created_at: string;
          creator_id: string;
          description: string | null;
          id: string;
          kind: string | null;
          name: string;
          position: number;
          slug: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          creator_id: string;
          description?: string | null;
          id?: string;
          kind?: string | null;
          name: string;
          position?: number;
          slug?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          creator_id?: string;
          description?: string | null;
          id?: string;
          kind?: string | null;
          name?: string;
          position?: number;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "portfolio_folders_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: false;
            referencedRelation: "creators";
            referencedColumns: ["id"];
          },
        ];
      };
      portfolio_item_stats: {
        Row: {
          attempted_at: string;
          caption: string | null;
          comments: number | null;
          duration_seconds: number | null;
          error: string | null;
          fetched_at: string | null;
          hashtags: string[];
          likes: number | null;
          mentions: string[];
          music: string | null;
          owner_handle: string | null;
          paid_partnership: boolean | null;
          portfolio_item_id: string;
          posted_at: string | null;
          source: string | null;
          thumbnail_url: string | null;
          views: number | null;
        };
        ComputedFields: never;
        Insert: {
          attempted_at?: string;
          caption?: string | null;
          comments?: number | null;
          duration_seconds?: number | null;
          error?: string | null;
          fetched_at?: string | null;
          hashtags?: string[];
          likes?: number | null;
          mentions?: string[];
          music?: string | null;
          owner_handle?: string | null;
          paid_partnership?: boolean | null;
          portfolio_item_id: string;
          posted_at?: string | null;
          source?: string | null;
          thumbnail_url?: string | null;
          views?: number | null;
        };
        Update: {
          attempted_at?: string;
          caption?: string | null;
          comments?: number | null;
          duration_seconds?: number | null;
          error?: string | null;
          fetched_at?: string | null;
          hashtags?: string[];
          likes?: number | null;
          mentions?: string[];
          music?: string | null;
          owner_handle?: string | null;
          paid_partnership?: boolean | null;
          portfolio_item_id?: string;
          posted_at?: string | null;
          source?: string | null;
          thumbnail_url?: string | null;
          views?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "portfolio_item_stats_portfolio_item_id_fkey";
            columns: ["portfolio_item_id"];
            isOneToOne: true;
            referencedRelation: "portfolio_items";
            referencedColumns: ["id"];
          },
        ];
      };
      portfolio_items: {
        Row: {
          created_at: string;
          creator_id: string;
          id: string;
          network: Database["public"]["Enums"]["social_network"];
          position: number;
          title: string | null;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          creator_id: string;
          id?: string;
          network: Database["public"]["Enums"]["social_network"];
          position?: number;
          title?: string | null;
          url: string;
        };
        Update: {
          created_at?: string;
          creator_id?: string;
          id?: string;
          network?: Database["public"]["Enums"]["social_network"];
          position?: number;
          title?: string | null;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: "portfolio_items_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: false;
            referencedRelation: "creators";
            referencedColumns: ["id"];
          },
        ];
      };
      post_submissions: {
        Row: {
          application_id: string;
          comments: number | null;
          confirmed_by_brand_at: string | null;
          created_at: string;
          id: string;
          likes: number | null;
          portfolio_item_id: string | null;
          posted_at: string | null;
          saves: number | null;
          screenshot_path: string | null;
          seen_by_brand_at: string | null;
          self_reported: boolean;
          shares: number | null;
          stats_at: string | null;
          thumbnail_url: string | null;
          url: string;
          views: number | null;
        };
        ComputedFields: never;
        Insert: {
          application_id: string;
          comments?: number | null;
          confirmed_by_brand_at?: string | null;
          created_at?: string;
          id?: string;
          likes?: number | null;
          portfolio_item_id?: string | null;
          posted_at?: string | null;
          saves?: number | null;
          screenshot_path?: string | null;
          seen_by_brand_at?: string | null;
          self_reported?: boolean;
          shares?: number | null;
          stats_at?: string | null;
          thumbnail_url?: string | null;
          url: string;
          views?: number | null;
        };
        Update: {
          application_id?: string;
          comments?: number | null;
          confirmed_by_brand_at?: string | null;
          created_at?: string;
          id?: string;
          likes?: number | null;
          portfolio_item_id?: string | null;
          posted_at?: string | null;
          saves?: number | null;
          screenshot_path?: string | null;
          seen_by_brand_at?: string | null;
          self_reported?: boolean;
          shares?: number | null;
          stats_at?: string | null;
          thumbnail_url?: string | null;
          url?: string;
          views?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "post_submissions_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_submissions_portfolio_item_id_fkey";
            columns: ["portfolio_item_id"];
            isOneToOne: false;
            referencedRelation: "portfolio_items";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          full_name: string | null;
          id: string;
          locale: string;
          role: Database["public"]["Enums"]["user_role"] | null;
          signup_tracked_at: string | null;
          status: Database["public"]["Enums"]["account_status"];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          full_name?: string | null;
          id: string;
          locale?: string;
          role?: Database["public"]["Enums"]["user_role"] | null;
          signup_tracked_at?: string | null;
          status?: Database["public"]["Enums"]["account_status"];
        };
        Update: {
          created_at?: string;
          full_name?: string | null;
          id?: string;
          locale?: string;
          role?: Database["public"]["Enums"]["user_role"] | null;
          signup_tracked_at?: string | null;
          status?: Database["public"]["Enums"]["account_status"];
        };
        Relationships: [];
      };
      push_events: {
        Row: {
          attempts: number;
          claimed_at: string | null;
          created_at: string;
          id: string;
          last_error: string | null;
          payload: NonNullable<Json>;
          sent_at: string | null;
          status: string;
          target_id: string | null;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          claimed_at?: string | null;
          created_at?: string;
          id?: string;
          last_error?: string | null;
          payload?: NonNullable<Json>;
          sent_at?: string | null;
          status?: string;
          target_id?: string | null;
          type: string;
        };
        Update: {
          attempts?: number;
          claimed_at?: string | null;
          created_at?: string;
          id?: string;
          last_error?: string | null;
          payload?: NonNullable<Json>;
          sent_at?: string | null;
          status?: string;
          target_id?: string | null;
          type?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          admin_id: string;
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          lang: string;
          last_seen_at: string;
          p256dh: string;
          user_agent: string | null;
        };
        ComputedFields: never;
        Insert: {
          admin_id: string;
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          lang?: string;
          last_seen_at?: string;
          p256dh: string;
          user_agent?: string | null;
        };
        Update: {
          admin_id?: string;
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          lang?: string;
          last_seen_at?: string;
          p256dh?: string;
          user_agent?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_admin_id_fkey";
            columns: ["admin_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      social_cache: {
        Row: {
          data: NonNullable<Json>;
          fetched_at: string;
          key: string;
          kind: string;
          source: string;
        };
        ComputedFields: never;
        Insert: {
          data: NonNullable<Json>;
          fetched_at?: string;
          key: string;
          kind: string;
          source: string;
        };
        Update: {
          data?: NonNullable<Json>;
          fetched_at?: string;
          key?: string;
          kind?: string;
          source?: string;
        };
        Relationships: [];
      };
      social_lookups: {
        Row: {
          created_at: string;
          handle: string;
          id: number;
          network: Database["public"]["Enums"]["social_network"];
          ok: boolean;
          source: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          handle: string;
          id?: never;
          network: Database["public"]["Enums"]["social_network"];
          ok: boolean;
          source?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          handle?: string;
          id?: never;
          network?: Database["public"]["Enums"]["social_network"];
          ok?: boolean;
          source?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      chat_blocks: {
        Row: {
          blocked_by: string;
          brand_id: string;
          created_at: string;
          creator_id: string;
        };
        Insert: {
          blocked_by: string;
          brand_id: string;
          created_at?: string;
          creator_id: string;
        };
        Update: {
          blocked_by?: string;
          brand_id?: string;
          created_at?: string;
          creator_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_blocks_brand_id_fkey";
            columns: ["brand_id"];
            isOneToOne: false;
            referencedRelation: "brands";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_blocks_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: false;
            referencedRelation: "creators";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_messages: {
        Row: {
          chat_id: string;
          client_id: string | null;
          created_at: string;
          email: boolean;
          id: number;
          kind: string;
          sender_id: string | null;
          side: string;
          text: string;
        };
        Insert: {
          chat_id: string;
          client_id?: string | null;
          created_at?: string;
          email?: boolean;
          id?: never;
          kind: string;
          sender_id?: string | null;
          side: string;
          text?: string;
        };
        Update: {
          chat_id?: string;
          client_id?: string | null;
          created_at?: string;
          email?: boolean;
          id?: never;
          kind?: string;
          sender_id?: string | null;
          side?: string;
          text?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_messages_chat_id_fkey";
            columns: ["chat_id"];
            isOneToOne: false;
            referencedRelation: "chats";
            referencedColumns: ["application_id"];
          },
          {
            foreignKeyName: "chat_messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_notifications: {
        Row: {
          channel: string;
          chat_id: string;
          created_at: string;
          id: number;
          message_id: number;
          profile_id: string;
        };
        Insert: {
          channel: string;
          chat_id: string;
          created_at?: string;
          id?: never;
          message_id: number;
          profile_id: string;
        };
        Update: {
          channel?: string;
          chat_id?: string;
          created_at?: string;
          id?: never;
          message_id?: number;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_notifications_chat_id_fkey";
            columns: ["chat_id"];
            isOneToOne: false;
            referencedRelation: "chats";
            referencedColumns: ["application_id"];
          },
          {
            foreignKeyName: "chat_notifications_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "chat_messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_notifications_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_replies: {
        Row: {
          chat_id: string;
          id: number;
          minutes: number;
          owner_id: string;
          replied_at: string;
          side: string;
          waited_from: string;
        };
        Insert: {
          chat_id: string;
          id?: never;
          minutes: number;
          owner_id: string;
          replied_at?: string;
          side: string;
          waited_from: string;
        };
        Update: {
          chat_id?: string;
          id?: never;
          minutes?: number;
          owner_id?: string;
          replied_at?: string;
          side?: string;
          waited_from?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_replies_chat_id_fkey";
            columns: ["chat_id"];
            isOneToOne: false;
            referencedRelation: "chats";
            referencedColumns: ["application_id"];
          },
        ];
      };
      chat_reports: {
        Row: {
          blocked: boolean;
          brand_id: string | null;
          brand_name: string;
          chat_id: string | null;
          closed_at: string | null;
          closed_by: string | null;
          created_at: string;
          creator_id: string | null;
          creator_name: string;
          id: string;
          listing_title: string | null;
          messages: Json;
          reason: string;
          reporter_id: string | null;
          reporter_side: string;
          status: string;
        };
        Insert: {
          blocked?: boolean;
          brand_id?: string | null;
          brand_name: string;
          chat_id?: string | null;
          closed_at?: string | null;
          closed_by?: string | null;
          created_at?: string;
          creator_id?: string | null;
          creator_name: string;
          id?: string;
          listing_title?: string | null;
          messages?: Json;
          reason: string;
          reporter_id?: string | null;
          reporter_side: string;
          status?: string;
        };
        Update: {
          blocked?: boolean;
          brand_id?: string | null;
          brand_name?: string;
          chat_id?: string | null;
          closed_at?: string | null;
          closed_by?: string | null;
          created_at?: string;
          creator_id?: string | null;
          creator_name?: string;
          id?: string;
          listing_title?: string | null;
          messages?: Json;
          reason?: string;
          reporter_id?: string | null;
          reporter_side?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_reports_brand_id_fkey";
            columns: ["brand_id"];
            isOneToOne: false;
            referencedRelation: "brands";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_reports_chat_id_fkey";
            columns: ["chat_id"];
            isOneToOne: false;
            referencedRelation: "chats";
            referencedColumns: ["application_id"];
          },
          {
            foreignKeyName: "chat_reports_closed_by_fkey";
            columns: ["closed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_reports_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: false;
            referencedRelation: "creators";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      chats: {
        Row: {
          application_id: string;
          blocked_at: string | null;
          blocked_by: string | null;
          brand_id: string;
          brand_read_at: string | null;
          brand_read_id: number;
          created_at: string;
          creator_id: string;
          creator_read_at: string | null;
          creator_read_id: number;
          last_message_at: string;
          opened_at: string | null;
          started_by: string;
          waiting_side: string | null;
          waiting_since: string | null;
        };
        Insert: {
          application_id: string;
          blocked_at?: string | null;
          blocked_by?: string | null;
          brand_id: string;
          brand_read_at?: string | null;
          brand_read_id?: number;
          created_at?: string;
          creator_id: string;
          creator_read_at?: string | null;
          creator_read_id?: number;
          last_message_at?: string;
          opened_at?: string | null;
          started_by: string;
          waiting_side?: string | null;
          waiting_since?: string | null;
        };
        Update: {
          application_id?: string;
          blocked_at?: string | null;
          blocked_by?: string | null;
          brand_id?: string;
          brand_read_at?: string | null;
          brand_read_id?: number;
          created_at?: string;
          creator_id?: string;
          creator_read_at?: string | null;
          creator_read_id?: number;
          last_message_at?: string;
          opened_at?: string | null;
          started_by?: string;
          waiting_side?: string | null;
          waiting_since?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "chats_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: true;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chats_brand_id_fkey";
            columns: ["brand_id"];
            isOneToOne: false;
            referencedRelation: "brands";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chats_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: false;
            referencedRelation: "creators";
            referencedColumns: ["id"];
          },
        ];
      };
      web_push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          last_seen_at: string;
          locale: string;
          p256dh: string;
          profile_id: string;
        };
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          last_seen_at?: string;
          locale?: string;
          p256dh: string;
          profile_id: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          last_seen_at?: string;
          locale?: string;
          p256dh?: string;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "web_push_subscriptions_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      email_link_stats: {
        Row: {
          clicks: number | null;
          message_id: string | null;
          url: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "email_recipients_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "email_messages";
            referencedColumns: ["id"];
          },
        ];
      };
      email_message_stats: {
        Row: {
          bounced: number | null;
          clicked: number | null;
          complained: number | null;
          delivered: number | null;
          failed: number | null;
          message_id: string | null;
          opened: number | null;
          sent: number | null;
          total: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "email_recipients_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "email_messages";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      chat_inbox: {
        Args: { p_side: string; p_owner: string; p_application?: string; p_limit?: number };
        Returns: {
          application_id: string;
          chat_exists: boolean;
          opened: boolean;
          closed: boolean;
          applied_at: string;
          applied_text: string | null;
          bid_amount: number | null;
          result: string | null;
          post_url: string | null;
          campaign_id: string;
          title: string | null;
          compensation_type: string;
          compensation_value: number | null;
          currency: string;
          gift_type: string;
          deliverables: Json;
          deadline: string | null;
          name: string;
          avatar_url: string | null;
          instagram: string | null;
          reply_chats: number;
          reply_minutes: number | null;
          other_read_at: string | null;
          unread: number;
          can_ask_video: boolean;
          last_id: number | null;
          last_kind: string | null;
          last_side: string | null;
          last_text: string | null;
          last_author: string | null;
          last_at: string | null;
        }[];
      };
      chat_no_answer: { Args: { p_application: string }; Returns: boolean };
      chat_post: {
        Args: {
          p_application: string;
          p_side: string;
          p_sender: string;
          p_kind: string;
          p_text?: string;
          p_client?: string;
          p_seen?: number;
        };
        Returns: Database["public"]["Tables"]["chat_messages"]["Row"];
      };
      chat_read: { Args: { p_application: string; p_side: string; p_up_to: number }; Returns: boolean };
      chat_emails_due: {
        Args: { p_sides: string[]; p_limit?: number };
        Returns: {
          chat_id: string;
          side: string;
          profile_id: string;
          email: string;
          locale: string;
          first_id: number;
          first_at: string;
          message_id: number;
        }[];
      };
      chat_reply_stats: {
        Args: { owners: string[] };
        Returns: { owner_id: string; chats: number; minutes: number }[];
      };
      chat_report: {
        Args: {
          p_application: string;
          p_side: string;
          p_reporter: string;
          p_reason: string;
          p_block: boolean;
        };
        Returns: string;
      };
      chat_result: {
        Args: {
          p_application: string;
          p_result: string;
          p_sender: string;
          p_text?: string;
          p_start?: boolean;
        };
        Returns: Database["public"]["Tables"]["chat_messages"]["Row"][];
      };
      accept_brand_invite: { Args: { h: string }; Returns: string };
      accept_my_brand_invite: { Args: { invite: string }; Returns: string };
      application_is_my_brands: { Args: { app: string }; Returns: boolean };
      brand_email_release: {
        Args: { d: string; k: string; p: string };
        Returns: undefined;
      };
      brand_email_take: {
        Args: { cap: number; d: string; k: string; p: string };
        Returns: number;
      };
      brand_has_published_listing: { Args: { b: string }; Returns: boolean };
      brand_invite_preview: {
        Args: { h: string };
        Returns: {
          brand_name: string;
          email: string;
          logo_url: string;
          role: string;
          state: string;
        }[];
      };
      bump_campaign_view: { Args: { c: string; d: string }; Returns: undefined };
      bump_creator_signal: { Args: { signal: string }; Returns: boolean };
      change_my_role: {
        Args: { new_role: Database["public"]["Enums"]["user_role"] };
        Returns: undefined;
      };
      claim_push_events: {
        Args: { max_rows?: number };
        Returns: {
          attempts: number;
          claimed_at: string | null;
          created_at: string;
          id: string;
          last_error: string | null;
          payload: NonNullable<Json>;
          sent_at: string | null;
          status: string;
          target_id: string | null;
          type: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "push_events";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      creator_applied_to_my_brand: { Args: { cr: string }; Returns: boolean };
      handle_available: { Args: { h: string }; Returns: boolean };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_brand_member: {
        Args: { b: string; min_role?: string };
        Returns: boolean;
      };
      my_brand_invites: {
        Args: Record<PropertyKey, never>;
        Returns: { id: string; brand_name: string; logo_url: string | null; role: string }[];
      };
      my_role: {
        Args: Record<PropertyKey, never>;
        Returns: Database["public"]["Enums"]["user_role"];
      };
      price_benchmarks: {
        Args: Record<PropertyKey, never>;
        Returns: {
          bucket: number;
          format: string;
          n: number;
          p25: number;
          p50: number;
          p75: number;
        }[];
      };
      set_my_role: {
        Args: { new_role: Database["public"]["Enums"]["user_role"] };
        Returns: undefined;
      };
      slugify: { Args: { t: string }; Returns: string };
      unique_brand_slug: { Args: { self: string; t: string }; Returns: string };
      unique_campaign_slug: {
        Args: { self: string; t: string };
        Returns: string;
      };
    };
    Enums: {
      account_status: "active" | "blocked";
      campaign_status: "draft" | "pending_review" | "published" | "paused" | "closed" | "rejected";
      collaboration_model: "post" | "ugc";
      compensation_type: "money" | "product" | "service" | "barter" | "unpaid" | "bid";
      post_format: "reels" | "stories" | "post" | "tiktok_video" | "youtube_short" | "ugc_video" | "other";
      review_status: "pending" | "approved" | "rejected";
      social_network: "instagram" | "tiktok" | "youtube";
      user_role: "brand" | "creator" | "admin";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      account_status: ["active", "blocked"],
      campaign_status: ["draft", "pending_review", "published", "paused", "closed", "rejected"],
      collaboration_model: ["post", "ugc"],
      compensation_type: ["money", "product", "service", "barter", "unpaid", "bid"],
      post_format: ["reels", "stories", "post", "tiktok_video", "youtube_short", "ugc_video", "other"],
      review_status: ["pending", "approved", "rejected"],
      social_network: ["instagram", "tiktok", "youtube"],
      user_role: ["brand", "creator", "admin"],
    },
  },
} as const;

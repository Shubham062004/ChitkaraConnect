// Generated from the staging public schema. Retired and service-only procedures omitted.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      blocks: {
        Row: {
          blocked: string;
          blocker: string;
        };
        ComputedFields: never;
        Insert: {
          blocked: string;
          blocker: string;
        };
        Update: {
          blocked?: string;
          blocker?: string;
        };
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_fkey";
            columns: ["blocked"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "blocks_blocked_fkey";
            columns: ["blocked"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "blocks_blocker_fkey";
            columns: ["blocker"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "blocks_blocker_fkey";
            columns: ["blocker"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      campus_groups: {
        Row: {
          approval_required: boolean;
          capacity: number;
          category: string;
          cover: string | null;
          created_at: string;
          description: string;
          hidden: boolean;
          id: string;
          member_count: number;
          name: string;
          owner_id: string | null;
          photo: string | null;
        };
        ComputedFields: never;
        Insert: {
          approval_required?: boolean;
          capacity?: number;
          category?: string;
          cover?: string | null;
          created_at?: string;
          description?: string;
          hidden?: boolean;
          id?: string;
          member_count?: number;
          name: string;
          owner_id?: string | null;
          photo?: string | null;
        };
        Update: {
          approval_required?: boolean;
          capacity?: number;
          category?: string;
          cover?: string | null;
          created_at?: string;
          description?: string;
          hidden?: boolean;
          id?: string;
          member_count?: number;
          name?: string;
          owner_id?: string | null;
          photo?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "campus_groups_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "campus_groups_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_preferences: {
        Row: {
          archived: boolean;
          muted: boolean;
          pinned: boolean;
          room: string;
          student: string;
        };
        ComputedFields: never;
        Insert: {
          archived?: boolean;
          muted?: boolean;
          pinned?: boolean;
          room: string;
          student?: string;
        };
        Update: {
          archived?: boolean;
          muted?: boolean;
          pinned?: boolean;
          room?: string;
          student?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_preferences_room_fkey";
            columns: ["room"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_preferences_student_fkey";
            columns: ["student"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_preferences_student_fkey";
            columns: ["student"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      conversations: {
        Row: {
          a: string;
          b: string;
          cancelled: boolean;
          declined: boolean;
          hidden: boolean;
          id: string;
          matched: boolean;
          replied: boolean;
          requested: boolean;
          starter: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          a: string;
          b: string;
          cancelled?: boolean;
          declined?: boolean;
          hidden?: boolean;
          id?: string;
          matched?: boolean;
          replied?: boolean;
          requested?: boolean;
          starter: string;
          updated_at?: string;
        };
        Update: {
          a?: string;
          b?: string;
          cancelled?: boolean;
          declined?: boolean;
          hidden?: boolean;
          id?: string;
          matched?: boolean;
          replied?: boolean;
          requested?: boolean;
          starter?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "conversations_a_fkey";
            columns: ["a"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversations_a_fkey";
            columns: ["a"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversations_b_fkey";
            columns: ["b"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversations_b_fkey";
            columns: ["b"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      group_members: {
        Row: {
          group_id: string;
          joined_at: string;
          moderator: boolean;
          state: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          group_id: string;
          joined_at?: string;
          moderator?: boolean;
          state?: string;
          user_id?: string;
        };
        Update: {
          group_id?: string;
          joined_at?: string;
          moderator?: boolean;
          state?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "campus_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_members_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "group_directory";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      group_messages: {
        Row: {
          announcement: boolean;
          body: string;
          created_at: string;
          group_id: string;
          id: string;
          media: string | null;
          mentioned: string | null;
          parent: string | null;
          pinned: boolean;
          reactions: NonNullable<Json>;
          removed: boolean;
          sender: string;
          sender_name: string;
        };
        ComputedFields: never;
        Insert: {
          announcement?: boolean;
          body: string;
          created_at?: string;
          group_id: string;
          id: string;
          media?: string | null;
          mentioned?: string | null;
          parent?: string | null;
          pinned?: boolean;
          reactions?: NonNullable<Json>;
          removed?: boolean;
          sender?: string;
          sender_name: string;
        };
        Update: {
          announcement?: boolean;
          body?: string;
          created_at?: string;
          group_id?: string;
          id?: string;
          media?: string | null;
          mentioned?: string | null;
          parent?: string | null;
          pinned?: boolean;
          reactions?: NonNullable<Json>;
          removed?: boolean;
          sender?: string;
          sender_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_messages_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "campus_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_messages_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "group_directory";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_messages_mentioned_fkey";
            columns: ["mentioned"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_messages_mentioned_fkey";
            columns: ["mentioned"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_messages_parent_fkey";
            columns: ["parent"];
            isOneToOne: false;
            referencedRelation: "group_messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_messages_sender_fkey";
            columns: ["sender"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_messages_sender_fkey";
            columns: ["sender"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      matches: {
        Row: {
          conversation_id: string;
          created_at: string;
        };
        ComputedFields: never;
        Insert: {
          conversation_id: string;
          created_at?: string;
        };
        Update: {
          conversation_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "matches_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: true;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          attachment: string | null;
          body: string | null;
          conversation_id: string;
          created_at: string;
          delivered_at: string | null;
          edited_at: string | null;
          expires_at: string | null;
          file_kind: string | null;
          id: string;
          image: string | null;
          opened_at: string | null;
          reactions: NonNullable<Json>;
          removed_at: string | null;
          reply_to: string | null;
          revision: number;
          seen_at: string | null;
          sender: string;
          snap_once: boolean | null;
        };
        ComputedFields: never;
        Insert: {
          attachment?: string | null;
          body?: string | null;
          conversation_id: string;
          created_at?: string;
          delivered_at?: string | null;
          edited_at?: string | null;
          expires_at?: string | null;
          file_kind?: string | null;
          id: string;
          image?: string | null;
          opened_at?: string | null;
          reactions?: NonNullable<Json>;
          removed_at?: string | null;
          reply_to?: string | null;
          revision?: number;
          seen_at?: string | null;
          sender: string;
          snap_once?: boolean | null;
        };
        Update: {
          attachment?: string | null;
          body?: string | null;
          conversation_id?: string;
          created_at?: string;
          delivered_at?: string | null;
          edited_at?: string | null;
          expires_at?: string | null;
          file_kind?: string | null;
          id?: string;
          image?: string | null;
          opened_at?: string | null;
          reactions?: NonNullable<Json>;
          removed_at?: string | null;
          reply_to?: string | null;
          revision?: number;
          seen_at?: string | null;
          sender?: string;
          snap_once?: boolean | null;
        };
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_reply_to_fkey";
            columns: ["reply_to"];
            isOneToOne: false;
            referencedRelation: "messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_sender_fkey";
            columns: ["sender"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_sender_fkey";
            columns: ["sender"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notification_settings: {
        Row: {
          group: boolean;
          message: boolean;
          request: boolean;
          security: boolean;
          story: boolean;
          student: string;
        };
        ComputedFields: never;
        Insert: {
          group?: boolean;
          message?: boolean;
          request?: boolean;
          security?: boolean;
          story?: boolean;
          student?: string;
        };
        Update: {
          group?: boolean;
          message?: boolean;
          request?: boolean;
          security?: boolean;
          story?: boolean;
          student?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_settings_student_fkey";
            columns: ["student"];
            isOneToOne: true;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notification_settings_student_fkey";
            columns: ["student"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          actor: string | null;
          category: string;
          created_at: string;
          id: string;
          link: string;
          recipient: string;
          seen: boolean;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          actor?: string | null;
          category: string;
          created_at?: string;
          id?: string;
          link: string;
          recipient: string;
          seen?: boolean;
          title: string;
        };
        Update: {
          actor?: string | null;
          category?: string;
          created_at?: string;
          id?: string;
          link?: string;
          recipient?: string;
          seen?: boolean;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_actor_fkey";
            columns: ["actor"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_actor_fkey";
            columns: ["actor"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_recipient_fkey";
            columns: ["recipient"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_recipient_fkey";
            columns: ["recipient"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          admin_scope: string;
          affiliation: string | null;
          age: number | null;
          avatar: string | null;
          bio: string | null;
          campus: string | null;
          course: string | null;
          deactivated_at: string | null;
          discovery_paused: boolean;
          email: string;
          graduation_year: number | null;
          hobbies: string[] | null;
          id: string;
          instagram: string | null;
          is_admin: boolean;
          linkedin: string | null;
          name: string | null;
          onboarding_complete: boolean | null;
          restricted_until: string | null;
        };
        ComputedFields: never;
        Insert: {
          admin_scope?: string;
          affiliation?: string | null;
          age?: number | null;
          avatar?: string | null;
          bio?: string | null;
          campus?: string | null;
          course?: string | null;
          deactivated_at?: string | null;
          discovery_paused?: boolean;
          email?: string;
          graduation_year?: number | null;
          hobbies?: string[] | null;
          id: string;
          instagram?: string | null;
          is_admin?: boolean;
          linkedin?: string | null;
          name?: string | null;
          onboarding_complete?: never;
          restricted_until?: string | null;
        };
        Update: {
          admin_scope?: string;
          affiliation?: string | null;
          age?: number | null;
          avatar?: string | null;
          bio?: string | null;
          campus?: string | null;
          course?: string | null;
          deactivated_at?: string | null;
          discovery_paused?: boolean;
          email?: string;
          graduation_year?: number | null;
          hobbies?: string[] | null;
          id?: string;
          instagram?: string | null;
          is_admin?: boolean;
          linkedin?: string | null;
          name?: string | null;
          onboarding_complete?: never;
          restricted_until?: string | null;
        };
        Relationships: [];
      };
      safety_cases: {
        Row: {
          created_at: string;
          evidence: string | null;
          id: string;
          kind: string;
          outcome: string | null;
          reason: string;
          reporter: string | null;
          resolved_at: string | null;
          reviewer: string | null;
          subject: string | null;
          target: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          evidence?: string | null;
          id?: string;
          kind: string;
          outcome?: string | null;
          reason: string;
          reporter?: string | null;
          resolved_at?: string | null;
          reviewer?: string | null;
          subject?: string | null;
          target: string;
        };
        Update: {
          created_at?: string;
          evidence?: string | null;
          id?: string;
          kind?: string;
          outcome?: string | null;
          reason?: string;
          reporter?: string | null;
          resolved_at?: string | null;
          reviewer?: string | null;
          subject?: string | null;
          target?: string;
        };
        Relationships: [
          {
            foreignKeyName: "safety_cases_reporter_fkey";
            columns: ["reporter"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "safety_cases_reporter_fkey";
            columns: ["reporter"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "safety_cases_reviewer_fkey";
            columns: ["reviewer"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "safety_cases_reviewer_fkey";
            columns: ["reviewer"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "safety_cases_subject_fkey";
            columns: ["subject"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "safety_cases_subject_fkey";
            columns: ["subject"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      site_settings: {
        Row: {
          announcement: string;
          maintenance: boolean;
          new_groups: boolean;
          singleton: boolean;
          stories: boolean;
        };
        ComputedFields: never;
        Insert: {
          announcement?: string;
          maintenance?: boolean;
          new_groups?: boolean;
          singleton?: boolean;
          stories?: boolean;
        };
        Update: {
          announcement?: string;
          maintenance?: boolean;
          new_groups?: boolean;
          singleton?: boolean;
          stories?: boolean;
        };
        Relationships: [];
      };
      stories: {
        Row: {
          audience: string;
          author: string;
          caption: string;
          created_at: string;
          expires_at: string;
          id: string;
          kind: string;
          media: string | null;
          removed: boolean;
        };
        ComputedFields: never;
        Insert: {
          audience?: string;
          author?: string;
          caption: string;
          created_at?: string;
          expires_at?: string;
          id: string;
          kind: string;
          media?: string | null;
          removed?: boolean;
        };
        Update: {
          audience?: string;
          author?: string;
          caption?: string;
          created_at?: string;
          expires_at?: string;
          id?: string;
          kind?: string;
          media?: string | null;
          removed?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "stories_author_fkey";
            columns: ["author"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "stories_author_fkey";
            columns: ["author"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      swipes: {
        Row: {
          created_at: string;
          direction: string;
          last_request_at: string | null;
          round_id: string;
          swiper_id: string;
          target_id: string;
          withdrawn: boolean;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          direction: string;
          last_request_at?: string | null;
          round_id: string;
          swiper_id: string;
          target_id: string;
          withdrawn?: boolean;
        };
        Update: {
          created_at?: string;
          direction?: string;
          last_request_at?: string | null;
          round_id?: string;
          swiper_id?: string;
          target_id?: string;
          withdrawn?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "swipes_swiper_id_fkey";
            columns: ["swiper_id"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "swipes_swiper_id_fkey";
            columns: ["swiper_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "swipes_target_id_fkey";
            columns: ["target_id"];
            isOneToOne: false;
            referencedRelation: "admin_dashboard";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "swipes_target_id_fkey";
            columns: ["target_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      admin_dashboard: {
        Row: {
          id: string | null;
        };
        ComputedFields: never;
        Insert: {
          id?: string | null;
        };
        Update: {
          id?: string | null;
        };
        Relationships: [];
      };
      group_directory: {
        Row: {
          approval_required: boolean | null;
          capacity: number | null;
          category: string | null;
          cover: string | null;
          description: string | null;
          id: string | null;
          joined_at: string | null;
          member_count: number | null;
          membership_state: string | null;
          moderator: boolean | null;
          name: string | null;
          owner: boolean | null;
          photo: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      acknowledge: { Args: { p_open: string }; Returns: undefined };
      close_room: {
        Args: { p_block: boolean; p_room: string };
        Returns: undefined;
      };
      deactivate_my_account: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      decide_case: {
        Args: { p_action: string; p_case: string };
        Returns: boolean;
      };
      deck: {
        Args: { p_queued: string[]; p_round: string };
        Returns: {
          age: number;
          avatar: string;
          course: string;
          hobbies: string[];
          id: string;
          name: string;
        }[];
      };
      explore: {
        Args: {
          p_campus: string;
          p_course: string;
          p_hobby: string;
          p_max: number;
          p_min: number;
          p_queued: string[];
          p_round: string;
        };
        Returns: Json[];
      };
      export_records: {
        Args: { p_after?: string; p_section: string };
        Returns: {
          cursor_id: string;
          record_data: Json;
        }[];
      };
      group_action: {
        Args: { p_action: string; p_group: string; p_target?: string };
        Returns: string;
      };
      group_picture: {
        Args: { p_cover: boolean; p_group: string; p_path: string };
        Returns: boolean;
      };
      group_post_action: {
        Args: { p_action: string; p_id: string };
        Returns: {
          announcement: boolean;
          body: string;
          created_at: string;
          group_id: string;
          id: string;
          media: string | null;
          mentioned: string | null;
          parent: string | null;
          pinned: boolean;
          reactions: NonNullable<Json>;
          removed: boolean;
          sender: string;
          sender_name: string;
        };
        SetofOptions: {
          from: "*";
          to: "group_messages";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      group_roster: {
        Args: { p_group: string };
        Returns: {
          display_name: string;
          member_state: string;
          role_name: string;
          student: string;
        }[];
      };
      inbox: {
        Args: Record<PropertyKey, never>;
        Returns: {
          activity: string;
          matched: boolean;
          person: Json;
          preview: string;
          replied: boolean;
          request_status: string;
          requested: boolean;
          room: string;
          starter: string;
          unread: number;
        }[];
      };
      manage_site: {
        Args: { p_action: string; p_target?: string; p_value?: string };
        Returns: Json;
      };
      message_action: {
        Args: { p_action: string; p_id: string; p_value: string };
        Returns: {
          attachment: string | null;
          body: string | null;
          conversation_id: string;
          created_at: string;
          delivered_at: string | null;
          edited_at: string | null;
          expires_at: string | null;
          file_kind: string | null;
          id: string;
          image: string | null;
          opened_at: string | null;
          reactions: NonNullable<Json>;
          removed_at: string | null;
          reply_to: string | null;
          revision: number;
          seen_at: string | null;
          sender: string;
          snap_once: boolean | null;
        };
        SetofOptions: {
          from: "*";
          to: "messages";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      my_blocks: {
        Args: Record<PropertyKey, never>;
        Returns: {
          display_name: string;
          user_id: string;
        }[];
      };
      open_snap: { Args: { p_id: string }; Returns: Json };
      publish_story: {
        Args: {
          p_caption: string;
          p_id: string;
          p_kind: string;
          p_selected?: string[];
        };
        Returns: string;
      };
      reactivate_my_account: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      respond_to_chat_request: {
        Args: { p_accept: boolean; p_room: string };
        Returns: boolean;
      };
      retract_swipe: {
        Args: { p_room: string; p_round: string; p_target: string };
        Returns: boolean;
      };
      save_profile: {
        Args: {
          p_age: number;
          p_avatar: string;
          p_course: string;
          p_hobbies: string[];
          p_name: string;
        };
        Returns: undefined;
      };
      save_push_device: {
        Args: { p_device: Json; p_enable: boolean };
        Returns: boolean;
      };
      save_student_profile: {
        Args: {
          p_affiliation: string;
          p_age: number;
          p_avatar: string;
          p_bio: string;
          p_campus: string;
          p_course: string;
          p_graduation_year: number;
          p_hobbies: string[];
          p_instagram: string;
          p_linkedin: string;
          p_name: string;
        };
        Returns: undefined;
      };
      send_attachment: {
        Args: {
          p_id: string;
          p_kind: string;
          p_label: string;
          p_parent: string;
          p_room: string;
        };
        Returns: {
          attachment: string | null;
          body: string | null;
          conversation_id: string;
          created_at: string;
          delivered_at: string | null;
          edited_at: string | null;
          expires_at: string | null;
          file_kind: string | null;
          id: string;
          image: string | null;
          opened_at: string | null;
          reactions: NonNullable<Json>;
          removed_at: string | null;
          reply_to: string | null;
          revision: number;
          seen_at: string | null;
          sender: string;
          snap_once: boolean | null;
        };
        SetofOptions: {
          from: "*";
          to: "messages";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      send_message: {
        Args: { p_body: string; p_id: string; p_image: string; p_room: string };
        Returns: {
          attachment: string | null;
          body: string | null;
          conversation_id: string;
          created_at: string;
          delivered_at: string | null;
          edited_at: string | null;
          expires_at: string | null;
          file_kind: string | null;
          id: string;
          image: string | null;
          opened_at: string | null;
          reactions: NonNullable<Json>;
          removed_at: string | null;
          reply_to: string | null;
          revision: number;
          seen_at: string | null;
          sender: string;
          snap_once: boolean | null;
        };
        SetofOptions: {
          from: "*";
          to: "messages";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      send_reply: {
        Args: {
          p_body: string;
          p_id: string;
          p_image: string;
          p_parent: string;
          p_room: string;
        };
        Returns: {
          attachment: string | null;
          body: string | null;
          conversation_id: string;
          created_at: string;
          delivered_at: string | null;
          edited_at: string | null;
          expires_at: string | null;
          file_kind: string | null;
          id: string;
          image: string | null;
          opened_at: string | null;
          reactions: NonNullable<Json>;
          removed_at: string | null;
          reply_to: string | null;
          revision: number;
          seen_at: string | null;
          sender: string;
          snap_once: boolean | null;
        };
        SetofOptions: {
          from: "*";
          to: "messages";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      send_snap: {
        Args: {
          p_base64: string;
          p_id: string;
          p_mime: string;
          p_once: boolean;
          p_room: string;
        };
        Returns: {
          attachment: string | null;
          body: string | null;
          conversation_id: string;
          created_at: string;
          delivered_at: string | null;
          edited_at: string | null;
          expires_at: string | null;
          file_kind: string | null;
          id: string;
          image: string | null;
          opened_at: string | null;
          reactions: NonNullable<Json>;
          removed_at: string | null;
          reply_to: string | null;
          revision: number;
          seen_at: string | null;
          sender: string;
          snap_once: boolean | null;
        };
        SetofOptions: {
          from: "*";
          to: "messages";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      story_action: {
        Args: { p_action: string; p_id: string; p_value?: string };
        Returns: Json;
      };
      submit_case: {
        Args: { p_kind: string; p_reason: string; p_target: string };
        Returns: string;
      };
      swipe: {
        Args: { p_direction: string; p_round: string; p_target: string };
        Returns: Json;
      };
      unblock_student: { Args: { p_target: string }; Returns: boolean };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;

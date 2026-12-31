// Generated from the Supabase public schema. Regenerate after schema changes.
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
            referencedRelation: "profiles";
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
          created_at: string;
          description: string;
          id: string;
          member_count: number;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string;
          id?: string;
          member_count?: number;
          name: string;
        };
        Update: {
          created_at?: string;
          description?: string;
          id?: string;
          member_count?: number;
          name?: string;
        };
        Relationships: [];
      };
      conversations: {
        Row: {
          a: string;
          b: string;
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
            referencedRelation: "profiles";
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
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          group_id: string;
          joined_at?: string;
          user_id?: string;
        };
        Update: {
          group_id?: string;
          joined_at?: string;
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
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      group_messages: {
        Row: {
          body: string;
          created_at: string;
          group_id: string;
          id: string;
          sender: string;
          sender_name: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          group_id: string;
          id: string;
          sender?: string;
          sender_name: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          group_id?: string;
          id?: string;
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
          body: string | null;
          conversation_id: string;
          created_at: string;
          delivered_at: string | null;
          id: string;
          image: string | null;
          seen_at: string | null;
          sender: string;
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          conversation_id: string;
          created_at?: string;
          delivered_at?: string | null;
          id: string;
          image?: string | null;
          seen_at?: string | null;
          sender: string;
        };
        Update: {
          body?: string | null;
          conversation_id?: string;
          created_at?: string;
          delivered_at?: string | null;
          id?: string;
          image?: string | null;
          seen_at?: string | null;
          sender?: string;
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
            foreignKeyName: "messages_sender_fkey";
            columns: ["sender"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          age: number | null;
          avatar: string | null;
          course: string | null;
          deactivated_at: string | null;
          email: string;
          hobbies: string[] | null;
          id: string;
          name: string | null;
          onboarding_complete: boolean | null;
        };
        ComputedFields: never;
        Insert: {
          age?: number | null;
          avatar?: string | null;
          course?: string | null;
          deactivated_at?: string | null;
          email?: string;
          hobbies?: string[] | null;
          id: string;
          name?: string | null;
          onboarding_complete?: never;
        };
        Update: {
          age?: number | null;
          avatar?: string | null;
          course?: string | null;
          deactivated_at?: string | null;
          email?: string;
          hobbies?: string[] | null;
          id?: string;
          name?: string | null;
          onboarding_complete?: never;
        };
        Relationships: [];
      };
      swipes: {
        Row: {
          created_at: string;
          direction: string;
          round_id: string;
          swiper_id: string;
          target_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          direction: string;
          round_id: string;
          swiper_id: string;
          target_id: string;
        };
        Update: {
          created_at?: string;
          direction?: string;
          round_id?: string;
          swiper_id?: string;
          target_id?: string;
        };
        Relationships: [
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
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      group_directory: {
        Row: {
          description: string | null;
          id: string | null;
          joined_at: string | null;
          member_count: number | null;
          name: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      account_storage: {
        Args: { p_user: string };
        Returns: {
          bucket_id: string;
          name: string;
        }[];
      };
      acknowledge: { Args: { p_open: string }; Returns: undefined };
      close_room: {
        Args: { p_block: boolean; p_room: string };
        Returns: undefined;
      };
      deactivate_my_account: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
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
      operator_status: { Args: Record<PropertyKey, never>; Returns: string };
      reactivate_my_account: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      recovery_command: { Args: { args: Json; op: string }; Returns: Json };
      respond_to_chat_request: {
        Args: { p_accept: boolean; p_room: string };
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
      send_message: {
        Args: { p_body: string; p_id: string; p_image: string; p_room: string };
        Returns: {
          body: string | null;
          conversation_id: string;
          created_at: string;
          delivered_at: string | null;
          id: string;
          image: string | null;
          seen_at: string | null;
          sender: string;
        };
        SetofOptions: {
          from: "*";
          to: "messages";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      swipe: {
        Args: { p_direction: string; p_round: string; p_target: string };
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

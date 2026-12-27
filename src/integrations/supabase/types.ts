export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      appointments: {
        Row: {
          clinic_id: string;
          created_at: string;
          dentist_id: string;
          duration_minutes: number;
          id: string;
          notes: string;
          patient_id: string;
          scheduled_at: string;
          status: Database["public"]["Enums"]["appointment_status"];
          treatment_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          clinic_id: string;
          created_at?: string;
          dentist_id: string;
          duration_minutes?: number;
          id?: string;
          notes?: string;
          patient_id: string;
          scheduled_at: string;
          status?: Database["public"]["Enums"]["appointment_status"];
          treatment_id?: string | null;
          updated_at?: string;
        };
        Update: {
          clinic_id?: string;
          created_at?: string;
          dentist_id?: string;
          duration_minutes?: number;
          id?: string;
          notes?: string;
          patient_id?: string;
          scheduled_at?: string;
          status?: Database["public"]["Enums"]["appointment_status"];
          treatment_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "appointments_clinic_id_dentist_id_fkey";
            columns: ["clinic_id", "dentist_id"];
            isOneToOne: false;
            referencedRelation: "dentists";
            referencedColumns: ["clinic_id", "id"];
          },
          {
            foreignKeyName: "appointments_clinic_id_fkey";
            columns: ["clinic_id"];
            isOneToOne: false;
            referencedRelation: "clinics";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "appointments_clinic_id_patient_id_fkey";
            columns: ["clinic_id", "patient_id"];
            isOneToOne: false;
            referencedRelation: "patients";
            referencedColumns: ["clinic_id", "id"];
          },
          {
            foreignKeyName: "appointments_clinic_id_treatment_id_fkey";
            columns: ["clinic_id", "treatment_id"];
            isOneToOne: false;
            referencedRelation: "treatments";
            referencedColumns: ["clinic_id", "id"];
          },
        ];
      };
      clinic_activity: {
        Row: {
          actor_user_id: string | null;
          clinic_id: string;
          created_at: string;
          entity_id: string | null;
          event_type: string;
          id: string;
          summary: string;
        };
        ComputedFields: never;
        Insert: {
          actor_user_id?: string | null;
          clinic_id: string;
          created_at?: string;
          entity_id?: string | null;
          event_type: string;
          id?: string;
          summary: string;
        };
        Update: {
          actor_user_id?: string | null;
          clinic_id?: string;
          created_at?: string;
          entity_id?: string | null;
          event_type?: string;
          id?: string;
          summary?: string;
        };
        Relationships: [
          {
            foreignKeyName: "clinic_activity_clinic_id_fkey";
            columns: ["clinic_id"];
            isOneToOne: false;
            referencedRelation: "clinics";
            referencedColumns: ["id"];
          },
        ];
      };
      clinic_invites: {
        Row: {
          accepted_at: string | null;
          clinic_id: string;
          created_at: string;
          expires_at: string;
          id: string;
          invited_by: string;
          invited_email: string;
          status: string;
          token: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          clinic_id: string;
          created_at?: string;
          expires_at?: string;
          id?: string;
          invited_by: string;
          invited_email: string;
          status?: string;
          token: string;
        };
        Update: {
          accepted_at?: string | null;
          clinic_id?: string;
          created_at?: string;
          expires_at?: string;
          id?: string;
          invited_by?: string;
          invited_email?: string;
          status?: string;
          token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "clinic_invites_clinic_id_fkey";
            columns: ["clinic_id"];
            isOneToOne: false;
            referencedRelation: "clinics";
            referencedColumns: ["id"];
          },
        ];
      };
      clinic_memberships: {
        Row: {
          clinic_id: string;
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["clinic_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          clinic_id: string;
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["clinic_role"];
          user_id: string;
        };
        Update: {
          clinic_id?: string;
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["clinic_role"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "clinic_memberships_clinic_id_fkey";
            columns: ["clinic_id"];
            isOneToOne: false;
            referencedRelation: "clinics";
            referencedColumns: ["id"];
          },
        ];
      };
      clinics: {
        Row: {
          closing_time: string;
          created_at: string;
          id: string;
          name: string;
          opening_time: string;
          owner_id: string;
          timezone: string;
          updated_at: string;
          working_days: number[];
        };
        ComputedFields: never;
        Insert: {
          closing_time?: string;
          created_at?: string;
          id?: string;
          name: string;
          opening_time?: string;
          owner_id: string;
          timezone?: string;
          updated_at?: string;
          working_days?: number[];
        };
        Update: {
          closing_time?: string;
          created_at?: string;
          id?: string;
          name?: string;
          opening_time?: string;
          owner_id?: string;
          timezone?: string;
          updated_at?: string;
          working_days?: number[];
        };
        Relationships: [];
      };
      dentists: {
        Row: {
          clinic_id: string;
          created_at: string;
          full_name: string;
          id: string;
          is_active: boolean;
          phone: string;
          specialization: string;
          updated_at: string;
          working_days: number[];
        };
        ComputedFields: never;
        Insert: {
          clinic_id: string;
          created_at?: string;
          full_name: string;
          id?: string;
          is_active?: boolean;
          phone: string;
          specialization?: string;
          updated_at?: string;
          working_days?: number[];
        };
        Update: {
          clinic_id?: string;
          created_at?: string;
          full_name?: string;
          id?: string;
          is_active?: boolean;
          phone?: string;
          specialization?: string;
          updated_at?: string;
          working_days?: number[];
        };
        Relationships: [
          {
            foreignKeyName: "dentists_clinic_id_fkey";
            columns: ["clinic_id"];
            isOneToOne: false;
            referencedRelation: "clinics";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_items: {
        Row: {
          clinic_id: string;
          created_at: string;
          description: string;
          id: string;
          invoice_id: string;
          quantity: number;
          treatment_record_id: string | null;
          unit_price: number;
        };
        ComputedFields: never;
        Insert: {
          clinic_id: string;
          created_at?: string;
          description: string;
          id?: string;
          invoice_id: string;
          quantity?: number;
          treatment_record_id?: string | null;
          unit_price: number;
        };
        Update: {
          clinic_id?: string;
          created_at?: string;
          description?: string;
          id?: string;
          invoice_id?: string;
          quantity?: number;
          treatment_record_id?: string | null;
          unit_price?: number;
        };
        Relationships: [
          {
            foreignKeyName: "invoice_items_clinic_id_fkey";
            columns: ["clinic_id"];
            isOneToOne: false;
            referencedRelation: "clinics";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoice_items_clinic_id_invoice_id_fkey";
            columns: ["clinic_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["clinic_id", "id"];
          },
          {
            foreignKeyName: "invoice_items_clinic_id_treatment_record_id_fkey";
            columns: ["clinic_id", "treatment_record_id"];
            isOneToOne: false;
            referencedRelation: "treatment_records";
            referencedColumns: ["clinic_id", "id"];
          },
        ];
      };
      invoices: {
        Row: {
          clinic_id: string;
          created_at: string;
          created_by: string | null;
          due_date: string | null;
          id: string;
          invoice_date: string;
          invoice_number: string;
          notes: string;
          paid_amount: number;
          patient_id: string;
          total_amount: number;
        };
        ComputedFields: never;
        Insert: {
          clinic_id: string;
          created_at?: string;
          created_by?: string | null;
          due_date?: string | null;
          id?: string;
          invoice_date?: string;
          invoice_number: string;
          notes?: string;
          paid_amount?: number;
          patient_id: string;
          total_amount: number;
        };
        Update: {
          clinic_id?: string;
          created_at?: string;
          created_by?: string | null;
          due_date?: string | null;
          id?: string;
          invoice_date?: string;
          invoice_number?: string;
          notes?: string;
          paid_amount?: number;
          patient_id?: string;
          total_amount?: number;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_clinic_id_fkey";
            columns: ["clinic_id"];
            isOneToOne: false;
            referencedRelation: "clinics";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_clinic_id_patient_id_fkey";
            columns: ["clinic_id", "patient_id"];
            isOneToOne: false;
            referencedRelation: "patients";
            referencedColumns: ["clinic_id", "id"];
          },
        ];
      };
      patients: {
        Row: {
          age: number | null;
          allergies: string;
          clinic_id: string;
          created_at: string;
          full_name: string;
          gender: string;
          id: string;
          medical_conditions: string;
          notes: string;
          phone: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          age?: number | null;
          allergies?: string;
          clinic_id: string;
          created_at?: string;
          full_name: string;
          gender?: string;
          id?: string;
          medical_conditions?: string;
          notes?: string;
          phone: string;
          updated_at?: string;
        };
        Update: {
          age?: number | null;
          allergies?: string;
          clinic_id?: string;
          created_at?: string;
          full_name?: string;
          gender?: string;
          id?: string;
          medical_conditions?: string;
          notes?: string;
          phone?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "patients_clinic_id_fkey";
            columns: ["clinic_id"];
            isOneToOne: false;
            referencedRelation: "clinics";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount: number;
          clinic_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          invoice_id: string;
          method: Database["public"]["Enums"]["payment_method"];
          notes: string;
          paid_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          clinic_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          invoice_id: string;
          method: Database["public"]["Enums"]["payment_method"];
          notes?: string;
          paid_at?: string;
        };
        Update: {
          amount?: number;
          clinic_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          invoice_id?: string;
          method?: Database["public"]["Enums"]["payment_method"];
          notes?: string;
          paid_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_clinic_id_fkey";
            columns: ["clinic_id"];
            isOneToOne: false;
            referencedRelation: "clinics";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_clinic_id_invoice_id_fkey";
            columns: ["clinic_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["clinic_id", "id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string;
          phone: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name: string;
          phone?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          display_name?: string;
          phone?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      treatment_records: {
        Row: {
          appointment_id: string | null;
          clinic_id: string;
          created_at: string;
          dentist_id: string;
          id: string;
          notes: string;
          patient_id: string;
          price_at_time: number;
          treated_at: string;
          treatment_id: string;
        };
        ComputedFields: never;
        Insert: {
          appointment_id?: string | null;
          clinic_id: string;
          created_at?: string;
          dentist_id: string;
          id?: string;
          notes?: string;
          patient_id: string;
          price_at_time: number;
          treated_at?: string;
          treatment_id: string;
        };
        Update: {
          appointment_id?: string | null;
          clinic_id?: string;
          created_at?: string;
          dentist_id?: string;
          id?: string;
          notes?: string;
          patient_id?: string;
          price_at_time?: number;
          treated_at?: string;
          treatment_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "treatment_records_clinic_id_appointment_id_fkey";
            columns: ["clinic_id", "appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["clinic_id", "id"];
          },
          {
            foreignKeyName: "treatment_records_clinic_id_dentist_id_fkey";
            columns: ["clinic_id", "dentist_id"];
            isOneToOne: false;
            referencedRelation: "dentists";
            referencedColumns: ["clinic_id", "id"];
          },
          {
            foreignKeyName: "treatment_records_clinic_id_fkey";
            columns: ["clinic_id"];
            isOneToOne: false;
            referencedRelation: "clinics";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "treatment_records_clinic_id_patient_id_fkey";
            columns: ["clinic_id", "patient_id"];
            isOneToOne: false;
            referencedRelation: "patients";
            referencedColumns: ["clinic_id", "id"];
          },
          {
            foreignKeyName: "treatment_records_clinic_id_treatment_id_fkey";
            columns: ["clinic_id", "treatment_id"];
            isOneToOne: false;
            referencedRelation: "treatments";
            referencedColumns: ["clinic_id", "id"];
          },
        ];
      };
      treatments: {
        Row: {
          clinic_id: string;
          created_at: string;
          description: string;
          duration_minutes: number;
          id: string;
          is_active: boolean;
          name: string;
          price: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          clinic_id: string;
          created_at?: string;
          description?: string;
          duration_minutes?: number;
          id?: string;
          is_active?: boolean;
          name: string;
          price: number;
          updated_at?: string;
        };
        Update: {
          clinic_id?: string;
          created_at?: string;
          description?: string;
          duration_minutes?: number;
          id?: string;
          is_active?: boolean;
          name?: string;
          price?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "treatments_clinic_id_fkey";
            columns: ["clinic_id"];
            isOneToOne: false;
            referencedRelation: "clinics";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      create_invoice: {
        Args: { _patient_id: string; _record_ids: string[]; _due_date?: string; _notes?: string };
        Returns: string;
      };
      clinic_outstanding_total: {
        Args: { _clinic_id: string };
        Returns: number;
      };
      has_clinic_access: {
        Args: { _clinic_id: string; _owner_only?: boolean };
        Returns: boolean;
      };
      owner_shares_clinic_with: {
        Args: { _target_user: string };
        Returns: boolean;
      };
    };
    Enums: {
      appointment_status: "Scheduled" | "Completed" | "Cancelled";
      clinic_role: "owner" | "receptionist";
      payment_method: "Cash" | "UPI" | "Card";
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
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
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
  public: {
    Enums: {
      appointment_status: ["Scheduled", "Completed", "Cancelled"],
      clinic_role: ["owner", "receptionist"],
      payment_method: ["Cash", "UPI", "Card"],
    },
  },
} as const;

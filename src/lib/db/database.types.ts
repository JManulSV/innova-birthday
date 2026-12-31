
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "client_companies": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"name": string,"notes": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name": string,"notes"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name"?: string,"notes"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"clients": {
                  Row: {
                    "active": boolean,"birth_date": string,"birth_month": number | null,"client_company_id": string | null,"created_at": string,"email": string | null,"full_name": string,"gender": Database["public"]['Enums']["gender"],"id": string,"internal_company_id": string,"notes": string | null,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"birth_date": string,"birth_month"?: never,"client_company_id"?: string | null,"created_at"?: string,"email"?: string | null,"full_name": string,"gender"?: Database["public"]['Enums']["gender"],"id"?: string,"internal_company_id": string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"birth_date"?: string,"birth_month"?: never,"client_company_id"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string,"gender"?: Database["public"]['Enums']["gender"],"id"?: string,"internal_company_id"?: string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "clients_client_company_id_fkey"
      columns: ["client_company_id"]
isOneToOne: false
      referencedRelation: "client_companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "clients_internal_company_id_fkey"
      columns: ["internal_company_id"]
isOneToOne: false
      referencedRelation: "internal_companies"
      referencedColumns: ["id"]
    }
                  ]
                },"email_log": {
                  Row: {
                    "client_id": string | null,"error": string | null,"id": string,"period_start": string | null,"provider_id": string | null,"recipient": string,"sent_at": string,"status": Database["public"]['Enums']["send_status"],"target_date": string | null,"type": Database["public"]['Enums']["email_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id"?: string | null,"error"?: string | null,"id"?: string,"period_start"?: string | null,"provider_id"?: string | null,"recipient": string,"sent_at"?: string,"status": Database["public"]['Enums']["send_status"],"target_date"?: string | null,"type": Database["public"]['Enums']["email_type"]
                  }
                  Update: {
                    "client_id"?: string | null,"error"?: string | null,"id"?: string,"period_start"?: string | null,"provider_id"?: string | null,"recipient"?: string,"sent_at"?: string,"status"?: Database["public"]['Enums']["send_status"],"target_date"?: string | null,"type"?: Database["public"]['Enums']["email_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "email_log_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    }
                  ]
                },"holidays": {
                  Row: {
                    "created_at": string,"date": string,"kind": Database["public"]['Enums']["holiday_kind"],"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date": string,"kind"?: Database["public"]['Enums']["holiday_kind"],"name": string
                  }
                  Update: {
                    "created_at"?: string,"date"?: string,"kind"?: Database["public"]['Enums']["holiday_kind"],"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"internal_companies": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"settings": {
                  Row: {
                    "id": number,"notify_email": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: number,"notify_email": string,"updated_at"?: string
                  }
                  Update: {
                    "id"?: number,"notify_email"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"templates": {
                  Row: {
                    "active": boolean,"audience": Database["public"]['Enums']["audience"],"background_path": string,"config": Json | null,"created_at": string,"id": string,"internal_company_id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"audience": Database["public"]['Enums']["audience"],"background_path": string,"config"?: Json | null,"created_at"?: string,"id"?: string,"internal_company_id": string,"name": string
                  }
                  Update: {
                    "active"?: boolean,"audience"?: Database["public"]['Enums']["audience"],"background_path"?: string,"config"?: Json | null,"created_at"?: string,"id"?: string,"internal_company_id"?: string,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "templates_internal_company_id_fkey"
      columns: ["internal_company_id"]
isOneToOne: false
      referencedRelation: "internal_companies"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "activate_template":
{ Args: { "p_id": string,"p_replace_id"?: string }; Returns: boolean
                           },
"create_template":
{ Args: { "p_audience": Database["public"]['Enums']["audience"],"p_background_path": string,"p_internal_company_id": string,"p_name": string,"p_replace_id"?: string }; Returns: string
                           },
"delete_client_company":
{ Args: { "p_id": string }; Returns: number
                           },
"delete_internal_company":
{ Args: { "p_id": string }; Returns: {
              "background_paths": (string)[],"deleted_clients": number
            }[]
                           }
          }
          Enums: {
            "audience": "female"|"male"|"universal","email_type": "manual"|"daily"|"weekly"|"monthly","gender": "female"|"male"|"unspecified","holiday_kind": "official"|"company","send_status": "sent"|"failed"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "audience": ["female", "male", "universal"],"email_type": ["manual", "daily", "weekly", "monthly"],"gender": ["female", "male", "unspecified"],"holiday_kind": ["official", "company"],"send_status": ["sent", "failed"]
          }
        }
} as const

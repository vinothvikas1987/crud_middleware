// Type definitions for database tables

export interface Student {
  id?: number;
  guardian_id: number;
  full_name: string;
  date_of_birth: string;
  gender?: string;
  birth_place?: string;
  mother_tongue?: string;
  aadhaar_number_encrypted?: string;
  birth_certificate_number_encrypted?: string;
  blood_group?: string;
  toilet_training_status?: string;
  allergies_and_habits?: string;
  special_needs_notes?: string;
  application_id?: string;
  id_card_url?: string;
  program_type?: string;
  academic_year?: string;
  alternate_phone_flag?: boolean;
  is_active?: boolean;
  created_at?: string;
  deleted_at?: string | null;
  photo_url?: string;
}

export interface Guardian {
  id?: number;
  parent1_name?: string;
  parent1_occupation?: string;
  parent1_phone?: string;
  parent2_name?: string;
  parent2_occupation?: string;
  parent2_phone?: string;
  primary_contact_email: string;
  email_verified?: boolean;
  guardian_aadhaar_encrypted: string;
  residential_address?: string;
  is_active?: boolean;
  created_at?: string;
  deleted_at?: string | null;
}

export interface StudentFeeTracking {
  id?: number;
  primary_contact_email: string;
  application_id?: string;
  student_name: string;
  total_fee: number;
  fee_paid?: number;
  remaining?: number;
  payment_status?: 'unpaid' | 'partial' | 'paid';
  payment_mode?: string;
  payment_date?: string;
  transaction_id?: string;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface StudentWithGuardian extends Student {
  parent1_name?: string;
  parent1_phone?: string;
  parent2_name?: string;
  parent2_phone?: string;
  residential_address?: string;
}

export interface IDCardData {
  application_id: string;
  student_name: string;
  date_of_birth: string;
  blood_group: string;
  parent1_name?: string;
  parent1_phone?: string;
  parent2_name?: string;
  parent2_phone?: string;
  address?: string;
  validity?: string;
  photo_url?: string;
}

export interface StudentLearningEvaluations {
  id?: number;
  primary_contact_email: string;
  application_id: string;
  student_name: string;
  program_type: string;
  evaluation_date?: string;
  settling_index_score?: number;
  fine_motor_score?: number;
  auditory_visual_score?: number;
  self_dignity_score?: number;
  phonetic_key_score?: number;
  concrete_quantity_score?: number;
  grace_courtesy_score?: number;
  stewardship_score?: number;
  joy_blending_score?: number;
  decimal_system_score?: number;
  living_world_score?: number;
  written_voice_score?: number;
  cognition_score?: number;
  memory_exec_score?: number;
  academics_score?: number;
  self_realization_score?: number;
  social_emotional_score?: number;
  cognitive_math_score?: number;
  language_expression_score?: number;
  life_environment_score?: number;
  motor_skills_score?: number;
  teacher_comment_1?: string;
  teacher_comment_2?: string;
  term_label: string;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export type TableName = 'students' | 'guardians' | 'studentfeetracking' | 'StudentLearningEvaluations';

-- Initial schema setup (if needed)
-- Your tables should already exist in D1, but this is for reference

-- Students table
CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guardian_id INTEGER NOT NULL,
    full_name TEXT NOT NULL,
    date_of_birth DATE NOT NULL,
    gender TEXT,
    birth_place TEXT,
    mother_tongue TEXT,
    aadhaar_number_encrypted TEXT,
    birth_certificate_number_encrypted TEXT,
    blood_group TEXT,
    toilet_training_status TEXT,
    allergies_and_habits TEXT,
    special_needs_notes TEXT,
    application_id TEXT,
    id_card_url TEXT,
    program_type TEXT,
    academic_year TEXT,
    alternate_phone_flag BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    deleted_at DATETIME,
    photo_url TEXT,
    FOREIGN KEY (guardian_id) REFERENCES guardians(id)
);

-- Student Fee Tracking table
CREATE TABLE IF NOT EXISTS studentfeetracking (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    primary_contact_email TEXT NOT NULL,
    application_id TEXT,
    student_name TEXT NOT NULL,
    total_fee INTEGER NOT NULL,
    fee_paid INTEGER DEFAULT 0,
    remaining INTEGER,
    payment_status TEXT DEFAULT 'unpaid',
    payment_mode TEXT,
    payment_date DATETIME,
    transaction_id TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Guardians table
CREATE TABLE IF NOT EXISTS guardians (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    parent1_name TEXT,
    parent1_occupation TEXT,
    parent1_phone TEXT,
    parent2_name TEXT,
    parent2_occupation TEXT,
    parent2_phone TEXT,
    primary_contact_email TEXT NOT NULL,
    email_verified BOOLEAN DEFAULT FALSE,
    guardian_aadhaar_encrypted TEXT NOT NULL,
    residential_address TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    deleted_at DATETIME
);

-- Student Learning Evaluations table
CREATE TABLE IF NOT EXISTS StudentLearningEvaluations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    primary_contact_email TEXT NOT NULL,
    application_id TEXT NOT NULL,
    student_name TEXT NOT NULL,
    program_type TEXT NOT NULL,
    evaluation_date DATE DEFAULT CURRENT_DATE,
    settling_index_score INTEGER,
    fine_motor_score INTEGER,
    auditory_visual_score INTEGER,
    self_dignity_score INTEGER,
    phonetic_key_score INTEGER,
    concrete_quantity_score INTEGER,
    grace_courtesy_score INTEGER,
    stewardship_score INTEGER,
    joy_blending_score INTEGER,
    decimal_system_score INTEGER,
    living_world_score INTEGER,
    written_voice_score INTEGER,
    cognition_score INTEGER,
    memory_exec_score INTEGER,
    academics_score INTEGER,
    self_realization_score INTEGER,
    social_emotional_score INTEGER,
    cognitive_math_score INTEGER,
    language_expression_score INTEGER,
    life_environment_score INTEGER,
    motor_skills_score INTEGER,
    teacher_comment_1 TEXT,
    teacher_comment_2 TEXT,
    term_label TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Index for faster lookups
CREATE INDEX IF NOT EXISTS idx_students_application_id ON students(application_id);
CREATE INDEX IF NOT EXISTS idx_students_guardian_id ON students(guardian_id);
CREATE INDEX IF NOT EXISTS idx_fee_tracking_application_id ON studentfeetracking(application_id);
CREATE INDEX IF NOT EXISTS idx_fee_tracking_email ON studentfeetracking(primary_contact_email);
CREATE INDEX IF NOT EXISTS idx_guardians_email ON guardians(primary_contact_email);

-- Indexes for StudentLearningEvaluations
CREATE INDEX IF NOT EXISTS idx_evaluations_application_id ON StudentLearningEvaluations(application_id);
CREATE INDEX IF NOT EXISTS idx_evaluations_email ON StudentLearningEvaluations(primary_contact_email);
CREATE INDEX IF NOT EXISTS idx_evaluations_term ON StudentLearningEvaluations(term_label);
CREATE INDEX IF NOT EXISTS idx_evaluations_app_term ON StudentLearningEvaluations(application_id, term_label);

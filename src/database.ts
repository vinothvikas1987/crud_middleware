import { D1Database } from '@cloudflare/workers-types';
import { Student, Guardian, StudentFeeTracking, StudentLearningEvaluations, StudentWithGuardian, TableName } from './types';

export class DatabaseService {
  private db: D1Database;

  constructor(db: D1Database) {
    this.db = db;
  }

  // ==================== STUDENTS ====================
  
  async getStudentById(id: number): Promise<Student | null> {
    const result = await this.db.prepare('SELECT * FROM students WHERE id = ? AND is_active = 1')
      .bind(id)
      .first<Student>();
    return result;
  }

  async getStudentByApplicationId(applicationId: string): Promise<StudentWithGuardian | null> {
    const result = await this.db.prepare(`
      SELECT s.*, 
        g.parent1_name, g.parent1_phone,
        g.parent2_name, g.parent2_phone,
        g.residential_address
      FROM students s
      LEFT JOIN guardians g ON s.guardian_id = g.id
      WHERE s.application_id = ? AND s.is_active = 1
    `).bind(applicationId).first<StudentWithGuardian>();
    return result;
  }

  async createStudent(student: Omit<Student, 'id' | 'created_at'>): Promise<number> {
    const result = await this.db.prepare(`
      INSERT INTO students (
        guardian_id, full_name, date_of_birth, gender, birth_place, mother_tongue,
        aadhaar_number_encrypted, birth_certificate_number_encrypted, blood_group,
        toilet_training_status, allergies_and_habits, special_needs_notes,
        application_id, program_type, academic_year, alternate_phone_flag,
        is_active, photo_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      student.guardian_id, student.full_name, student.date_of_birth, student.gender,
      student.birth_place, student.mother_tongue, student.aadhaar_number_encrypted,
      student.birth_certificate_number_encrypted, student.blood_group,
      student.toilet_training_status, student.allergies_and_habits,
      student.special_needs_notes, student.application_id, student.program_type,
      student.academic_year, student.alternate_phone_flag ?? false,
      student.is_active ?? true, student.photo_url
    ).run();
    return result.meta.last_row_id ?? 0;
  }

  async updateStudent(id: number, updates: Partial<Student>): Promise<void> {
    const fields = Object.keys(updates).filter(k => k !== 'id' && k !== 'created_at');
    if (fields.length === 0) return;
    
    const setClause = fields.map(f => `${f} = ?`).join(', ');
    const values = fields.map(f => (updates as Record<string, unknown>)[f]);
    
    await this.db.prepare(`UPDATE students SET ${setClause} WHERE id = ?`)
      .bind(...values, id)
      .run();
  }

  async updateStudentIdCardUrl(applicationId: string, url: string): Promise<void> {
    await this.db.prepare('UPDATE students SET id_card_url = ? WHERE application_id = ?')
      .bind(url, applicationId)
      .run();
  }

  async deleteStudent(id: number): Promise<void> {
    await this.db.prepare('UPDATE students SET is_active = 0, deleted_at = CURRENT_TIMESTAMP WHERE id = ?')
      .bind(id)
      .run();
  }

  // ==================== GUARDIANS ====================

  async getGuardianById(id: number): Promise<Guardian | null> {
    const result = await this.db.prepare('SELECT * FROM guardians WHERE id = ? AND is_active = 1')
      .bind(id)
      .first<Guardian>();
    return result;
  }

  async getGuardianByEmail(email: string): Promise<Guardian | null> {
    const result = await this.db.prepare('SELECT * FROM guardians WHERE primary_contact_email = ? AND is_active = 1')
      .bind(email)
      .first<Guardian>();
    return result;
  }

  async createGuardian(guardian: Omit<Guardian, 'id' | 'created_at'>): Promise<number> {
    const result = await this.db.prepare(`
      INSERT INTO guardians (
        parent1_name, parent1_occupation, parent1_phone,
        parent2_name, parent2_occupation, parent2_phone,
        primary_contact_email, email_verified, guardian_aadhaar_encrypted,
        residential_address, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      guardian.parent1_name, guardian.parent1_occupation, guardian.parent1_phone,
      guardian.parent2_name, guardian.parent2_occupation, guardian.parent2_phone,
      guardian.primary_contact_email, guardian.email_verified ?? false,
      guardian.guardian_aadhaar_encrypted, guardian.residential_address,
      guardian.is_active ?? true
    ).run();
    return result.meta.last_row_id ?? 0;
  }

  async updateGuardian(id: number, updates: Partial<Guardian>): Promise<void> {
    const fields = Object.keys(updates).filter(k => k !== 'id' && k !== 'created_at');
    if (fields.length === 0) return;
    
    const setClause = fields.map(f => `${f} = ?`).join(', ');
    const values = fields.map(f => (updates as Record<string, unknown>)[f]);
    
    await this.db.prepare(`UPDATE guardians SET ${setClause} WHERE id = ?`)
      .bind(...values, id)
      .run();
  }

  // ==================== STUDENT FEE TRACKING ====================

  async getFeeTrackingById(id: number): Promise<StudentFeeTracking | null> {
    const result = await this.db.prepare('SELECT * FROM studentfeetracking WHERE id = ? AND is_active = 1')
      .bind(id)
      .first<StudentFeeTracking>();
    return result;
  }

  async getFeeTrackingByApplicationId(applicationId: string): Promise<StudentFeeTracking | null> {
    const result = await this.db.prepare('SELECT * FROM studentfeetracking WHERE application_id = ? AND is_active = 1')
      .bind(applicationId)
      .first<StudentFeeTracking>();
    return result;
  }

  async createFeeTracking(fee: Omit<StudentFeeTracking, 'id' | 'created_at' | 'updated_at'>): Promise<number> {
    const remaining = fee.total_fee - (fee.fee_paid ?? 0);
    const paymentStatus = this.calculatePaymentStatus(fee.total_fee, fee.fee_paid ?? 0);
    
    const result = await this.db.prepare(`
      INSERT INTO studentfeetracking (
        primary_contact_email, application_id, student_name, total_fee,
        fee_paid, remaining, payment_status, payment_mode, payment_date,
        transaction_id, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      fee.primary_contact_email, fee.application_id, fee.student_name,
      fee.total_fee, fee.fee_paid ?? 0, remaining, paymentStatus,
      fee.payment_mode, fee.payment_date, fee.transaction_id,
      fee.is_active ?? true
    ).run();
    return result.meta.last_row_id ?? 0;
  }

  async updateFeePaid(id: number, feePaid: number, paymentMode?: string, transactionId?: string): Promise<{
    paymentStatus: string;
    wasPaid: boolean;
    isNowPaid: boolean;
    feeRecord: StudentFeeTracking | null;
  }> {
    // Get current fee record
    const current = await this.getFeeTrackingById(id);
    if (!current) {
      throw new Error('Fee tracking record not found');
    }

    const wasPaid = current.payment_status === 'paid';
    const remaining = current.total_fee - feePaid;
    const paymentStatus = this.calculatePaymentStatus(current.total_fee, feePaid);
    const isNowPaid = paymentStatus === 'paid';

    await this.db.prepare(`
      UPDATE studentfeetracking 
      SET fee_paid = ?, remaining = ?, payment_status = ?, 
          payment_mode = COALESCE(?, payment_mode),
          transaction_id = COALESCE(?, transaction_id),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(feePaid, remaining, paymentStatus, paymentMode ?? null, transactionId ?? null, id).run();

    const updated = await this.getFeeTrackingById(id);

    return {
      paymentStatus,
      wasPaid,
      isNowPaid,
      feeRecord: updated
    };
  }

  private calculatePaymentStatus(total: number, paid: number): 'unpaid' | 'partial' | 'paid' {
    if (paid >= total) return 'paid';
    if (paid > 0) return 'partial';
    return 'unpaid';
  }

  // ==================== STUDENT LEARNING EVALUATIONS ====================

  async getEvaluationById(id: number): Promise<StudentLearningEvaluations | null> {
    const result = await this.db.prepare('SELECT * FROM StudentLearningEvaluations WHERE id = ? AND is_active = 1')
      .bind(id)
      .first<StudentLearningEvaluations>();
    return result;
  }

  async getEvaluationsByApplicationId(applicationId: string): Promise<StudentLearningEvaluations[]> {
    const result = await this.db.prepare('SELECT * FROM StudentLearningEvaluations WHERE application_id = ? AND is_active = 1 ORDER BY evaluation_date DESC')
      .bind(applicationId)
      .all<StudentLearningEvaluations>();
    return result.results ?? [];
  }

  async getEvaluationByApplicationAndTerm(applicationId: string, termLabel: string): Promise<StudentLearningEvaluations | null> {
    const result = await this.db.prepare('SELECT * FROM StudentLearningEvaluations WHERE application_id = ? AND term_label = ? AND is_active = 1')
      .bind(applicationId, termLabel)
      .first<StudentLearningEvaluations>();
    return result;
  }

  async createEvaluation(evaluation: Omit<StudentLearningEvaluations, 'id' | 'created_at' | 'updated_at'>): Promise<number> {
    const result = await this.db.prepare(`
      INSERT INTO StudentLearningEvaluations (
        primary_contact_email, application_id, student_name, program_type,
        evaluation_date, settling_index_score, fine_motor_score, auditory_visual_score,
        self_dignity_score, phonetic_key_score, concrete_quantity_score,
        grace_courtesy_score, stewardship_score, joy_blending_score,
        decimal_system_score, living_world_score, written_voice_score,
        cognition_score, memory_exec_score, academics_score,
        self_realization_score, social_emotional_score, cognitive_math_score,
        language_expression_score, life_environment_score, motor_skills_score,
        teacher_comment_1, teacher_comment_2, term_label, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      evaluation.primary_contact_email, evaluation.application_id, evaluation.student_name,
      evaluation.program_type, evaluation.evaluation_date ?? null, evaluation.settling_index_score ?? null,
      evaluation.fine_motor_score ?? null, evaluation.auditory_visual_score ?? null,
      evaluation.self_dignity_score ?? null, evaluation.phonetic_key_score ?? null,
      evaluation.concrete_quantity_score ?? null, evaluation.grace_courtesy_score ?? null,
      evaluation.stewardship_score ?? null, evaluation.joy_blending_score ?? null,
      evaluation.decimal_system_score ?? null, evaluation.living_world_score ?? null,
      evaluation.written_voice_score ?? null, evaluation.cognition_score ?? null,
      evaluation.memory_exec_score ?? null, evaluation.academics_score ?? null,
      evaluation.self_realization_score ?? null, evaluation.social_emotional_score ?? null,
      evaluation.cognitive_math_score ?? null, evaluation.language_expression_score ?? null,
      evaluation.life_environment_score ?? null, evaluation.motor_skills_score ?? null,
      evaluation.teacher_comment_1 ?? null, evaluation.teacher_comment_2 ?? null,
      evaluation.term_label, evaluation.is_active ?? true
    ).run();
    return result.meta.last_row_id ?? 0;
  }

  async updateEvaluation(id: number, updates: Partial<StudentLearningEvaluations>): Promise<void> {
    const fields = Object.keys(updates).filter(k => k !== 'id' && k !== 'created_at');
    if (fields.length === 0) return;
    
    const setClause = fields.map(f => `${f} = ?`).join(', ');
    const values = fields.map(f => (updates as Record<string, unknown>)[f]);
    
    await this.db.prepare(`UPDATE StudentLearningEvaluations SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
      .bind(...values, id)
      .run();
  }

  async deleteEvaluation(id: number): Promise<void> {
    await this.db.prepare('UPDATE StudentLearningEvaluations SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .bind(id)
      .run();
  }

  // ==================== GENERIC CRUD ====================

  async getAll(table: TableName, limit: number = 100, offset: number = 0): Promise<unknown[]> {
    const result = await this.db.prepare(`SELECT * FROM ${table} WHERE is_active = 1 LIMIT ? OFFSET ?`)
      .bind(limit, offset)
      .all();
    return result.results ?? [];
  }

  async query(table: TableName, whereClause: string, params: unknown[]): Promise<unknown[]> {
    const result = await this.db.prepare(`SELECT * FROM ${table} WHERE ${whereClause} AND is_active = 1`)
      .bind(...params)
      .all();
    return result.results ?? [];
  }
}

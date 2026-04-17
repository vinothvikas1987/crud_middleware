import { DatabaseService } from './database';
import { IDCardGenerator } from './idcard-generator';
import { SupabaseStorageService } from './supabase-storage';
import { IDCardData } from './types';

// Environment interface
export interface Env {
  DB: D1Database;
  SUPABASE_URL: string;
  SUPABASE_SERVICE_KEY: string;
  SUPABASE_BUCKET: string;
}

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    try {
      const db = new DatabaseService(env.DB);
      const storage = new SupabaseStorageService(
        env.SUPABASE_URL,
        env.SUPABASE_SERVICE_KEY,
        env.SUPABASE_BUCKET
      );

      // ==================== STUDENTS API ====================
      
      // GET /api/students - List all students
      if (path === '/api/students' && method === 'GET') {
        const limit = parseInt(url.searchParams.get('limit') || '100');
        const offset = parseInt(url.searchParams.get('offset') || '0');
        const students = await db.getAll('students', limit, offset);
        return jsonResponse(students);
      }

      // GET /api/students/:id - Get student by ID
      if (path.match(/^\/api\/students\/\d+$/) && method === 'GET') {
        const id = parseInt(path.split('/')[3]);
        const student = await db.getStudentById(id);
        return student ? jsonResponse(student) : notFoundResponse();
      }

      // GET /api/students/application/:applicationId - Get student by application ID
      if (path.match(/^\/api\/students\/application\/[^/]+$/) && method === 'GET') {
        const applicationId = path.split('/')[4];
        const student = await db.getStudentByApplicationId(applicationId);
        return student ? jsonResponse(student) : notFoundResponse();
      }

      // POST /api/students - Create student
      if (path === '/api/students' && method === 'POST') {
        const body = await request.json();
        const id = await db.createStudent(body);
        return jsonResponse({ id, success: true }, 201);
      }

      // PUT /api/students/:id - Update student
      if (path.match(/^\/api\/students\/\d+$/) && method === 'PUT') {
        const id = parseInt(path.split('/')[3]);
        const updates = await request.json();
        await db.updateStudent(id, updates);
        return jsonResponse({ success: true });
      }

      // DELETE /api/students/:id - Soft delete student
      if (path.match(/^\/api\/students\/\d+$/) && method === 'DELETE') {
        const id = parseInt(path.split('/')[3]);
        await db.deleteStudent(id);
        return jsonResponse({ success: true });
      }

      // ==================== GUARDIANS API ====================

      // GET /api/guardians - List all guardians
      if (path === '/api/guardians' && method === 'GET') {
        const limit = parseInt(url.searchParams.get('limit') || '100');
        const offset = parseInt(url.searchParams.get('offset') || '0');
        const guardians = await db.getAll('guardians', limit, offset);
        return jsonResponse(guardians);
      }

      // GET /api/guardians/:id - Get guardian by ID
      if (path.match(/^\/api\/guardians\/\d+$/) && method === 'GET') {
        const id = parseInt(path.split('/')[3]);
        const guardian = await db.getGuardianById(id);
        return guardian ? jsonResponse(guardian) : notFoundResponse();
      }

      // GET /api/guardians/email/:email - Get guardian by email
      if (path.match(/^\/api\/guardians\/email\/[^/]+$/) && method === 'GET') {
        const email = decodeURIComponent(path.split('/')[4]);
        const guardian = await db.getGuardianByEmail(email);
        return guardian ? jsonResponse(guardian) : notFoundResponse();
      }

      // POST /api/guardians - Create guardian
      if (path === '/api/guardians' && method === 'POST') {
        const body = await request.json();
        const id = await db.createGuardian(body);
        return jsonResponse({ id, success: true }, 201);
      }

      // PUT /api/guardians/:id - Update guardian
      if (path.match(/^\/api\/guardians\/\d+$/) && method === 'PUT') {
        const id = parseInt(path.split('/')[3]);
        const updates = await request.json();
        await db.updateGuardian(id, updates);
        return jsonResponse({ success: true });
      }

      // ==================== FEE TRACKING API ====================

      // GET /api/fees - List all fee records
      if (path === '/api/fees' && method === 'GET') {
        const limit = parseInt(url.searchParams.get('limit') || '100');
        const offset = parseInt(url.searchParams.get('offset') || '0');
        const fees = await db.getAll('studentfeetracking', limit, offset);
        return jsonResponse(fees);
      }

      // GET /api/fees/:id - Get fee record by ID
      if (path.match(/^\/api\/fees\/\d+$/) && method === 'GET') {
        const id = parseInt(path.split('/')[3]);
        const fee = await db.getFeeTrackingById(id);
        return fee ? jsonResponse(fee) : notFoundResponse();
      }

      // GET /api/fees/application/:applicationId - Get fee by application ID
      if (path.match(/^\/api\/fees\/application\/[^/]+$/) && method === 'GET') {
        const applicationId = path.split('/')[4];
        const fee = await db.getFeeTrackingByApplicationId(applicationId);
        return fee ? jsonResponse(fee) : notFoundResponse();
      }

      // POST /api/fees - Create fee record
      if (path === '/api/fees' && method === 'POST') {
        const body = await request.json();
        const id = await db.createFeeTracking(body);
        return jsonResponse({ id, success: true }, 201);
      }

      // PUT /api/fees/:id/pay - Update fee payment (TRIGGERS ID CARD GENERATION)
      if (path.match(/^\/api\/fees\/\d+\/pay$/) && method === 'PUT') {
        const id = parseInt(path.split('/')[3]);
        const { fee_paid, payment_mode, transaction_id } = await request.json();
        
        // Update fee and check payment status
        const result = await db.updateFeePaid(id, fee_paid, payment_mode, transaction_id);

        // If payment became "paid", generate ID card
        let idCardUrls = null;
        if (!result.wasPaid && result.isNowPaid && result.feeRecord?.application_id) {
          idCardUrls = await generateAndUploadIDCard(
            result.feeRecord.application_id,
            db,
            storage,
            env
          );
        }

        return jsonResponse({
          success: true,
          payment_status: result.paymentStatus,
          id_card_generated: !!idCardUrls,
          id_card_urls: idCardUrls
        });
      }

      // PUT /api/fees/:id - General update
      if (path.match(/^\/api\/fees\/\d+$/) && method === 'PUT') {
        const id = parseInt(path.split('/')[3]);
        // Get current fee record to check if payment status changed
        const current = await db.getFeeTrackingById(id);
        const updates = await request.json();
        
        // If fee_paid is being updated, use the specialized method
        if (updates.fee_paid !== undefined) {
          const result = await db.updateFeePaid(
            id, 
            updates.fee_paid, 
            updates.payment_mode, 
            updates.transaction_id
          );

          // Generate ID card if payment became paid
          let idCardUrls = null;
          if (!result.wasPaid && result.isNowPaid && result.feeRecord?.application_id) {
            idCardUrls = await generateAndUploadIDCard(
              result.feeRecord.application_id,
              db,
              storage,
              env
            );
          }

          return jsonResponse({
            success: true,
            payment_status: result.paymentStatus,
            id_card_generated: !!idCardUrls,
            id_card_urls: idCardUrls
          });
        }

        return jsonResponse({ success: true });
      }

      // ==================== STUDENT LEARNING EVALUATIONS API ====================

      // GET /api/evaluations - List all evaluations
      if (path === '/api/evaluations' && method === 'GET') {
        const limit = parseInt(url.searchParams.get('limit') || '100');
        const offset = parseInt(url.searchParams.get('offset') || '0');
        const evaluations = await db.getAll('StudentLearningEvaluations', limit, offset);
        return jsonResponse(evaluations);
      }

      // GET /api/evaluations/:id - Get evaluation by ID
      if (path.match(/^\/api\/evaluations\/\d+$/) && method === 'GET') {
        const id = parseInt(path.split('/')[3]);
        const evaluation = await db.getEvaluationById(id);
        return evaluation ? jsonResponse(evaluation) : notFoundResponse();
      }

      // GET /api/evaluations/application/:applicationId - Get evaluations by application ID
      if (path.match(/^\/api\/evaluations\/application\/[^/]+$/) && method === 'GET') {
        const applicationId = path.split('/')[4];
        const evaluations = await db.getEvaluationsByApplicationId(applicationId);
        return jsonResponse(evaluations);
      }

      // GET /api/evaluations/application/:applicationId/term/:termLabel - Get evaluation by app and term
      if (path.match(/^\/api\/evaluations\/application\/[^/]+\/term\/[^/]+$/) && method === 'GET') {
        const applicationId = path.split('/')[4];
        const termLabel = decodeURIComponent(path.split('/')[6]);
        const evaluation = await db.getEvaluationByApplicationAndTerm(applicationId, termLabel);
        return evaluation ? jsonResponse(evaluation) : notFoundResponse();
      }

      // POST /api/evaluations - Create evaluation
      if (path === '/api/evaluations' && method === 'POST') {
        const body = await request.json();
        const id = await db.createEvaluation(body);
        return jsonResponse({ id, success: true }, 201);
      }

      // PUT /api/evaluations/:id - Update evaluation
      if (path.match(/^\/api\/evaluations\/\d+$/) && method === 'PUT') {
        const id = parseInt(path.split('/')[3]);
        const updates = await request.json();
        await db.updateEvaluation(id, updates);
        return jsonResponse({ success: true });
      }

      // DELETE /api/evaluations/:id - Soft delete evaluation
      if (path.match(/^\/api\/evaluations\/\d+$/) && method === 'DELETE') {
        const id = parseInt(path.split('/')[3]);
        await db.deleteEvaluation(id);
        return jsonResponse({ success: true });
      }

      // ==================== ID CARD API ====================

      // POST /api/idcards/generate - Manually generate ID card
      if (path === '/api/idcards/generate' && method === 'POST') {
        const { application_id } = await request.json();
        
        if (!application_id) {
          return errorResponse('application_id is required', 400);
        }

        const urls = await generateAndUploadIDCard(application_id, db, storage, env);
        return jsonResponse({ success: true, urls });
      }

      // ==================== HEALTH CHECK ====================

      if (path === '/api/health' && method === 'GET') {
        return jsonResponse({ status: 'ok', timestamp: new Date().toISOString() });
      }

      // 404 for unmatched routes
      return notFoundResponse();

    } catch (error) {
      console.error('Error:', error);
      return errorResponse(
        error instanceof Error ? error.message : 'Internal server error',
        500
      );
    }
  }
};

/**
 * Generate ID card and upload to Supabase
 */
async function generateAndUploadIDCard(
  applicationId: string,
  db: DatabaseService,
  storage: SupabaseStorageService,
  env: Env
): Promise<{ darkUrl: string; lightUrl: string } | null> {
  try {
    // 1. Fetch student data with guardian info
    const student = await db.getStudentByApplicationId(applicationId);
    if (!student) {
      throw new Error(`Student not found for application ${applicationId}`);
    }

    // 2. Prepare ID card data
    const idCardData: IDCardData = {
      application_id: applicationId,
      student_name: student.full_name,
      date_of_birth: student.date_of_birth,
      blood_group: student.blood_group || 'N/A',
      parent1_name: student.parent1_name,
      parent1_phone: student.parent1_phone,
      parent2_name: student.parent2_name,
      parent2_phone: student.parent2_phone,
      address: student.residential_address,
      photo_url: student.photo_url
    };

    // 3. Generate ID cards using Canvas API (templates loaded locally from public folder)
    const generator = new IDCardGenerator();
    const { dark, light } = await generator.generateIDCards(idCardData);

    // 4. Delete old temporary files
    await storage.deleteTemporaryFiles(applicationId);

    // 5. Delete old ID card URLs if they exist
    if (student.id_card_url) {
      await storage.deleteOldIDCards([student.id_card_url]);
    }

    // 6. Upload new ID cards to Supabase
    const urls = await storage.uploadIDCard(applicationId, dark, light);

    // 7. Update database with new ID card URL (using dark template as primary)
    await db.updateStudentIdCardUrl(applicationId, urls.darkUrl);

    console.log(`ID card generated for ${applicationId}:`, urls);
    return urls;

  } catch (error) {
    console.error(`Failed to generate ID card for ${applicationId}:`, error);
    return null;
  }
}

// Helper functions
function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders
    }
  });
}

function notFoundResponse(): Response {
  return jsonResponse({ error: 'Not found' }, 404);
}

function errorResponse(message: string, status = 500): Response {
  return jsonResponse({ error: message }, status);
}

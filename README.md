# UM School Middleware

Cloudflare Worker middleware for Universal Montessori Play School database operations and automated ID card generation.

## Features

- **CRUD API** for Students, Guardians, and Fee Tracking tables in Cloudflare D1
- **Automatic ID Card Generation** when fee payment status becomes "paid"
- **Canvas API** for overlaying text on ID card templates
- **Supabase Storage** integration for photo and ID card storage
- **Cleanup** of temporary files after successful ID card generation

## API Endpoints

### Students
- `GET /api/students` - List all students
- `GET /api/students/:id` - Get student by ID
- `GET /api/students/application/:applicationId` - Get student by application ID
- `POST /api/students` - Create new student
- `PUT /api/students/:id` - Update student
- `DELETE /api/students/:id` - Soft delete student

### Guardians
- `GET /api/guardians` - List all guardians
- `GET /api/guardians/:id` - Get guardian by ID
- `GET /api/guardians/email/:email` - Get guardian by email
- `POST /api/guardians` - Create new guardian
- `PUT /api/guardians/:id` - Update guardian

### Fee Tracking
- `GET /api/fees` - List all fee records
- `GET /api/fees/:id` - Get fee record by ID
- `GET /api/fees/application/:applicationId` - Get fee by application ID
- `POST /api/fees` - Create fee record
- `PUT /api/fees/:id` - Update fee record
- `PUT /api/fees/:id/pay` - Update payment (triggers ID card generation if paid)

### ID Cards
- `POST /api/idcards/generate` - Manually generate ID card for a student

### Health
- `GET /api/health` - Health check

## Setup

1. **Install dependencies:**
```bash
npm install
```

2. **Configure environment:**
Copy `.dev.vars.example` to `.dev.vars` and fill in your secrets:
```bash
cp .dev.vars.example .dev.vars
```

3. **Update wrangler.toml:**
Replace `YOUR_D1_DATABASE_ID_HERE` with your actual D1 database ID from Cloudflare dashboard.

4. **Set secrets in Cloudflare:**
```bash
wrangler secret put SUPABASE_SERVICE_KEY
wrangler secret put ID_TEMPLATE_DARK_URL
wrangler secret put ID_TEMPLATE_LIGHT_URL
```

5. **Run locally:**
```bash
npm run dev
```

6. **Deploy:**
```bash
npm run deploy
```

## ID Card Generation Flow

When fee payment is updated via `PUT /api/fees/:id/pay`:

1. **Payment Status Check**: If fee_paid >= total_fee, payment_status becomes "paid"
2. **Trigger**: If status changed from non-paid to "paid", ID card generation starts
3. **Data Fetch**: Student + Guardian data retrieved from D1
4. **Canvas Rendering**: Text overlaid on both dark and light templates
5. **Cleanup**: Old _TMP and _TMP_2 files deleted from Supabase
6. **Upload**: New ID cards uploaded to Supabase Storage
7. **Database Update**: id_card_url field updated in students table

## Database Schema

### students
| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key |
| guardian_id | INTEGER | FK to guardians |
| full_name | TEXT | Student name |
| date_of_birth | DATE | DOB |
| blood_group | TEXT | Blood group |
| application_id | TEXT | Unique application ID |
| id_card_url | TEXT | Generated ID card URL |
| photo_url | TEXT | Student photo URL |

### studentfeetracking
| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key |
| application_id | TEXT | FK to students |
| total_fee | INTEGER | Total fee amount |
| fee_paid | INTEGER | Amount paid |
| remaining | INTEGER | Remaining amount |
| payment_status | TEXT | unpaid/partial/paid |

### guardians
| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key |
| parent1_name/parent2_name | TEXT | Parent names |
| parent1_phone/parent2_phone | TEXT | Contact numbers |
| residential_address | TEXT | Address |
| primary_contact_email | TEXT | Email |

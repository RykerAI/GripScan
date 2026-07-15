import dotenv from 'dotenv';
dotenv.config();

import { query, pool } from '../utils/db';

const migrations = [
  {
    name: '001_create_users',
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        full_name VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL DEFAULT 'crew' CHECK (role IN ('admin', 'supervisor', 'crew', 'viewer')),
        department VARCHAR(100),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        last_login TIMESTAMPTZ,
        is_active BOOLEAN DEFAULT true,
        failed_login_attempts INTEGER DEFAULT 0,
        locked_until TIMESTAMPTZ
      );
      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
      CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
    `,
  },
  {
    name: '002_create_productions',
    sql: `
      CREATE TABLE IF NOT EXISTS productions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) NOT NULL,
        production_code VARCHAR(50) UNIQUE,
        status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('pre_production', 'active', 'wrapped', 'archived')),
        start_date DATE,
        end_date DATE,
        created_by UUID REFERENCES users(id),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_productions_status ON productions(status);
    `,
  },
  {
    name: '003_create_production_members',
    sql: `
      CREATE TABLE IF NOT EXISTS production_members (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        production_id UUID NOT NULL REFERENCES productions(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role VARCHAR(50) NOT NULL DEFAULT 'crew',
        department VARCHAR(100),
        added_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(production_id, user_id)
      );
      CREATE INDEX IF NOT EXISTS idx_pm_production ON production_members(production_id);
      CREATE INDEX IF NOT EXISTS idx_pm_user ON production_members(user_id);
    `,
  },
  {
    name: '004_create_equipment_categories',
    sql: `
      CREATE TABLE IF NOT EXISTS equipment_categories (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) NOT NULL,
        parent_id UUID REFERENCES equipment_categories(id),
        description TEXT,
        icon VARCHAR(50)
      );
    `,
  },
  {
    name: '005_create_equipment',
    sql: `
      CREATE TABLE IF NOT EXISTS equipment (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) NOT NULL,
        category_id UUID REFERENCES equipment_categories(id),
        brand VARCHAR(255),
        model VARCHAR(255),
        serial_number VARCHAR(255),
        barcode VARCHAR(255),
        rental_house VARCHAR(255),
        daily_rate DECIMAL(10,2),
        replacement_value DECIMAL(12,2),
        weight_kg DECIMAL(8,2),
        power_draw_watts INTEGER,
        notes TEXT,
        image_url TEXT,
        is_consumable BOOLEAN DEFAULT false,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_equipment_category ON equipment(category_id);
      CREATE INDEX IF NOT EXISTS idx_equipment_name ON equipment(name);
      CREATE INDEX IF NOT EXISTS idx_equipment_barcode ON equipment(barcode);
    `,
  },
  {
    name: '006_create_trucks',
    sql: `
      CREATE TABLE IF NOT EXISTS trucks (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) NOT NULL,
        production_id UUID REFERENCES productions(id) ON DELETE CASCADE,
        truck_number VARCHAR(50),
        license_plate_encrypted TEXT,
        department VARCHAR(100) DEFAULT 'lighting',
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_trucks_production ON trucks(production_id);
    `,
  },
  {
    name: '007_create_scans',
    sql: `
      CREATE TABLE IF NOT EXISTS scans (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        truck_id UUID REFERENCES trucks(id) ON DELETE CASCADE,
        production_id UUID NOT NULL REFERENCES productions(id) ON DELETE CASCADE,
        scanned_by UUID NOT NULL REFERENCES users(id),
        scan_type VARCHAR(50) DEFAULT 'full' CHECK (scan_type IN ('full', 'partial', 'verification')),
        status VARCHAR(50) DEFAULT 'processing' CHECK (status IN ('processing', 'completed', 'failed', 'needs_review')),
        image_urls TEXT[],
        ai_raw_response JSONB,
        notes TEXT,
        location VARCHAR(255),
        scanned_at TIMESTAMPTZ DEFAULT NOW(),
        completed_at TIMESTAMPTZ
      );
      CREATE INDEX IF NOT EXISTS idx_scans_truck ON scans(truck_id);
      CREATE INDEX IF NOT EXISTS idx_scans_production ON scans(production_id);
      CREATE INDEX IF NOT EXISTS idx_scans_date ON scans(scanned_at DESC);
    `,
  },
  {
    name: '008_create_scan_items',
    sql: `
      CREATE TABLE IF NOT EXISTS scan_items (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        scan_id UUID NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
        equipment_id UUID REFERENCES equipment(id),
        detected_name VARCHAR(255) NOT NULL,
        detected_category VARCHAR(255),
        detected_brand VARCHAR(255),
        detected_model VARCHAR(255),
        quantity INTEGER DEFAULT 1,
        confidence DECIMAL(5,4) CHECK (confidence >= 0 AND confidence <= 1),
        condition VARCHAR(50) DEFAULT 'unknown' CHECK (condition IN ('excellent', 'good', 'fair', 'damaged', 'unknown')),
        location_in_truck VARCHAR(255),
        verified BOOLEAN DEFAULT false,
        verified_by UUID REFERENCES users(id),
        verified_at TIMESTAMPTZ,
        notes TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_scan_items_scan ON scan_items(scan_id);
      CREATE INDEX IF NOT EXISTS idx_scan_items_equipment ON scan_items(equipment_id);
    `,
  },
  {
    name: '009_create_inventory_snapshots',
    sql: `
      CREATE TABLE IF NOT EXISTS inventory_snapshots (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        production_id UUID NOT NULL REFERENCES productions(id) ON DELETE CASCADE,
        truck_id UUID REFERENCES trucks(id),
        scan_id UUID REFERENCES scans(id),
        snapshot_data JSONB NOT NULL,
        total_items INTEGER,
        total_value DECIMAL(14,2),
        created_by UUID REFERENCES users(id),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_snapshots_production ON inventory_snapshots(production_id);
      CREATE INDEX IF NOT EXISTS idx_snapshots_date ON inventory_snapshots(created_at DESC);
    `,
  },
  {
    name: '010_create_audit_log',
    sql: `
      CREATE TABLE IF NOT EXISTS audit_log (
        id BIGSERIAL PRIMARY KEY,
        user_id UUID REFERENCES users(id),
        action VARCHAR(100) NOT NULL,
        entity_type VARCHAR(100),
        entity_id UUID,
        details JSONB,
        ip_address INET,
        user_agent TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_log(user_id);
      CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_log(action);
      CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_log(entity_type, entity_id);
      CREATE INDEX IF NOT EXISTS idx_audit_date ON audit_log(created_at DESC);
    `,
  },
  {
    name: '011_create_migrations_table',
    sql: `
      CREATE TABLE IF NOT EXISTS _migrations (
        name VARCHAR(255) PRIMARY KEY,
        applied_at TIMESTAMPTZ DEFAULT NOW()
      );
    `,
  },
  {
    name: '012_row_level_security',
    sql: `
      ALTER TABLE productions ENABLE ROW LEVEL SECURITY;
      ALTER TABLE trucks ENABLE ROW LEVEL SECURITY;
      ALTER TABLE scans ENABLE ROW LEVEL SECURITY;
      ALTER TABLE scan_items ENABLE ROW LEVEL SECURITY;
    `,
  },
  {
    name: '013_scan_domain_and_trgm',
    sql: `
      ALTER TABLE scans ADD COLUMN IF NOT EXISTS domain VARCHAR(50) DEFAULT 'film_production';
      CREATE EXTENSION IF NOT EXISTS pg_trgm;
      CREATE INDEX IF NOT EXISTS idx_equipment_name_trgm ON equipment USING gin (name gin_trgm_ops);
    `,
  },
];

async function runMigrations() {
  console.log('Running migrations...');

  await query(`
    CREATE TABLE IF NOT EXISTS _migrations (
      name VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  const applied = await query<{ name: string }>('SELECT name FROM _migrations');
  const appliedNames = new Set(applied.rows.map((r) => r.name));

  for (const migration of migrations) {
    if (appliedNames.has(migration.name)) {
      console.log(`  ✓ ${migration.name} (already applied)`);
      continue;
    }
    try {
      await query(migration.sql);
      await query('INSERT INTO _migrations (name) VALUES ($1)', [migration.name]);
      console.log(`  ✓ ${migration.name}`);
    } catch (err: any) {
      console.error(`  ✗ ${migration.name}: ${err.message}`);
      throw err;
    }
  }

  console.log('Migrations complete.');
  await pool.end();
}

runMigrations().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});

import dotenv from 'dotenv';
dotenv.config();

import bcrypt from 'bcryptjs';
import { query, pool } from '../utils/db';

async function seed() {
  console.log('Seeding database...');

  const rounds = parseInt(process.env.BCRYPT_ROUNDS || '12');
  const adminHash = await bcrypt.hash('admin123!', rounds);
  const crewHash = await bcrypt.hash('crew123!', rounds);

  const adminResult = await query(
    `INSERT INTO users (email, password_hash, full_name, role, department)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (email) DO NOTHING
     RETURNING id`,
    ['admin@gripinventory.com', adminHash, 'Admin User', 'admin', 'Production']
  );

  const crewResult = await query(
    `INSERT INTO users (email, password_hash, full_name, role, department)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (email) DO NOTHING
     RETURNING id`,
    ['gaffer@gripinventory.com', crewHash, 'Demo Gaffer', 'crew', 'Lighting']
  );

  const adminId = adminResult.rows[0]?.id;

  if (adminId) {
    const prodResult = await query(
      `INSERT INTO productions (name, production_code, status, created_by)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (production_code) DO NOTHING
       RETURNING id`,
      ['Demo Feature Film', 'DEMO-001', 'active', adminId]
    );

    const prodId = prodResult.rows[0]?.id;
    if (prodId) {
      if (crewResult.rows[0]?.id) {
        await query(
          `INSERT INTO production_members (production_id, user_id, role, department)
           VALUES ($1, $2, $3, $4), ($1, $5, $6, $7)
           ON CONFLICT DO NOTHING`,
          [prodId, adminId, 'admin', 'Production', crewResult.rows[0].id, 'crew', 'Lighting']
        );
      }

      await query(
        `INSERT INTO trucks (name, production_id, truck_number, department)
         VALUES ($1, $2, $3, $4), ($5, $2, $6, $7)
         ON CONFLICT DO NOTHING`,
        ['Main Lighting Truck', prodId, 'LT-01', 'lighting', 'Grip Truck', 'GT-01', 'grip']
      );
    }
  }

  const categories = [
    { name: 'Lighting Fixtures', desc: 'All types of film lighting instruments', icon: 'lightbulb' },
    { name: 'Lighting Accessories', desc: 'Barndoors, scrims, gels, diffusion', icon: 'settings' },
    { name: 'Lighting Stands & Rigging', desc: 'C-stands, combo stands, overhead frames', icon: 'expand' },
    { name: 'Power & Distribution', desc: 'Cables, distro boxes, generators', icon: 'bolt' },
    { name: 'Grip Equipment', desc: 'Flags, nets, silks, frames', icon: 'crop' },
    { name: 'Grip Hardware', desc: 'Clamps, pins, gobo heads, grip clips', icon: 'build' },
    { name: 'Camera Support', desc: 'Dollies, sliders, jibs', icon: 'videocam' },
    { name: 'Expendables', desc: 'Tape, gels, clothespins, sash cord', icon: 'inventory' },
  ];

  for (const cat of categories) {
    await query(
      `INSERT INTO equipment_categories (name, description, icon)
       VALUES ($1, $2, $3)
       ON CONFLICT DO NOTHING`,
      [cat.name, cat.desc, cat.icon]
    );
  }

  const equipmentItems = [
    { name: 'ARRI SkyPanel S60-C', brand: 'ARRI', model: 'SkyPanel S60-C', cat: 'Lighting Fixtures', value: 6500, watts: 358 },
    { name: 'ARRI SkyPanel S30-C', brand: 'ARRI', model: 'SkyPanel S30-C', cat: 'Lighting Fixtures', value: 4500, watts: 180 },
    { name: 'LiteMat Spectrum 4', brand: 'LiteGear', model: 'Spectrum 4', cat: 'Lighting Fixtures', value: 3200, watts: 200 },
    { name: 'Aputure 600d Pro', brand: 'Aputure', model: 'LS 600d Pro', cat: 'Lighting Fixtures', value: 2100, watts: 600 },
    { name: 'Aputure 300d II', brand: 'Aputure', model: 'LS 300d II', cat: 'Lighting Fixtures', value: 1100, watts: 350 },
    { name: 'Quasar Science Rainbow 2', brand: 'Quasar Science', model: 'Rainbow 2 4ft', cat: 'Lighting Fixtures', value: 850, watts: 100 },
    { name: 'Kino Flo Celeb 450Q', brand: 'Kino Flo', model: 'Celeb 450Q', cat: 'Lighting Fixtures', value: 5200, watts: 300 },
    { name: 'ARRI M18 HMI', brand: 'ARRI', model: 'M18', cat: 'Lighting Fixtures', value: 12000, watts: 1800 },
    { name: '4x4 Frame with Silk', brand: 'Matthews', model: '4x4 Frame', cat: 'Grip Equipment', value: 200, watts: 0 },
    { name: '4x4 Floppy Flag', brand: 'Matthews', model: '4x4 Floppy', cat: 'Grip Equipment', value: 180, watts: 0 },
    { name: 'C-Stand with Arm', brand: 'Matthews', model: 'C-Stand 40"', cat: 'Lighting Stands & Rigging', value: 180, watts: 0 },
    { name: 'Combo Stand', brand: 'Matthews', model: 'Combo Stand', cat: 'Lighting Stands & Rigging', value: 250, watts: 0 },
    { name: '100A Bates Extension 50ft', brand: 'Lex', model: '100A Bates 50ft', cat: 'Power & Distribution', value: 400, watts: 0 },
    { name: '60A Distro Box', brand: 'Lex', model: '60A Distro', cat: 'Power & Distribution', value: 1200, watts: 0 },
    { name: 'Cardellini Clamp', brand: 'Cardellini', model: 'Center Jaw', cat: 'Grip Hardware', value: 75, watts: 0 },
    { name: 'Mafer Clamp', brand: 'Matthews', model: 'Mafer Clamp', cat: 'Grip Hardware', value: 45, watts: 0 },
    { name: '2" Black Paper Tape', brand: 'Pro Tapes', model: '2" Black', cat: 'Expendables', value: 8, watts: 0 },
    { name: 'Full CTO Gel Roll', brand: 'Rosco', model: 'CTO #3407', cat: 'Expendables', value: 45, watts: 0 },
  ];

  for (const item of equipmentItems) {
    const catResult = await query('SELECT id FROM equipment_categories WHERE name = $1', [item.cat]);
    const catId = catResult.rows[0]?.id;
    await query(
      `INSERT INTO equipment (name, brand, model, category_id, replacement_value, power_draw_watts, is_consumable)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT DO NOTHING`,
      [item.name, item.brand, item.model, catId, item.value, item.watts || null, item.cat === 'Expendables']
    );
  }

  console.log('Seed complete.');
  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});

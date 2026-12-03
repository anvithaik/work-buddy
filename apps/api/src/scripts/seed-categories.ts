// Adds the starting service categories to MongoDB.
// Safe to run again: existing categories (same slug) are updated, not duplicated.
// Run in apps/api:  npm run seed:categories
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { CategoriesService } from '../categories/categories.service.js';
import type { Category } from '../categories/schemas/category.schema.js';

// The categories listed in the project requirements.
// Admins can add more later from the admin dashboard (Phase 7).
const CATEGORIES: Category[] = [
  { slug: 'electrician', icon: 'Zap', name: { en: 'Electrician', ml: 'ഇലക്ട്രീഷ്യൻ' }, active: true },
  { slug: 'plumber', icon: 'Droplets', name: { en: 'Plumber', ml: 'പ്ലംബർ' }, active: true },
  { slug: 'carpenter', icon: 'Hammer', name: { en: 'Carpenter', ml: 'ആശാരി' }, active: true },
  { slug: 'painter', icon: 'Paintbrush', name: { en: 'Painter', ml: 'പെയിന്റർ' }, active: true },
  { slug: 'mechanic', icon: 'Wrench', name: { en: 'Mechanic', ml: 'മെക്കാനിക്ക്' }, active: true },
  { slug: 'ac-technician', icon: 'AirVent', name: { en: 'AC Technician', ml: 'എസി ടെക്നീഷ്യൻ' }, active: true },
  { slug: 'cleaning', icon: 'Sparkles', name: { en: 'Cleaning Professional', ml: 'ക്ലീനിംഗ് സേവനം' }, active: true },
  {
    slug: 'appliance-repair',
    icon: 'WashingMachine',
    name: { en: 'Appliance Repair Technician', ml: 'ഗൃഹോപകരണ റിപ്പയർ' },
    active: true,
  },
  // "Other": the worker types their own service name (shown last: order 100).
  { slug: 'other', icon: 'CircleEllipsis', name: { en: 'Other', ml: 'മറ്റുള്ളവ' }, active: true, order: 100 },
];

const app = await NestFactory.createApplicationContext(AppModule, {
  // Only real errors — hides the normal "Disconnected" notice when the script closes the DB.
  logger: ['error'],
});

try {
  const changed = await app.get(CategoriesService).upsertMany(CATEGORIES);
  console.log(`✅ Categories seeded: ${CATEGORIES.length} total, ${changed} added or updated.`);
} catch (err) {
  console.error(`❌ Seeding failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
} finally {
  await app.close();
}

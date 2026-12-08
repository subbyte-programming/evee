<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class EveeSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        foreach (['admin', 'customer', 'technician'] as $role) {
            DB::table('roles')->updateOrInsert(['name' => $role], [
                'name' => $role,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        $adminRole = DB::table('roles')->where('name', 'admin')->value('id');
        DB::table('users')->updateOrInsert(['email' => env('SEED_ADMIN_EMAIL', 'admin@evee.local')], [
            'name' => 'EVEE Administrator',
            'email' => env('SEED_ADMIN_EMAIL', 'admin@evee.local'),
            'phone' => env('SEED_ADMIN_PHONE', '03190000000'),
            'role_id' => $adminRole,
            'password' => Hash::make(env('SEED_ADMIN_PASSWORD', 'ChangeMe123!')),
            'email_verified_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $categoryId = DB::table('service_categories')->updateOrInsert([
            'slug' => 'scooter-care',
        ], [
            'name' => 'Scooter Care',
            'slug' => 'scooter-care',
            'description' => 'Professional maintenance and repair services.',
            'active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $categoryId = DB::table('service_categories')->where('slug', 'scooter-care')->value('id');

        $services = [
            ['General Maintenance', 'general-maintenance', 'Routine service and maintenance for dependable daily riding.', null, 60],
            ['Brake Inspection', 'brake-inspection', 'Inspection of brake components and adjustment as required.', null, 45],
            ['Electrical System Inspection', 'electrical-inspection', 'Diagnosis of lights, wiring, switches and electrical components.', null, 60],
            ['Battery Inspection', 'battery-inspection', 'Battery health and charging system inspection.', null, 45],
            ['Motor Inspection', 'motor-inspection', 'Motor and drivetrain inspection and diagnostics.', null, 60],
            ['Tyre Replacement', 'tyre-replacement', 'Tyre inspection and replacement when required.', null, 45],
        ];
        foreach ($services as [$name, $slug, $description, $price, $duration]) {
            DB::table('services')->updateOrInsert(['slug' => $slug], [
                'service_category_id' => $categoryId,
                'name' => $name,
                'slug' => $slug,
                'description' => $description,
                'price' => $price,
                'duration_minutes' => $duration,
                'active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        DB::table('website_settings')->updateOrInsert(['key' => 'business_phone'], ['key' => 'business_phone', 'value' => '0319-4209660', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('website_settings')->updateOrInsert(['key' => 'business_name'], ['key' => 'business_name', 'value' => 'Evee Service Center', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('website_settings')->updateOrInsert(['key' => 'currency'], ['key' => 'currency', 'value' => 'PKR', 'created_at' => now(), 'updated_at' => now()]);

        foreach ([
            'Salaries', 'Rent', 'Electricity', 'Internet', 'Marketing',
            'Transport', 'Maintenance', 'Office Supplies', 'Repairs', 'Miscellaneous',
        ] as $categoryName) {
            DB::table('expense_categories')->updateOrInsert(['name' => $categoryName], [
                'name' => $categoryName,
                'slug' => \Illuminate\Support\Str::slug($categoryName),
                'active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}

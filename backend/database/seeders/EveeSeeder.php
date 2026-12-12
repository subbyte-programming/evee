<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class EveeSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        foreach (['super_admin', 'admin', 'sub_admin', 'manager', 'product_manager', 'customer', 'technician'] as $role) {
            if (! DB::table('roles')->where('name', $role)->exists()) {
                DB::table('roles')->insert([
                    'name' => $role,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }

        $adminEmail = env('SEED_ADMIN_EMAIL');
        $adminPassword = env('SEED_ADMIN_PASSWORD');
        if (! app()->environment('production') && $adminEmail && $adminPassword) {
            $adminRole = DB::table('roles')->where('name', 'admin')->value('id');
            DB::table('users')->updateOrInsert(['email' => $adminEmail], [
                'name' => 'EVEE Administrator',
                'email' => $adminEmail,
                'phone' => env('SEED_ADMIN_PHONE'),
                'role_id' => $adminRole,
                'password' => Hash::make($adminPassword),
                'email_verified_at' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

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
                'slug' => Str::slug($categoryName),
                'active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}

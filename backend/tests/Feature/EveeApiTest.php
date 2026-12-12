<?php

namespace Tests\Feature;

use App\Models\User;
use App\Notifications\ResetPasswordNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class EveeApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_health_endpoint_is_available(): void
    {
        $this->getJson('/api/v1/health')
            ->assertOk()
            ->assertJson(['status' => 'ok', 'application' => 'EVEE Service Center']);
    }

    public function test_public_service_catalogue_is_available(): void
    {
        $this->seed();

        $this->getJson('/api/v1/services')
            ->assertOk()
            ->assertJsonStructure(['data']);
    }

    public function test_contact_message_is_stored(): void
    {
        $this->postJson('/api/v1/contact', [
            'name' => 'Test Customer',
            'email' => 'customer@example.com',
            'phone' => '03191234567',
            'message' => 'Please help with scooter service.',
        ])
            ->assertCreated()
            ->assertJsonStructure(['data' => ['id']]);

        $this->assertDatabaseHas('contact_messages', [
            'email' => 'customer@example.com',
        ]);
    }

    public function test_admin_login_and_dashboard_are_authorized(): void
    {
        $this->seed();
        $admin = DB::table('users')->where('email', 'admin@evee.local')->first();
        $this->assertNotNull($admin);
        DB::table('users')->where('id', $admin->id)->update([
            'role_id' => DB::table('roles')->where('name', 'super_admin')->value('id'),
            'updated_at' => now(),
        ]);

        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@evee.local',
            'password' => env('SEED_ADMIN_PASSWORD'),
        ]);
        $login->assertOk()->assertJsonStructure(['data' => ['token']]);
        $token = $login->json('data.token');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/v1/admin/dashboard')
            ->assertOk()
            ->assertJsonStructure(['data' => [
                'customers',
                'bookings',
                'pending_bookings',
                'completed_jobs',
                'technicians',
                'products',
                'low_stock_products',
                'orders',
                'revenue',
            ]]);

        foreach (['customers', 'inventory', 'technicians'] as $resource) {
            $this->withHeader('Authorization', 'Bearer '.$token)
                ->getJson('/api/v1/admin/'.$resource)
                ->assertOk()
                ->assertJsonStructure(['data' => ['data']]);
        }

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/admin/users', [
                'name' => 'EVEE Phase 4 Staff',
                'email' => 'phase4.staff@example.test',
                'role' => 'technician',
                'password' => 'StrongStaffPassword123!',
                'active' => true,
            ])
            ->assertCreated();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/admin/users', [
                'name' => 'Second Super Admin',
                'email' => 'second.super@example.test',
                'role' => 'super_admin',
                'password' => 'StrongSecondSuperPassword123!',
                'active' => true,
            ])
            ->assertUnprocessable();

        DB::table('website_settings')->updateOrInsert(
            ['key' => 'tax_rate'],
            ['value' => '10', 'created_at' => now(), 'updated_at' => now()]
        );
        $serviceId = DB::table('services')->value('id');
        $appointmentId = DB::table('appointments')->insertGetId([
            'reference' => 'APT-PHASE4',
            'service_id' => $serviceId,
            'customer_name' => 'Phase 4 Customer',
            'phone' => '03001234568',
            'scooter_model' => 'EVEE Test',
            'preferred_date' => now()->addDay()->toDateString(),
            'preferred_time' => '10:00',
            'status' => 'pending',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $quotation = $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/admin/quotations', [
                'appointment_id' => $appointmentId,
                'discount' => 100,
                'items' => [
                    ['description' => 'Battery inspection', 'quantity' => 1, 'unit_price' => 500],
                    ['description' => 'Brake service', 'quantity' => 2, 'unit_price' => 250],
                ],
            ])
            ->assertCreated();
        $this->assertEqualsWithDelta(1000, (float) $quotation->json('data.subtotal'), 0.01);
        $this->assertEqualsWithDelta(90, (float) $quotation->json('data.tax'), 0.01);
        $this->assertEqualsWithDelta(990, (float) $quotation->json('data.total'), 0.01);
    }

    public function test_admin_dashboard_requires_authentication(): void
    {
        $this->getJson('/api/v1/admin/dashboard')
            ->assertUnauthorized();
    }

    public function test_password_reset_does_not_reveal_if_an_email_exists_and_revokes_tokens(): void
    {
        $this->seed();
        config(['mail.default' => 'smtp']);
        Notification::fake();

        $user = User::where('email', 'admin@evee.local')->firstOrFail();
        $oldToken = $user->createToken('test-session')->plainTextToken;
        $resetRequest = ['email' => 'admin@evee.local'];
        $knownResponse = $this->postJson('/api/v1/auth/forgot-password', $resetRequest)
            ->assertOk()
            ->json('message');
        $unknownResponse = $this->postJson('/api/v1/auth/forgot-password', [
            'email' => 'missing@example.com',
        ])->assertOk()->json('message');

        $this->assertSame($knownResponse, $unknownResponse);
        $this->assertSame(
            'If an account exists for that email, reset instructions will be sent.',
            $knownResponse
        );

        $token = null;
        Notification::assertSentTo($user, ResetPasswordNotification::class, function ($notification) use (&$token) {
            $token = $notification->token;

            return true;
        });
        $this->assertNotNull($token);

        $this->postJson('/api/v1/auth/reset-password', [
            'token' => $token,
            'email' => $user->email,
            'password' => 'A new secure password',
            'password_confirmation' => 'A new secure password',
        ])->assertOk();

        $this->assertTrue(Hash::check('A new secure password', $user->fresh()->password));
        $this->withToken($oldToken)->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_password_reset_rejects_mailers_that_log_or_discard_reset_tokens(): void
    {
        config([
            'mail.default' => 'failover',
            'mail.mailers.failover' => [
                'transport' => 'failover',
                'mailers' => ['smtp', 'log'],
            ],
        ]);

        $this->postJson('/api/v1/auth/forgot-password', [
            'email' => 'missing@example.com',
        ])->assertStatus(503)
            ->assertJson(['message' => 'Password reset is temporarily unavailable.']);
    }

    public function test_login_endpoint_is_rate_limited(): void
    {
        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/v1/auth/login', [
                'email' => 'missing@example.com',
                'password' => 'invalid-password',
            ])->assertUnprocessable();
        }

        $this->postJson('/api/v1/auth/login', [
            'email' => 'missing@example.com',
            'password' => 'invalid-password',
        ])->assertTooManyRequests();
    }

    public function test_first_admin_can_only_be_provisioned_once_from_the_console(): void
    {
        $this->artisan('evee:provision-admin')
            ->expectsQuestion('Admin name', 'Owner Admin')
            ->expectsQuestion('Admin email', 'owner@example.com')
            ->expectsQuestion('Phone number (optional)', '')
            ->expectsQuestion('Password (minimum 12 characters)', 'A secure owner password')
            ->expectsQuestion('Confirm password', 'A secure owner password')
            ->assertExitCode(0);

        $admin = User::where('email', 'owner@example.com')->firstOrFail();
        $this->assertSame('super_admin', DB::table('roles')->where('id', $admin->role_id)->value('name'));
        $this->assertTrue(Hash::check('A secure owner password', $admin->password));

        $this->artisan('evee:provision-admin')->assertExitCode(1);
    }

    public function test_admin_can_create_sale_and_deduct_stock(): void
    {
        $this->seed();
        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@evee.local',
            'password' => env('SEED_ADMIN_PASSWORD'),
        ]);
        $token = $login->json('data.token');

        $productId = DB::table('products')->insertGetId([
            'name' => 'EVEE Charger',
            'slug' => 'evee-charger-test',
            'sku' => 'EV-CH-TEST',
            'price' => 12500,
            'stock' => 5,
            'minimum_stock' => 1,
            'active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/admin/sales', [
                'customer_name' => 'Test Customer',
                'phone' => '03111222333',
                'items' => [['product_id' => $productId, 'quantity' => 2]],
                'tax_percent' => 5,
                'payment_method' => 'Cash',
                'payment_amount' => 26250,
            ])
            ->assertCreated()
            ->assertJsonStructure(['data' => ['id', 'reference', 'total', 'paid_amount']]);

        $this->assertDatabaseHas('products', ['id' => $productId, 'stock' => 3]);
        $this->assertDatabaseHas('orders', ['customer_name' => 'Test Customer', 'payment_status' => 'paid']);
        $this->assertDatabaseHas('stock_movements', ['product_id' => $productId, 'type' => 'sale', 'quantity' => -2]);
    }

    public function test_sale_prevents_overselling(): void
    {
        $this->seed();
        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@evee.local',
            'password' => env('SEED_ADMIN_PASSWORD'),
        ]);
        $token = $login->json('data.token');
        $productId = DB::table('products')->insertGetId([
            'name' => 'Low Stock Part',
            'slug' => 'low-stock-part-test',
            'sku' => 'EV-LS-TEST',
            'price' => 500,
            'stock' => 1,
            'active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/admin/sales', [
                'customer_name' => 'Test Customer',
                'phone' => '03111222333',
                'items' => [['product_id' => $productId, 'quantity' => 2]],
                'payment_method' => 'Cash',
            ])
            ->assertStatus(422);
    }

    public function test_admin_can_create_expense_and_purchase(): void
    {
        $this->seed();
        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@evee.local',
            'password' => env('SEED_ADMIN_PASSWORD'),
        ]);
        $token = $login->json('data.token');
        $categoryId = DB::table('expense_categories')->where('slug', 'rent')->value('id');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/admin/expenses', [
                'expense_category_id' => $categoryId,
                'description' => 'Workshop rent',
                'amount' => 50000,
                'expense_date' => now()->toDateString(),
                'payment_method' => 'Bank Transfer',
                'reference_number' => 'RENT-TEST',
            ])
            ->assertCreated();
        $this->assertDatabaseHas('expenses', ['description' => 'Workshop rent', 'amount' => 50000]);

        $supplierId = DB::table('suppliers')->insertGetId([
            'business_name' => 'EVEE Parts Supplier',
            'phone' => '03100000000',
            'active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $productId = DB::table('products')->insertGetId([
            'name' => 'Test Battery',
            'slug' => 'test-battery',
            'sku' => 'EV-BAT-TEST',
            'price' => 20000,
            'stock' => 0,
            'active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/admin/purchases', [
                'supplier_id' => $supplierId,
                'items' => [['product_id' => $productId, 'quantity' => 3, 'unit_cost' => 15000]],
                'payment_method' => 'Bank Transfer',
            ])
            ->assertCreated();
        $this->assertDatabaseHas('purchases', ['supplier_id' => $supplierId, 'status' => 'draft']);
    }

    public function test_admin_can_create_staff_and_server_calculated_quotation(): void
    {
        $this->seed();
        $seedAdmin = User::where('email', 'admin@evee.local')->firstOrFail();
        if (! DB::table('roles')->where('name', 'super_admin')->exists()) {
            DB::table('roles')->insert([
                'name' => 'super_admin',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
        $seedAdmin->update([
            'role_id' => DB::table('roles')->where('name', 'super_admin')->value('id'),
            'active' => true,
        ]);
        $seedAdmin->refresh();
        $this->assertSame('super_admin', DB::table('roles')->where('id', $seedAdmin->role_id)->value('name'));
        Sanctum::actingAs($seedAdmin);

        $this->postJson('/api/v1/admin/users', [
            'name' => 'EVEE Technician',
            'email' => 'staff.phase4@example.test',
            'role' => 'technician',
            'password' => 'StrongStaffPassword123!',
            'active' => true,
        ])
            ->assertCreated();

        $appointmentId = DB::table('appointments')->insertGetId([
            'reference' => 'APT-PHASE4',
            'service_id' => DB::table('services')->value('id'),
            'customer_name' => 'Phase 4 Customer',
            'phone' => '03001234568',
            'scooter_model' => 'EVEE Test',
            'preferred_date' => now()->addDay()->toDateString(),
            'preferred_time' => '10:00',
            'status' => 'pending',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('website_settings')->updateOrInsert(
            ['key' => 'tax_rate'],
            ['value' => '10', 'created_at' => now(), 'updated_at' => now()]
        );
        $quotation = $this->postJson('/api/v1/admin/quotations', [
            'appointment_id' => $appointmentId,
            'discount' => 100,
            'items' => [
                ['description' => 'Battery inspection', 'quantity' => 1, 'unit_price' => 500],
                ['description' => 'Brake service', 'quantity' => 2, 'unit_price' => 250],
            ],
        ])
            ->assertCreated();

        $this->assertEqualsWithDelta(1000, (float) $quotation->json('data.subtotal'), 0.01);
        $this->assertEqualsWithDelta(90, (float) $quotation->json('data.tax'), 0.01);
        $this->assertEqualsWithDelta(990, (float) $quotation->json('data.total'), 0.01);
    }
}

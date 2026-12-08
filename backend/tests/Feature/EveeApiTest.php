<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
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

        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@evee.local',
            'password' => 'ChangeMe123!',
        ]);
        $login->assertOk()->assertJsonStructure(['data' => ['token']]);
        $token = $login->json('data.token');

        $this->withHeader('Authorization', 'Bearer ' . $token)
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
            $this->withHeader('Authorization', 'Bearer ' . $token)
                ->getJson('/api/v1/admin/' . $resource)
                ->assertOk()
                ->assertJsonStructure(['data' => ['data']]);
        }
    }

    public function test_admin_dashboard_requires_authentication(): void
    {
        $this->getJson('/api/v1/admin/dashboard')
            ->assertUnauthorized();
    }

    public function test_admin_can_create_sale_and_deduct_stock(): void
    {
        $this->seed();
        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@evee.local',
            'password' => 'ChangeMe123!',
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

        $this->withHeader('Authorization', 'Bearer ' . $token)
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
            'password' => 'ChangeMe123!',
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

        $this->withHeader('Authorization', 'Bearer ' . $token)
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
            'password' => 'ChangeMe123!',
        ]);
        $token = $login->json('data.token');
        $categoryId = DB::table('expense_categories')->where('slug', 'rent')->value('id');

        $this->withHeader('Authorization', 'Bearer ' . $token)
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
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/admin/purchases', [
                'supplier_id' => $supplierId,
                'items' => [['product_id' => $productId, 'quantity' => 3, 'unit_cost' => 15000]],
                'payment_method' => 'Bank Transfer',
            ])
            ->assertCreated();
        $this->assertDatabaseHas('purchases', ['supplier_id' => $supplierId, 'status' => 'draft']);
    }
}

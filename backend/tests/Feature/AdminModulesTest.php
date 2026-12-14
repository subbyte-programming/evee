<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminModulesTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        $roleId = DB::table('roles')->where('name', 'super_admin')->value('id');
        if (! $roleId) {
            $roleId = DB::table('roles')->insertGetId([
                'name' => 'super_admin',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
        $user = User::create([
            'name' => 'EVEE Admin',
            'email' => 'admin@example.test',
            'role_id' => $roleId,
            'password' => Hash::make('TestPassword123!'),
            'active' => true,
        ]);
        Sanctum::actingAs($user);

        return $user;
    }

    public function test_admin_can_manage_categories_and_products(): void
    {
        $this->admin();

        $category = $this->postJson('/api/v1/admin/categories', [
            'name' => 'Scooters',
            'slug' => 'scooters',
            'active' => true,
        ])->assertCreated();

        $categoryId = $category->json('data.id');
        $product = $this->postJson('/api/v1/admin/products', [
            'name' => 'EVEE One',
            'slug' => 'evee-one',
            'description' => 'Test product',
            'price' => 250000,
            'stock' => 4,
            'minimum_stock' => 2,
            'sku' => 'EVEE-ONE',
            'product_category_id' => $categoryId,
            'active' => true,
        ])->assertCreated();

        $productId = $product->json('data.id');
        $this->deleteJson('/api/v1/admin/categories/'.$categoryId)
            ->assertUnprocessable();
        $this->deleteJson('/api/v1/admin/products/'.$productId)
            ->assertOk();
        $this->deleteJson('/api/v1/admin/categories/'.$categoryId)
            ->assertOk();
    }

    public function test_inventory_adjustment_cannot_create_negative_stock(): void
    {
        $this->admin();
        $categoryId = DB::table('product_categories')->insertGetId([
            'name' => 'Scooters', 'slug' => 'scooters', 'active' => true,
            'created_at' => now(), 'updated_at' => now(),
        ]);
        $productId = DB::table('products')->insertGetId([
            'name' => 'EVEE Test', 'slug' => 'evee-test', 'price' => 100,
            'stock' => 2, 'minimum_stock' => 1, 'active' => true,
            'product_category_id' => $categoryId, 'created_at' => now(), 'updated_at' => now(),
        ]);

        $this->postJson('/api/v1/admin/inventory/'.$productId.'/adjust', [
            'quantity' => -3,
            'reason' => 'Damaged stock',
        ])->assertUnprocessable();

        $this->postJson('/api/v1/admin/inventory/'.$productId.'/adjust', [
            'quantity' => 5,
            'reason' => 'Stock receipt',
        ])->assertOk();
        $this->assertDatabaseHas('products', ['id' => $productId, 'stock' => 7]);
    }

    public function test_user_role_and_status_controls_are_admin_only(): void
    {
        $admin = $this->admin();
        $this->assertSame('super_admin', DB::table('roles')->where('id', $admin->role_id)->value('name'));
        $customerRoleId = DB::table('roles')->where('name', 'customer')->value('id');
        $customer = User::create([
            'name' => 'Customer', 'email' => 'customer@example.test',
            'role_id' => $customerRoleId, 'password' => Hash::make('Password123!'),
            'active' => true,
        ]);

        $this->putJson('/api/v1/admin/users/'.$customer->id, [
            'role' => 'technician',
            'active' => false,
        ])->assertOk();

        $this->assertDatabaseHas('users', ['id' => $customer->id, 'active' => false]);
        $this->assertSame('technician', DB::table('roles')->where('id', DB::table('users')->where('id', $customer->id)->value('role_id'))->value('name'));
        $this->putJson('/api/v1/admin/users/'.$admin->id, [
            'role' => 'customer',
        ])->assertUnprocessable();
    }

    public function test_admin_can_create_staff_and_server_calculates_quotation_totals(): void
    {
        $this->admin();
        DB::table('website_settings')->insert([
            'key' => 'tax_rate', 'value' => '10', 'created_at' => now(), 'updated_at' => now(),
        ]);

        $this->postJson('/api/v1/admin/users', [
            'name' => 'EVEE Technician',
            'email' => 'staff@example.test',
            'phone' => '03001234567',
            'role' => 'technician',
            'password' => 'StrongStaffPassword123!',
            'active' => true,
        ])->assertCreated();

        $serviceCategoryId = DB::table('service_categories')->insertGetId([
            'name' => 'Scooter Care', 'slug' => 'scooter-care', 'active' => true,
            'created_at' => now(), 'updated_at' => now(),
        ]);
        $serviceId = DB::table('services')->insertGetId([
            'service_category_id' => $serviceCategoryId, 'name' => 'Inspection', 'slug' => 'inspection',
            'active' => true, 'created_at' => now(), 'updated_at' => now(),
        ]);
        $appointmentId = DB::table('appointments')->insertGetId([
            'reference' => 'APT-TEST',
            'service_id' => $serviceId,
            'customer_name' => 'Test Customer',
            'phone' => '03001234568',
            'scooter_model' => 'EVEE One',
            'preferred_date' => now()->addDay()->toDateString(),
            'preferred_time' => '10:00',
            'status' => 'pending',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $quotation = $this->postJson('/api/v1/admin/quotations', [
            'appointment_id' => $appointmentId,
            'discount' => 100,
            'items' => [
                ['description' => 'Battery inspection', 'quantity' => 1, 'unit_price' => 500],
                ['description' => 'Brake service', 'quantity' => 2, 'unit_price' => 250],
            ],
        ])->assertCreated();

        $this->assertEqualsWithDelta(1000, (float) $quotation->json('data.subtotal'), 0.01);
        $this->assertEqualsWithDelta(90, (float) $quotation->json('data.tax'), 0.01);
        $this->assertEqualsWithDelta(990, (float) $quotation->json('data.total'), 0.01);
    }
}

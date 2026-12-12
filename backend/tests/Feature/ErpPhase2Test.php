<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ErpPhase2Test extends TestCase
{
    use RefreshDatabase;

    private function adminToken(): string
    {
        $this->seed();
        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@evee.local',
            'password' => env('SEED_ADMIN_PASSWORD'),
        ]);
        $login->assertOk();

        return $login->json('data.token');
    }

    public function test_sale_creation_calculates_totals_deducts_stock_and_creates_invoice(): void
    {
        $token = $this->adminToken();
        $productId = DB::table('products')->insertGetId([
            'name' => 'EVEE Charger',
            'slug' => 'evee-charger-phase-two',
            'sku' => 'EV-C-PT',
            'price' => 12500,
            'stock' => 5,
            'minimum_stock' => 1,
            'active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $response = $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/admin/sales', [
                'customer_name' => 'Test Customer',
                'phone' => '03111222333',
                'items' => [['product_id' => $productId, 'quantity' => 2]],
                'tax_percent' => 5,
                'payment_method' => 'Cash',
                'payment_amount' => 26250,
            ]);
        $response->assertCreated()
            ->assertJsonPath('data.total', 26250)
            ->assertJsonPath('data.paid_amount', 26250);

        $this->assertDatabaseHas('products', ['id' => $productId, 'stock' => 3]);
        $this->assertDatabaseHas('stock_movements', ['product_id' => $productId, 'type' => 'sale', 'quantity' => -2]);
        $this->assertDatabaseHas('invoices', ['order_id' => DB::table('orders')->where('customer_name', 'Test Customer')->value('id')]);
    }

    public function test_sale_rejects_overselling(): void
    {
        $token = $this->adminToken();
        $productId = DB::table('products')->insertGetId([
            'name' => 'Low Stock Part',
            'slug' => 'low-stock-part-phase-two',
            'sku' => 'EV-LS-PT',
            'price' => 500,
            'stock' => 1,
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
                'payment_method' => 'Cash',
            ])
            ->assertStatus(422);
    }

    public function test_expense_and_purchase_creation(): void
    {
        $token = $this->adminToken();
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

        $supplierId = DB::table('suppliers')->insertGetId([
            'business_name' => 'EVEE Parts Supplier',
            'phone' => '03100000000',
            'active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $productId = DB::table('products')->insertGetId([
            'name' => 'Test Battery',
            'slug' => 'test-battery-phase-two',
            'sku' => 'EV-BAT-PT',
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

        $this->assertDatabaseHas('expenses', ['description' => 'Workshop rent']);
        $this->assertDatabaseHas('purchases', ['supplier_id' => $supplierId, 'status' => 'draft']);
    }
}

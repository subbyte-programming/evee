<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PhaseThreeTest extends TestCase
{
    use RefreshDatabase;

    private function createProduct(string $slug = 'phase-three-scooter', int $stock = 5): int
    {
        return DB::table('products')->insertGetId([
            'name' => 'EVEE Test Scooter',
            'slug' => $slug,
            'sku' => 'EV-PT-'.strtoupper(substr($slug, -4)),
            'description' => 'Test electric mobility product.',
            'price' => 250000,
            'stock' => $stock,
            'minimum_stock' => 1,
            'active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function test_public_catalog_cart_and_checkout_flow(): void
    {
        $this->seed();
        $categoryId = DB::table('product_categories')->insertGetId([
            'name' => 'Electric Scooters',
            'slug' => 'electric-scooters-phase-three',
            'active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $productId = DB::table('products')->insertGetId([
            'name' => 'EVEE Test Scooter',
            'slug' => 'evee-test-scooter-phase-three',
            'sku' => 'EV-SCOOTER-PT',
            'description' => 'Test electric mobility product.',
            'specifications' => json_encode(['range' => '80 km']),
            'price' => 250000,
            'stock' => 5,
            'minimum_stock' => 1,
            'active' => true,
            'product_category_id' => $categoryId,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->getJson('/api/v1/categories')->assertOk();
        $this->getJson('/api/v1/products/'.$productId)->assertOk();

        $sessionId = 'phase-three-session';
        $this->postJson('/api/v1/cart/items', [
            'session_id' => $sessionId,
            'product_id' => $productId,
            'quantity' => 2,
        ])->assertCreated();

        $this->postJson('/api/v1/checkout', [
            'session_id' => $sessionId,
            'customer_name' => 'Storefront Customer',
            'email' => 'storefront@example.com',
            'phone' => '03112223333',
            'country' => 'Pakistan',
            'city' => 'Karachi',
            'address' => 'Test delivery address',
            'postal_code' => '75300',
            'payment_method' => 'Cash on Delivery',
            'shipping' => 500,
        ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'placed');

        $this->assertDatabaseHas('products', ['id' => $productId, 'stock' => 3]);
        $this->assertDatabaseHas('orders', ['customer_name' => 'Storefront Customer', 'payment_status' => 'unpaid']);
        $this->assertDatabaseHas('invoices', ['order_id' => DB::table('orders')->where('customer_name', 'Storefront Customer')->value('id')]);
    }

    public function test_customer_can_only_read_their_own_orders(): void
    {
        $this->seed();
        $customerRoleId = DB::table('roles')->where('name', 'customer')->value('id');
        $userOne = DB::table('users')->insertGetId([
            'name' => 'Customer One',
            'email' => 'customer-one@example.com',
            'phone' => '03110000001',
            'role_id' => $customerRoleId,
            'password' => Hash::make('Password123!'),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $customerOneId = DB::table('customers')->insertGetId([
            'user_id' => $userOne,
            'full_name' => 'Customer One',
            'phone' => '03110000001',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $userTwo = DB::table('users')->insertGetId([
            'name' => 'Customer Two',
            'email' => 'customer-two@example.com',
            'phone' => '03110000002',
            'role_id' => $customerRoleId,
            'password' => Hash::make('Password123!'),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $customerTwoId = DB::table('customers')->insertGetId([
            'user_id' => $userTwo,
            'full_name' => 'Customer Two',
            'phone' => '03110000002',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $orderId = DB::table('orders')->insertGetId([
            'reference' => 'EV-ORD-ISOLATION',
            'customer_id' => $customerOneId,
            'subtotal' => 1000,
            'discount' => 0,
            'tax' => 0,
            'total' => 1000,
            'paid_amount' => 0,
            'status' => 'placed',
            'payment_status' => 'unpaid',
            'customer_name' => 'Customer One',
            'phone' => '03110000001',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'customer-two@example.com',
            'password' => 'Password123!',
        ]);
        $token = $login->json('data.token');
        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/v1/customer/orders/'.$orderId)
            ->assertNotFound();

        $this->assertDatabaseHas('orders', ['id' => $orderId, 'customer_id' => $customerOneId]);
        $this->assertNotEquals($customerOneId, $customerTwoId);
    }

    public function test_public_order_tracking_requires_reference_and_phone(): void
    {
        DB::table('orders')->insert([
            'reference' => 'EV-ORD-TRACK-TEST',
            'subtotal' => 1000,
            'discount' => 0,
            'tax' => 0,
            'total' => 1000,
            'paid_amount' => 0,
            'status' => 'placed',
            'payment_status' => 'unpaid',
            'customer_name' => 'Tracking Customer',
            'phone' => '03115550000',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->postJson('/api/v1/orders/track', [
            'reference' => 'EV-ORD-TRACK-TEST',
            'phone' => '03115550000',
        ])->assertOk();

        $this->postJson('/api/v1/orders/track', [
            'reference' => 'EV-ORD-TRACK-TEST',
            'phone' => '03119999999',
        ])->assertNotFound();
    }

    public function test_registration_creates_customer_profile_and_notification(): void
    {
        $this->seed();
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Registered Customer',
            'email' => 'registered-customer@example.com',
            'phone' => '03118880000',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
        ])
            ->assertCreated()
            ->assertJsonStructure(['data' => ['token', 'user']]);

        $this->assertDatabaseHas('customers', [
            'full_name' => 'Registered Customer',
            'phone' => '03118880000',
        ]);
        $this->assertDatabaseHas('notifications', [
            'type' => 'registration_completed',
        ]);
    }

    public function test_customer_password_change_requires_current_password(): void
    {
        $this->seed();
        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@evee.local',
            'password' => env('SEED_ADMIN_PASSWORD'),
        ]);
        $token = $login->json('data.token');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->putJson('/api/v1/customer/password', [
                'current_password' => 'wrong-password',
                'password' => 'NewPassword123!',
                'password_confirmation' => 'NewPassword123!',
            ])
            ->assertStatus(422);
    }

    public function test_booking_availability_excludes_conflicting_slots(): void
    {
        $this->seed();
        $serviceId = DB::table('services')->value('id');
        $this->postJson('/api/v1/bookings', [
            'customer_name' => 'Booking Customer',
            'phone' => '03117770000',
            'service_id' => $serviceId,
            'scooter_model' => 'EVEE Test',
            'preferred_date' => now()->addDay()->toDateString(),
            'preferred_time' => '09:00',
        ])->assertCreated();

        $response = $this->getJson('/api/v1/bookings/availability?date='.now()->addDay()->toDateString());
        $response->assertOk();
        $this->assertNotContains('09:00', $response->json('data.available_slots'));
    }

    public function test_authorized_admin_can_export_csv_pdf_and_xlsx_reports(): void
    {
        $this->seed();
        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@evee.local',
            'password' => env('SEED_ADMIN_PASSWORD'),
        ]);
        $token = $login->json('data.token');

        foreach (['csv', 'pdf', 'xlsx'] as $format) {
            $this->withHeader('Authorization', 'Bearer '.$token)
                ->get('/api/v1/admin/reports/export?type=sales&format='.$format)
                ->assertOk();
        }
    }
}

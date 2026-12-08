<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('customer_addresses')) {
            Schema::create('customer_addresses', function (Blueprint $table) {
                $table->id();
                $table->foreignId('customer_id')->constrained()->cascadeOnDelete();
                $table->string('label')->default('Home');
                $table->string('full_name');
                $table->string('phone');
                $table->string('country')->default('Pakistan');
                $table->string('city');
                $table->text('address');
                $table->string('postal_code')->nullable();
                $table->text('delivery_instructions')->nullable();
                $table->boolean('is_default')->default(false);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('wishlists')) {
            Schema::create('wishlists', function (Blueprint $table) {
                $table->id();
                $table->foreignId('customer_id')->constrained()->cascadeOnDelete();
                $table->foreignId('product_id')->constrained()->cascadeOnDelete();
                $table->timestamps();
                $table->unique(['customer_id', 'product_id']);
            });
        }

        if (! Schema::hasTable('product_reviews')) {
            Schema::create('product_reviews', function (Blueprint $table) {
                $table->id();
                $table->foreignId('product_id')->constrained()->cascadeOnDelete();
                $table->foreignId('customer_id')->nullable()->constrained()->nullOnDelete();
                $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
                $table->unsignedTinyInteger('rating');
                $table->string('title')->nullable();
                $table->text('review');
                $table->json('images')->nullable();
                $table->string('status')->default('pending');
                $table->timestamps();
                $table->unique(['product_id', 'customer_id', 'order_id']);
            });
        }

        if (! Schema::hasTable('order_status_histories')) {
            Schema::create('order_status_histories', function (Blueprint $table) {
                $table->id();
                $table->foreignId('order_id')->constrained()->cascadeOnDelete();
                $table->string('status');
                $table->text('notes')->nullable();
                $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('cms_sections')) {
            Schema::create('cms_sections', function (Blueprint $table) {
                $table->id();
                $table->string('key')->unique();
                $table->string('title')->nullable();
                $table->text('subtitle')->nullable();
                $table->string('background_image')->nullable();
                $table->string('cta_label')->nullable();
                $table->string('cta_url')->nullable();
                $table->json('payload')->nullable();
                $table->boolean('active')->default(true);
                $table->timestamps();
            });
        }

        if (Schema::hasTable('orders')) {
            Schema::table('orders', function (Blueprint $table) {
                if (! Schema::hasColumn('orders', 'shipping')) $table->decimal('shipping', 12, 2)->default(0);
                if (! Schema::hasColumn('orders', 'country')) $table->string('country')->default('Pakistan');
                if (! Schema::hasColumn('orders', 'city')) $table->string('city')->nullable();
                if (! Schema::hasColumn('orders', 'postal_code')) $table->string('postal_code')->nullable();
                if (! Schema::hasColumn('orders', 'delivery_instructions')) $table->text('delivery_instructions')->nullable();
                if (! Schema::hasColumn('orders', 'payment_proof')) $table->string('payment_proof')->nullable();
                if (! Schema::hasColumn('orders', 'payment_reference')) $table->string('payment_reference')->nullable();
            });
        }

        if (Schema::hasTable('appointments')) {
            Schema::table('appointments', function (Blueprint $table) {
                if (! Schema::hasColumn('appointments', 'cancel_reason')) $table->text('cancel_reason')->nullable();
                if (! Schema::hasColumn('appointments', 'reschedule_reason')) $table->text('reschedule_reason')->nullable();
                if (! Schema::hasColumn('appointments', 'vehicle_photos')) $table->json('vehicle_photos')->nullable();
                if (! Schema::hasColumn('appointments', 'service_location')) $table->string('service_location')->nullable();
                if (! Schema::hasColumn('appointments', 'technician_id')) {
                    $table->foreignId('technician_id')->nullable()->after('service_id')->constrained('technicians')->nullOnDelete();
                }
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('cms_sections');
        Schema::dropIfExists('order_status_histories');
        Schema::dropIfExists('product_reviews');
        Schema::dropIfExists('wishlists');
        Schema::dropIfExists('customer_addresses');
    }
};

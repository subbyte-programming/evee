<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('appointments') && ! Schema::hasColumn('appointments', 'technician_id')) {
            Schema::table('appointments', function (Blueprint $table) {
                $table->foreignId('technician_id')->nullable()->constrained('technicians')->nullOnDelete();
            });
        }
        if (Schema::hasTable('orders') && ! Schema::hasColumn('orders', 'payment_proof')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->string('payment_proof')->nullable();
                $table->string('payment_reference')->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('appointments') && Schema::hasColumn('appointments', 'technician_id')) {
            Schema::table('appointments', function (Blueprint $table) {
                $table->dropConstrainedForeignId('technician_id');
            });
        }
    }
};

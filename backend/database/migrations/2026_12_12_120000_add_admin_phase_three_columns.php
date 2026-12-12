<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('users') && ! Schema::hasColumn('users', 'active')) {
            Schema::table('users', function (Blueprint $table) {
                $table->boolean('active')->default(true)->after('role_id');
            });
        }

        if (Schema::hasTable('quotations')) {
            Schema::table('quotations', function (Blueprint $table) {
                if (! Schema::hasColumn('quotations', 'valid_until')) {
                    $table->date('valid_until')->nullable()->after('total');
                }
                if (! Schema::hasColumn('quotations', 'admin_notes')) {
                    $table->text('admin_notes')->nullable()->after('valid_until');
                }
                if (! Schema::hasColumn('quotations', 'customer_id')) {
                    $table->unsignedBigInteger('customer_id')->nullable()->after('appointment_id');
                }
                if (! Schema::hasColumn('quotations', 'customer_name')) {
                    $table->string('customer_name')->nullable()->after('customer_id');
                }
                if (! Schema::hasColumn('quotations', 'customer_email')) {
                    $table->string('customer_email')->nullable()->after('customer_name');
                }
            });
        }

        if (Schema::hasTable('stock_movements')) {
            Schema::table('stock_movements', function (Blueprint $table) {
                if (! Schema::hasColumn('stock_movements', 'user_id')) {
                    $table->unsignedBigInteger('user_id')->nullable()->after('reason');
                }
                if (! Schema::hasColumn('stock_movements', 'notes')) {
                    $table->text('notes')->nullable()->after('reason');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('users') && Schema::hasColumn('users', 'active')) {
            Schema::table('users', fn (Blueprint $table) => $table->dropColumn('active'));
        }
    }
};

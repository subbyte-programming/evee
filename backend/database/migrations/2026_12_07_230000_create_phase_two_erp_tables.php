<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('products') && ! Schema::hasColumn('products', 'sku')) {
            Schema::table('products', function (Blueprint $table) {
                $table->string('sku')->nullable()->unique()->after('name');
            });
        }
        if (! Schema::hasTable('suppliers')) {
            Schema::create('suppliers', function (Blueprint $table) {
                $table->id();
                $table->string('business_name');
                $table->string('contact_name')->nullable();
                $table->string('email')->nullable();
                $table->string('phone');
                $table->text('address')->nullable();
                $table->text('notes')->nullable();
                $table->boolean('active')->default(true);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('purchases')) {
            Schema::create('purchases', function (Blueprint $table) {
                $table->id();
                $table->string('reference')->unique();
                $table->foreignId('supplier_id')->constrained()->restrictOnDelete();
                $table->string('supplier_invoice_number')->nullable();
                $table->string('status')->default('draft');
                $table->decimal('subtotal', 12, 2)->default(0);
                $table->decimal('discount', 12, 2)->default(0);
                $table->decimal('tax', 12, 2)->default(0);
                $table->decimal('total', 12, 2)->default(0);
                $table->decimal('paid_amount', 12, 2)->default(0);
                $table->string('payment_status')->default('unpaid');
                $table->string('payment_method')->nullable();
                $table->string('payment_reference')->nullable();
                $table->string('document_path')->nullable();
                $table->char('currency', 3)->default('PKR');
                $table->decimal('exchange_rate', 18, 8)->default(1);
                $table->text('notes')->nullable();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('purchase_items')) {
            Schema::create('purchase_items', function (Blueprint $table) {
                $table->id();
                $table->foreignId('purchase_id')->constrained()->cascadeOnDelete();
                $table->foreignId('product_id')->constrained()->restrictOnDelete();
                $table->unsignedInteger('quantity');
                $table->unsignedInteger('received_quantity')->default(0);
                $table->decimal('unit_cost', 12, 2);
                $table->decimal('discount', 12, 2)->default(0);
                $table->decimal('tax', 12, 2)->default(0);
                $table->decimal('total', 12, 2);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('expense_categories')) {
            Schema::create('expense_categories', function (Blueprint $table) {
                $table->id();
                $table->string('name')->unique();
                $table->string('slug')->unique();
                $table->boolean('active')->default(true);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('expenses')) {
            Schema::create('expenses', function (Blueprint $table) {
                $table->id();
                $table->string('reference')->unique();
                $table->foreignId('expense_category_id')->constrained()->restrictOnDelete();
                $table->string('description');
                $table->decimal('amount', 12, 2);
                $table->char('currency', 3)->default('PKR');
                $table->decimal('exchange_rate', 18, 8)->default(1);
                $table->date('expense_date');
                $table->string('payment_method');
                $table->string('reference_number')->nullable();
                $table->string('receipt_path')->nullable();
                $table->string('status')->default('approved');
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('financial_transactions')) {
            Schema::create('financial_transactions', function (Blueprint $table) {
                $table->id();
                $table->string('reference')->unique();
                $table->string('direction');
                $table->string('type');
                $table->decimal('amount', 12, 2);
                $table->char('currency', 3)->default('PKR');
                $table->decimal('exchange_rate', 18, 8)->default(1);
                $table->string('payment_method');
                $table->string('payment_reference')->nullable();
                $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
                $table->foreignId('purchase_id')->nullable()->constrained()->nullOnDelete();
                $table->foreignId('customer_id')->nullable()->constrained()->nullOnDelete();
                $table->foreignId('supplier_id')->nullable()->constrained()->nullOnDelete();
                $table->text('notes')->nullable();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (Schema::hasTable('orders')) {
            Schema::table('orders', function (Blueprint $table) {
                if (! Schema::hasColumn('orders', 'discount')) $table->decimal('discount', 12, 2)->default(0);
                if (! Schema::hasColumn('orders', 'tax')) $table->decimal('tax', 12, 2)->default(0);
                if (! Schema::hasColumn('orders', 'paid_amount')) $table->decimal('paid_amount', 12, 2)->default(0);
                if (! Schema::hasColumn('orders', 'currency')) $table->char('currency', 3)->default('PKR');
                if (! Schema::hasColumn('orders', 'exchange_rate')) $table->decimal('exchange_rate', 18, 8)->default(1);
                if (! Schema::hasColumn('orders', 'invoice_snapshot')) $table->json('invoice_snapshot')->nullable();
                if (! Schema::hasColumn('orders', 'created_by')) $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            });
        }

        if (Schema::hasTable('invoices')) {
            Schema::table('invoices', function (Blueprint $table) {
                if (! Schema::hasColumn('invoices', 'snapshot')) $table->json('snapshot')->nullable();
                if (! Schema::hasColumn('invoices', 'paid_amount')) $table->decimal('paid_amount', 12, 2)->default(0);
                if (! Schema::hasColumn('invoices', 'remaining_amount')) $table->decimal('remaining_amount', 12, 2)->default(0);
                if (! Schema::hasColumn('invoices', 'currency')) $table->char('currency', 3)->default('PKR');
                if (! Schema::hasColumn('invoices', 'exchange_rate')) $table->decimal('exchange_rate', 18, 8)->default(1);
            });
        }

        if (Schema::hasTable('payments')) {
            Schema::table('payments', function (Blueprint $table) {
                if (! Schema::hasColumn('payments', 'direction')) $table->string('direction')->default('in');
                if (! Schema::hasColumn('payments', 'currency')) $table->char('currency', 3)->default('PKR');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('financial_transactions');
        Schema::dropIfExists('expenses');
        Schema::dropIfExists('expense_categories');
        Schema::dropIfExists('purchase_items');
        Schema::dropIfExists('purchases');
        Schema::dropIfExists('suppliers');
    }
};

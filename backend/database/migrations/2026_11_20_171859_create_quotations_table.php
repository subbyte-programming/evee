<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (! Schema::hasTable('quotations')) {
            Schema::create('quotations', function (Blueprint $table) {
                $table->id();
                $table->string('reference')->unique();
                $table->foreignId('appointment_id')->constrained()->cascadeOnDelete();
                $table->decimal('subtotal', 12, 2);
                $table->decimal('tax', 12, 2)->default(0);
                $table->decimal('total', 12, 2);
                $table->string('status')->default('draft');
                $table->timestamps();
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('quotations');
    }
};

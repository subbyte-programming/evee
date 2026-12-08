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
        Schema::create('appointments', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->foreignId('customer_id')->nullable()->constrained('customers')->nullOnDelete();
            $table->foreignId('service_id')->constrained('services')->restrictOnDelete();
            $table->string('customer_name');
            $table->string('phone');
            $table->string('email')->nullable();
            $table->string('address')->nullable();
            $table->string('scooter_model');
            $table->string('registration_number')->nullable();
            $table->text('problem_description')->nullable();
            $table->date('preferred_date');
            $table->time('preferred_time');
            $table->string('status')->default('pending');
            $table->decimal('quotation_amount', 12, 2)->nullable();
            $table->timestamp('estimated_completion_at')->nullable();
            $table->text('inspection_notes')->nullable();
            $table->timestamps();
            $table->softDeletes();
            $table->unique(['preferred_date', 'preferred_time']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('appointments');
    }
};

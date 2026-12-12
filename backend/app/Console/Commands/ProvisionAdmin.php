<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class ProvisionAdmin extends Command
{
    protected $signature = 'evee:provision-admin';

    protected $description = 'Interactively create the first EVEE administrator account';

    public function handle(): int
    {
        foreach (['super_admin', 'admin', 'sub_admin', 'manager', 'product_manager', 'customer', 'technician'] as $role) {
            if (! DB::table('roles')->where('name', $role)->exists()) {
                DB::table('roles')->insert([
                    'name' => $role,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }
        $privilegedRoleIds = DB::table('roles')->whereIn('name', ['super_admin', 'admin'])->pluck('id');
        if ($privilegedRoleIds->isNotEmpty() && User::whereIn('role_id', $privilegedRoleIds)->exists()) {
            $this->error('A privileged administrator account already exists. This command only provisions the first super administrator.');

            return self::FAILURE;
        }

        $name = trim((string) $this->ask('Admin name'));
        $email = strtolower(trim((string) $this->ask('Admin email')));
        $phone = trim((string) $this->ask('Phone number (optional)'));
        $password = $this->secret('Password (minimum 12 characters)');
        $confirmation = $this->secret('Confirm password');

        if ($name === '' || strlen($name) > 255 || ! filter_var($email, FILTER_VALIDATE_EMAIL)
            || strlen($phone) > 30
            || strlen($password) < 12 || ! hash_equals($password, (string) $confirmation)) {
            $this->error('Invalid name, email or phone, or password does not meet the minimum length or confirmation.');

            return self::FAILURE;
        }

        if (User::where('email', $email)->exists()
            || ($phone !== '' && User::where('phone', $phone)->exists())) {
            $this->error('That email or phone number is already in use. No account was changed.');

            return self::FAILURE;
        }

        DB::transaction(function () use ($name, $email, $phone, $password) {
            $roleId = DB::table('roles')->where('name', 'super_admin')->value('id');
            if (! $roleId) {
                $roleId = DB::table('roles')->insertGetId([
                    'name' => 'super_admin',
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            User::create([
                'name' => $name,
                'email' => $email,
                'phone' => $phone !== '' ? $phone : null,
                'role_id' => $roleId,
                'password' => Hash::make($password),
            ]);
        });

        $this->info("Administrator account created for {$email}.");

        return self::SUCCESS;
    }
}

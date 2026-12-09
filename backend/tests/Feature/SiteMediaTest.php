<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SiteMediaTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_upload_update_and_delete_homepage_media(): void
    {
        Storage::fake('public');
        config(['filesystems.site_media' => 'public']);
        $this->seed();
        $admin = User::where('email', 'admin@evee.local')->firstOrFail();
        $this->actingAs($admin, 'sanctum');

        $upload = $this->post('/api/v1/admin/site-media', [
            'placement' => 'hero',
            'slot' => 1,
            'title' => 'Homepage feature',
            'subtitle' => 'EVEE rides',
            'description' => 'A managed homepage slide.',
            'alt_text' => 'EVEE electric scooters.',
            'cta_label' => 'Explore',
            'cta_url' => '/vehicles',
            'sort_order' => 0,
            'is_active' => true,
            'file' => UploadedFile::fake()->image('hero.jpg'),
        ]);
        $upload
            ->assertCreated()
            ->assertJsonPath('data.placement', 'hero')
            ->assertJsonPath('data.media_type', 'image')
            ->assertJsonPath('data.title', 'Homepage feature');
        $this->assertStringContainsString('/storage/site-media/', $upload->json('data.media_url'));

        $media = DB::table('site_media')->where('title', 'Homepage feature')->first();
        $this->assertNotNull($media);
        Storage::disk('public')->assertExists($media->file_path);

        $this->post('/api/v1/admin/site-media', [
            'placement' => 'hero',
            'slot' => 1,
            'title' => 'Duplicate slot',
            'is_active' => true,
            'file' => UploadedFile::fake()->image('duplicate.jpg'),
        ], ['Accept' => 'application/json'])->assertUnprocessable()->assertJsonValidationErrors('slot');

        $oldPath = $media->file_path;
        $this->post('/api/v1/admin/site-media/'.$media->id, [
            'placement' => 'hero',
            'slot' => 1,
            'title' => 'Updated feature',
            'subtitle' => '',
            'description' => '',
            'alt_text' => '',
            'cta_label' => '',
            'cta_url' => '',
            'sort_order' => 2,
            'is_active' => false,
            'file' => UploadedFile::fake()->image('updated.jpg'),
        ])
            ->assertOk()
            ->assertJsonPath('data.title', 'Updated feature')
            ->assertJsonPath('data.is_active', false);

        $updated = DB::table('site_media')->where('id', $media->id)->first();
        $this->assertNotSame($oldPath, $updated->file_path);
        Storage::disk('public')->assertMissing($oldPath);
        Storage::disk('public')->assertExists($updated->file_path);

        $this->getJson('/api/v1/cms/media')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/cms/media?placement=hero')->assertOk()->assertJsonCount(0, 'data');

        $this->deleteJson('/api/v1/admin/site-media/'.$media->id)->assertOk();
        $this->assertDatabaseMissing('site_media', ['id' => $media->id]);
        Storage::disk('public')->assertMissing($updated->file_path);
    }

    public function test_public_media_endpoint_only_returns_active_items(): void
    {
        Storage::fake('public');
        config(['filesystems.site_media' => 'public']);
        $this->seed();

        foreach ([
            ['placement' => 'hero', 'slot' => 1, 'title' => 'Published slide', 'is_active' => true],
            ['placement' => 'card', 'slot' => null, 'title' => 'Draft card', 'is_active' => false],
        ] as $item) {
            $path = Storage::disk('public')->putFile('site-media', UploadedFile::fake()->image('item.jpg'));
            DB::table('site_media')->insert($item + [
                'media_type' => 'image',
                'file_path' => $path,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        $published = DB::table('site_media')->where('title', 'Published slide')->first();
        $this->getJson('/api/v1/cms/media')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Published slide')
            ->assertJsonPath('data.0.placement', 'hero')
            ->assertJsonPath('data.0.media_url', Storage::disk('public')->url($published->file_path));
        $this->getJson('/api/v1/cms/media?placement=card')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_admin_can_upload_public_video_media(): void
    {
        Storage::fake('public');
        config(['filesystems.site_media' => 'public']);
        $this->seed();
        $admin = User::where('email', 'admin@evee.local')->firstOrFail();
        $this->actingAs($admin, 'sanctum');

        $response = $this->post('/api/v1/admin/site-media', [
            'placement' => 'gallery',
            'title' => 'Workshop video',
            'is_active' => true,
            'file' => UploadedFile::fake()->create('workshop.mp4', 100, 'video/mp4'),
        ]);

        $response->assertCreated()->assertJsonPath('data.media_type', 'video');
        $this->getJson('/api/v1/cms/media?placement=gallery')
            ->assertOk()
            ->assertJsonPath('data.0.title', 'Workshop video')
            ->assertJsonPath('data.0.media_type', 'video');
    }

    public function test_non_admin_users_cannot_access_site_media_management(): void
    {
        $this->seed();
        $customerRole = DB::table('roles')->where('name', 'customer')->value('id');
        $customer = User::create([
            'name' => 'Media Test Customer',
            'email' => 'media-customer@example.test',
            'role_id' => $customerRole,
            'password' => Hash::make('Password123!'),
        ]);
        $this->actingAs($customer, 'sanctum');

        $this->getJson('/api/v1/admin/site-media')->assertForbidden();
        $this->postJson('/api/v1/admin/site-media', [])->assertForbidden();
    }
}

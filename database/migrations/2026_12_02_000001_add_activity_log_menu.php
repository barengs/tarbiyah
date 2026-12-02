<?php

use App\Models\Menu;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('menus')) {
            $parent = Menu::where('slug', 'pengaturan')->first();
            if ($parent) {
                Menu::updateOrCreate(
                    ['slug' => 'audit-trail'],
                    [
                        'parent_id'       => $parent->id,
                        'name'            => 'Log Aktivitas',
                        'icon'            => 'History',
                        'path'            => '/admin/log-aktivitas',
                        'permission_slug' => 'user',
                        'sort_order'      => 5,
                        'is_active'       => true,
                    ]
                );
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('menus')) {
            Menu::where('slug', 'audit-trail')->delete();
        }
    }
};

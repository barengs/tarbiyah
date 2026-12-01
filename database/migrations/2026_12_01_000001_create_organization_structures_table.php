<?php

use App\Models\Menu;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('organization_structures', function (Blueprint $table) {
            $table->id();
            $table->foreignId('educational_institution_id')
                ->constrained('educational_institutions')
                ->cascadeOnDelete();
            $table->string('name', 150);
            $table->string('period_label', 100)->nullable();
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('organization_structure_members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_structure_id')
                ->constrained('organization_structures')
                ->cascadeOnDelete();
            $table->unsignedBigInteger('parent_id')->nullable();
            $table->foreignId('teacher_id')
                ->nullable()
                ->constrained('teachers')
                ->nullOnDelete();
            $table->string('person_name', 150);
            $table->string('position', 120);
            $table->string('division', 120)->nullable();
            $table->text('responsibilities')->nullable();
            $table->integer('sort_order')->default(0);
            $table->timestamps();

            $table->foreign('parent_id')
                ->references('id')
                ->on('organization_structure_members')
                ->nullOnDelete();
        });

        // Daftarkan menu Struktur Organisasi di bawah Jenjang & Kurikulum secara idempotent
        if (Schema::hasTable('menus')) {
            $parent = Menu::where('slug', 'kurikulum')->first();
            if ($parent) {
                Menu::updateOrCreate(
                    ['slug' => 'struktur-organisasi'],
                    [
                        'parent_id'       => $parent->id,
                        'name'            => 'Struktur Organisasi',
                        'icon'            => 'Network',
                        'path'            => '/kurikulum/struktur-organisasi',
                        'permission_slug' => 'jenjang',
                        'sort_order'      => 6,
                        'is_active'       => true,
                    ]
                );
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('menus')) {
            Menu::where('slug', 'struktur-organisasi')->delete();
        }
        Schema::dropIfExists('organization_structure_members');
        Schema::dropIfExists('organization_structures');
    }
};

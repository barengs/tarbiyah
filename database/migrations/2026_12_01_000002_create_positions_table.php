<?php

use App\Models\Menu;
use App\Models\Position;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('positions', function (Blueprint $table) {
            $table->id();
            $table->string('code', 50)->nullable()->unique();
            $table->string('name', 120);
            $table->string('default_division', 120)->nullable();
            $table->text('description')->nullable();
            $table->integer('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::table('organization_structure_members', function (Blueprint $table) {
            $table->foreignId('position_id')
                ->nullable()
                ->after('teacher_id')
                ->constrained('positions')
                ->nullOnDelete();
        });

        // Seed default jabatan standar sekolah/madrasah
        $defaults = [
            ['code' => 'KEPALA',     'name' => 'Kepala Madrasah / Sekolah', 'default_division' => 'Pimpinan',            'sort_order' => 1, 'description' => 'Penanggung jawab utama penyelenggaraan pendidikan dan koordinasi seluruh bidang.'],
            ['code' => 'WAKA-KUR',   'name' => 'Wakil Kepala Kurikulum',    'default_division' => 'Kurikulum',           'sort_order' => 2, 'description' => 'Mengkoordinir penyusunan jadwal KBM, kurikulum, evaluasi, dan ujian.'],
            ['code' => 'WAKA-KES',   'name' => 'Wakil Kepala Kesiswaan',    'default_division' => 'Kesiswaan',           'sort_order' => 3, 'description' => 'Mengkoordinir pembinaan santri, kedisiplinan, absensi, dan kegiatan kesiswaan.'],
            ['code' => 'WAKA-SAR',   'name' => 'Koordinator Sarpras',       'default_division' => 'Sarana & Prasarana',  'sort_order' => 4, 'description' => 'Mengelola ruang kelas, fasilitas belajar, dan perlengkapan sekolah.'],
            ['code' => 'KA-TU',      'name' => 'Kepala Tata Usaha',         'default_division' => 'Tata Usaha',          'sort_order' => 5, 'description' => 'Mengelola administrasi persuratan, arsip akademik, dan data induk siswa.'],
            ['code' => 'BENDAHARA',  'name' => 'Bendahara Sekolah',         'default_division' => 'Keuangan',            'sort_order' => 6, 'description' => 'Mengelola anggaran operasional dan pelaporan keuangan jenjang.'],
            ['code' => 'KOOR-KBM',   'name' => 'Koordinator KBM',           'default_division' => 'Kurikulum',           'sort_order' => 7, 'description' => 'Memantau keterlaksanaan jam mengajar dan jurnal guru harian.'],
            ['code' => 'KOOR-AGAMA', 'name' => 'Koordinator Keagamaan',     'default_division' => 'Keagamaan & Tahfidz', 'sort_order' => 8, 'description' => 'Mengkoordinir program tahfidz, kajian kitab, dan pembinaan ibadah.'],
        ];

        foreach ($defaults as $item) {
            Position::firstOrCreate(['code' => $item['code']], $item);
        }

        if (Schema::hasTable('menus')) {
            $parent = Menu::where('slug', 'kurikulum')->first();
            if ($parent) {
                Menu::updateOrCreate(
                    ['slug' => 'jabatan'],
                    [
                        'parent_id'       => $parent->id,
                        'name'            => 'Master Jabatan',
                        'icon'            => 'Briefcase',
                        'path'            => '/kurikulum/jabatan',
                        'permission_slug' => 'jenjang',
                        'sort_order'      => 7,
                        'is_active'       => true,
                    ]
                );
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('menus')) {
            Menu::where('slug', 'jabatan')->delete();
        }
        Schema::table('organization_structure_members', function (Blueprint $table) {
            $table->dropConstrainedForeignId('position_id');
        });
        Schema::dropIfExists('positions');
    }
};

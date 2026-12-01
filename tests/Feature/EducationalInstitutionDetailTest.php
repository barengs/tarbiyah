<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\ClassGroup;
use App\Models\Classroom;
use App\Models\Education;
use App\Models\EducationClass;
use App\Models\EducationalInstitution;
use App\Models\EducationType;
use App\Models\LessonHour;
use App\Models\Program;
use App\Models\Student;
use App\Models\StudentClass;
use App\Models\Study;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class EducationalInstitutionDetailTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        Role::firstOrCreate(['name' => 'superadmin', 'guard_name' => 'api']);
        $this->admin = User::factory()->create(['role' => 'superadmin']);
        $this->admin->assignRole('superadmin');
    }

    public function test_show_returns_full_institution_details_including_headmaster_signature_and_stamp(): void
    {
        Storage::fake('public');

        $program = Program::firstOrCreate(
            ['name' => 'Kubar'],
            ['code' => 'KBR', 'is_active' => true]
        );

        $educationType = EducationType::firstOrCreate(['name' => 'Diniyah Salafiyah']);

        $year = AcademicYear::create([
            'year' => '1447/1448',
            'type' => 'triwulan',
            'periode' => 'ganjil',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'active' => true,
        ]);

        $headmaster = Teacher::create([
            'name' => 'KH. Abdurrahman',
            'nip' => '19800101',
            'gender' => 'L',
            'is_active' => true,
        ]);

        $institution = EducationalInstitution::create([
            'name' => 'Madrasah Diniyah Ula Test',
            'short_name' => 'Ula-T',
            'program_id' => $program->id,
            'education_type_id' => $educationType->id,
            'registration_number' => 'MDU-TEST-99',
            'progression_type' => 'triwulan',
            'status' => 'active',
            'headmaster_id' => $headmaster->id,
            'headmaster_name' => $headmaster->name,
        ]);

        $education = Education::create([
            'program_id' => $program->id,
            'educational_institution_id' => $institution->id,
            'name' => 'Ula Tingkat 1',
            'level' => 1,
        ]);

        $eduClass = EducationClass::create([
            'educational_institution_id' => $institution->id,
            'education_id' => $education->id,
            'code' => '1-ULA-TEST',
            'name' => 'Kelas I Ula',
            'level' => 1,
        ]);

        $classroom = Classroom::create([
            'educational_institution_id' => $institution->id,
            'code' => 'R-101',
            'name' => 'Ruang Abu Bakar',
            'capacity' => 30,
        ]);

        $study = Study::create([
            'educational_institution_id' => $institution->id,
            'code' => 'FQH',
            'name' => 'Fiqih Dasar',
            'kkm' => 75,
            'is_active' => true,
        ]);

        LessonHour::create([
            'educational_institution_id' => $institution->id,
            'name' => 'Jam Ke-1',
            'start_time' => '07:00',
            'end_time' => '08:00',
            'order' => 1,
        ]);

        $classGroup = ClassGroup::create([
            'academic_year_id' => $year->id,
            'program_id' => $program->id,
            'educational_institution_id' => $institution->id,
            'education_id' => $education->id,
            'education_class_id' => $eduClass->id,
            'classroom_id' => $classroom->id,
            'homeroom_teacher_id' => $headmaster->id,
            'code' => '1A-TEST',
            'name' => '1A Ula Test',
            'is_active' => true,
        ]);

        $student = Student::create([
            'nis' => '14479991',
            'name' => 'Zaid Santri',
            'gender' => 'L',
            'status' => 'Aktif',
        ]);

        StudentClass::create([
            'academic_year_id' => $year->id,
            'educational_institution_id' => $institution->id,
            'student_id' => $student->id,
            'class_group_id' => $classGroup->id,
            'status' => 'aktif',
        ]);

        // Upload signature & stamp via update endpoint
        $updateRes = $this->actingAs($this->admin, 'api')
            ->post("/api/master/institutions/{$institution->id}", [
                'name' => 'Madrasah Diniyah Ula Test',
                'progression_type' => 'triwulan',
                'headmaster_id' => $headmaster->id,
                'headmaster_signature' => UploadedFile::fake()->image('ttd.png', 200, 100),
                'stamp' => UploadedFile::fake()->image('stempel.png', 150, 150),
            ], ['Accept' => 'application/json']);

        $updateRes->assertStatus(200);
        $sigPath = $updateRes->json('data.headmaster_signature');
        $stampPath = $updateRes->json('data.stamp');

        $this->assertNotEmpty($sigPath);
        $this->assertNotEmpty($stampPath);
        Storage::disk('public')->assertExists($sigPath);
        Storage::disk('public')->assertExists($stampPath);

        // Fetch full detail
        $showRes = $this->actingAs($this->admin, 'api')
            ->getJson("/api/master/institutions/{$institution->id}");

        $showRes->assertStatus(200)
            ->assertJsonPath('data.headmaster.id', $headmaster->id)
            ->assertJsonPath('data.headmaster_name', 'KH. Abdurrahman')
            ->assertJsonPath('data.program.id', $program->id)
            ->assertJsonPath('data.education_type.id', $educationType->id)
            ->assertJsonPath('data.active_students_count', 1)
            ->assertJsonCount(1, 'data.educations')
            ->assertJsonCount(1, 'data.classes')
            ->assertJsonCount(1, 'data.class_groups')
            ->assertJsonCount(1, 'data.studies')
            ->assertJsonCount(1, 'data.lesson_hours')
            ->assertJsonCount(1, 'data.classrooms');

        $this->assertNotEmpty($showRes->json('data.headmaster_signature_url'));
        $this->assertNotEmpty($showRes->json('data.stamp_url'));

        // Remove signature and stamp
        $removeRes = $this->actingAs($this->admin, 'api')
            ->post("/api/master/institutions/{$institution->id}", [
                'name' => 'Madrasah Diniyah Ula Test',
                'progression_type' => 'triwulan',
                'remove_headmaster_signature' => '1',
                'remove_stamp' => '1',
            ], ['Accept' => 'application/json']);

        $removeRes->assertStatus(200)
            ->assertJsonPath('data.headmaster_signature', null)
            ->assertJsonPath('data.stamp', null);

        Storage::disk('public')->assertMissing($sigPath);
        Storage::disk('public')->assertMissing($stampPath);
    }

    public function test_scoped_program_user_cannot_view_other_program_institution_detail(): void
    {
        $kubar = Program::firstOrCreate(['name' => 'Kubar'], ['code' => 'KBR', 'is_active' => true]);
        $tibyan = Program::firstOrCreate(['name' => 'Tibyan'], ['code' => 'TBY', 'is_active' => true]);

        $role = Role::updateOrCreate(['name' => 'admin-kubar-test', 'guard_name' => 'api'], ['program_id' => $kubar->id]);
        Permission::firstOrCreate(['name' => 'jenjang.view', 'guard_name' => 'api']);
        $role->syncPermissions(['jenjang.view']);

        $kubarAdmin = User::factory()->create(['role' => 'admin-kubar-test']);
        $kubarAdmin->assignRole($role);

        $tibyanInst = EducationalInstitution::create([
            'name' => 'Tibyan Inst Test',
            'program_id' => $tibyan->id,
            'progression_type' => 'leveling',
            'status' => 'active',
        ]);

        $this->actingAs($kubarAdmin, 'api')
            ->getJson("/api/master/institutions/{$tibyanInst->id}")
            ->assertStatus(403);
    }
}

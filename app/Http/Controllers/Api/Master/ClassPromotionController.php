<?php

namespace App\Http\Controllers\Api\Master;

use App\Http\Controllers\Api\Main\AssessmentController;
use App\Http\Controllers\Controller;
use App\Models\AcademicQuarter;
use App\Models\AcademicYear;
use App\Models\ClassGroup;
use App\Models\Student;
use App\Models\StudentClass;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class ClassPromotionController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware('permission:kenaikan-kelas.update', only: ['bulkPromote']),
        ];
    }

    /**
     * Ambil daftar santri dalam rombel asal beserta evaluasi nilai akhir triwulan,
     * progres nilai, status remidi mapel khusus, dan rekomendasi kenaikan kelas.
     */
    public function candidates(Request $request, string $classGroupId)
    {
        try {
            $classGroup = ClassGroup::with([
                'academicYear',
                'educationalInstitution',
                'education',
                'program',
                'educationClass',
                'homeroomTeacher',
            ])->findOrFail($classGroupId);

            $yearId = (int) ($request->query('academic_year_id')
                ?? $classGroup->academic_year_id
                ?? AcademicYear::where('active', true)->value('id')
                ?? AcademicYear::latest('id')->value('id'));

            $quarter = $request->filled('academic_quarter_id')
                ? AcademicQuarter::find($request->query('academic_quarter_id'))
                : (AcademicQuarter::where('academic_year_id', $yearId)->where('active', true)->first()
                    ?? AcademicQuarter::where('academic_year_id', $yearId)->latest('id')->first());

            $eval = AssessmentController::buildQuarterlyEvaluation($classGroup, $yearId, $quarter);
            $evalByStudent = collect($eval['students'] ?? [])->keyBy('student_id');

            $memberships = StudentClass::with(['student'])
                ->where('class_group_id', $classGroupId)
                ->where('status', 'aktif')
                ->get()
                ->map(function ($m) use ($evalByStudent) {
                    $ev = $evalByStudent->get($m->student_id);
                    $m->evaluation = $ev;

                    return $m;
                });

            return response()->json([
                'status' => 'success',
                'message' => 'Data kandidat kenaikan kelas beserta evaluasi nilai triwulan berhasil diambil',
                'data' => [
                    'class_group' => $classGroup,
                    'quarter' => $quarter,
                    'summary' => $eval['summary'] ?? [],
                    'candidates' => $memberships,
                ],
            ], 200);
        } catch (\Exception $e) {
            Log::error('Error fetching promotion candidates: '.$e->getMessage());

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal mengambil data kandidat: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Eksekusi kenaikan kelas / mutasi / kelulusan massal.
     */
    public function bulkPromote(Request $request)
    {
        $validated = $request->validate([
            'source_class_group_id' => 'required|exists:class_groups,id',
            'target_class_group_id' => 'nullable|exists:class_groups,id',
            'target_academic_year_id' => 'nullable|exists:academic_years,id',
            'students' => 'required|array|min:1',
            'students.*.student_id' => 'required|exists:students,id',
            'students.*.action' => 'required|in:naik_kelas,tinggal_kelas,lulus_jenjang,lulus',
            'students.*.note' => 'nullable|string',
        ]);

        $sourceGroup = ClassGroup::findOrFail($validated['source_class_group_id']);
        $targetGroup = ! empty($validated['target_class_group_id'])
            ? ClassGroup::find($validated['target_class_group_id'])
            : null;

        $targetAcademicYearId = $validated['target_academic_year_id']
            ?? ($targetGroup ? $targetGroup->academic_year_id : $sourceGroup->academic_year_id);

        try {
            DB::beginTransaction();

            $promotedCount = 0;
            $retainedCount = 0;
            $graduatedLevelCount = 0;
            $graduatedCount = 0;

            foreach ($validated['students'] as $item) {
                $studentId = $item['student_id'];
                $action = $item['action'];
                $note = $item['note'] ?? null;

                $currentMembership = StudentClass::where('class_group_id', $sourceGroup->id)
                    ->where('student_id', $studentId)
                    ->where('status', 'aktif')
                    ->first();

                if (! $currentMembership) {
                    continue;
                }

                if ($action === 'naik_kelas') {
                    if (! $targetGroup) {
                        throw new \Exception('Rombel tujuan wajib dipilih untuk aksi Naik Kelas.');
                    }

                    // 1. Tutup status rombel lama
                    $currentMembership->update([
                        'status' => 'selesai',
                        'left_at' => today(),
                        'note' => $note ?: "Selesai di {$sourceGroup->name}, naik ke {$targetGroup->name}",
                    ]);

                    // 2. Buat keanggotaan baru di rombel tujuan (update jika sudah ada record)
                    StudentClass::updateOrCreate(
                        [
                            'student_id' => $studentId,
                            'class_group_id' => $targetGroup->id,
                        ],
                        [
                            'academic_year_id' => $targetAcademicYearId,
                            'educational_institution_id' => $targetGroup->educational_institution_id,
                            'joined_at' => today(),
                            'status' => 'aktif',
                            'note' => $note ?: "Naik kelas dari {$sourceGroup->name}",
                        ]
                    );

                    $promotedCount++;
                } elseif ($action === 'tinggal_kelas') {
                    $currentMembership->update([
                        'note' => $note ?: "Tinggal kelas di {$sourceGroup->name}",
                    ]);
                    $retainedCount++;
                } elseif ($action === 'lulus_jenjang') {
                    // Lulus jenjang (mis. III ULA): selesaikan rombel saat ini, santri tetap berstatus Aktif di pesantren
                    $currentMembership->update([
                        'status' => 'selesai',
                        'left_at' => today(),
                        'note' => $note ?: ($targetGroup
                            ? "Lulus jenjang dari {$sourceGroup->name}, lanjut ke {$targetGroup->name}"
                            : "Lulus jenjang dari {$sourceGroup->name}"),
                    ]);

                    if ($targetGroup) {
                        StudentClass::updateOrCreate(
                            [
                                'student_id' => $studentId,
                                'class_group_id' => $targetGroup->id,
                            ],
                            [
                                'academic_year_id' => $targetAcademicYearId,
                                'educational_institution_id' => $targetGroup->educational_institution_id,
                                'joined_at' => today(),
                                'status' => 'aktif',
                                'note' => $note ?: "Lulus jenjang dari {$sourceGroup->name}, lanjut ke {$targetGroup->name}",
                            ]
                        );
                    }

                    $graduatedLevelCount++;
                } elseif ($action === 'lulus') {
                    // Lulus Akhir (Alumni): selesaikan rombel dan tandai status santri menjadi Lulus
                    $currentMembership->update([
                        'status' => 'selesai',
                        'left_at' => today(),
                        'note' => $note ?: "Lulus pendidikan (Alumni) dari {$sourceGroup->name}",
                    ]);

                    Student::where('id', $studentId)->update([
                        'status' => 'Lulus',
                    ]);

                    $graduatedCount++;
                }
            }

            DB::commit();

            return response()->json([
                'status' => 'success',
                'message' => "Proses berhasil: {$promotedCount} naik kelas, {$graduatedLevelCount} lulus jenjang, {$graduatedCount} lulus (alumni), {$retainedCount} tinggal kelas.",
                'data' => [
                    'promoted' => $promotedCount,
                    'retained' => $retainedCount,
                    'graduated_level' => $graduatedLevelCount,
                    'graduated' => $graduatedCount,
                ],
            ], 200);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Error processing bulk promotion: '.$e->getMessage());

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal memproses kenaikan kelas: '.$e->getMessage(),
            ], 500);
        }
    }
}

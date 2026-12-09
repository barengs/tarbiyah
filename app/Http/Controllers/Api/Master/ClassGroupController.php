<?php

namespace App\Http\Controllers\Api\Master;

use App\Http\Controllers\Controller;
use App\Models\ClassGroup;
use App\Models\ClassGroupSubject;
use App\Models\Education;
use App\Models\EducationalInstitution;
use App\Models\StudentClass;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Color;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

class ClassGroupController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware('permission:rombel.create', only: ['store', 'addStudent', 'assignSubject']),
            new Middleware('permission:rombel.update', only: ['update', 'promoteTahfidzLevel']),
            new Middleware('permission:rombel.delete', only: ['destroy', 'removeStudent']),
        ];
    }

    public function index(Request $request)
    {
        try {
            // Auto-heal data rombel yang sempat kehilangan program_id akibat update sebelumnya
            if (ClassGroup::whereNull('program_id')->whereNotNull('educational_institution_id')->exists()) {
                DB::table('class_groups')
                    ->join('educational_institutions', 'class_groups.educational_institution_id', '=', 'educational_institutions.id')
                    ->whereNull('class_groups.program_id')
                    ->whereNotNull('educational_institutions.program_id')
                    ->update(['class_groups.program_id' => DB::raw('educational_institutions.program_id')]);
            }

            $query = ClassGroup::with([
                'academicYear',
                'program',
                'educationalInstitution.program',
                'education',
                'educationClass',
                'classroom',
                'homeroomTeacher',
            ])->withCount(['studentClasses as students_count' => function ($q) {
                $q->where('status', 'aktif');
            }]);

            if (! $request->boolean('ignore_year_filter')) {
                $targetYearId = $request->query('academic_year_id') ?: $request->header('X-Academic-Year-Id');
                if ($targetYearId) {
                    $query->where('academic_year_id', $targetYearId);
                }
            }

            $user = auth('api')->user();
            $userProgramId = $user?->getActiveProgramId();

            if ($userProgramId) {
                $query->where('program_id', $userProgramId);
            } elseif ($request->has('program_id') && $request->query('program_id')) {
                $query->where('program_id', $request->query('program_id'));
            }

            if ($request->has('educational_institution_id') && $request->query('educational_institution_id')) {
                $query->where('educational_institution_id', $request->query('educational_institution_id'));
            }

            if ($request->has('progression_type') && $request->query('progression_type')) {
                $query->where('progression_type', $request->query('progression_type'));
            }

            if ($request->has('search')) {
                $search = $request->query('search');
                $query->where(function ($q) use ($search) {
                    $q->where('name', 'like', "%{$search}%")
                        ->orWhere('code', 'like', "%{$search}%")
                        ->orWhere('target_level', 'like', "%{$search}%");
                });
            }

            $groups = $query->orderBy('name', 'asc')->get();

            return response()->json([
                'status' => 'success',
                'message' => 'Data rombel/halaqah berhasil diambil',
                'data' => $groups,
            ], 200);
        } catch (\Exception $e) {
            Log::error('Error retrieving class groups: '.$e->getMessage());

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal mengambil data rombel',
            ], 500);
        }
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'academic_year_id' => 'required|exists:academic_years,id',
            'program_id' => 'nullable|exists:programs,id',
            'educational_institution_id' => 'required|exists:educational_institutions,id',
            'education_id' => 'nullable|exists:educations,id',
            'education_class_id' => 'nullable|exists:education_classes,id',
            'classroom_id' => 'nullable|exists:classrooms,id',
            'homeroom_teacher_id' => 'nullable|exists:teachers,id',
            'code' => 'nullable|string|max:30',
            'name' => 'required|string|max:255',
            'gender' => 'nullable|in:L,P,campur',
            'progression_type' => 'nullable|in:triwulan,semester,leveling',
            'target_level' => 'nullable|string|max:100',
            'capacity' => 'nullable|integer',
            'is_active' => 'nullable|boolean',
        ]);

        try {
            $user = auth('api')->user();
            $userProgramId = $user?->getActiveProgramId();
            $inst = EducationalInstitution::find($validated['educational_institution_id']);
            if (empty($validated['progression_type'])) {
                $validated['progression_type'] = $inst?->progression_type ?? 'triwulan';
            }
            if (empty($validated['program_id']) && $inst?->program_id) {
                $validated['program_id'] = $inst->program_id;
            }
            $edu = null;
            if (empty($validated['education_id']) && $inst) {
                $edu = Education::where('educational_institution_id', $inst->id)->first();
                if ($edu) {
                    $validated['education_id'] = $edu->id;
                }
            }
            $validated['program_id'] = $validated['program_id']
                ?? $inst?->program_id
                ?? $edu?->program_id
                ?? $userProgramId;

            if ($userProgramId) {
                $validated['program_id'] = $userProgramId;
            }

            $group = ClassGroup::create($validated);

            return response()->json([
                'status' => 'success',
                'message' => 'Rombongan belajar berhasil dibuat',
                'data' => $group->load([
                    'academicYear',
                    'program',
                    'educationalInstitution.program',
                    'education',
                    'educationClass',
                    'classroom',
                    'homeroomTeacher',
                ]),
            ], 201);
        } catch (\Exception $e) {
            Log::error('Error creating class group: '.$e->getMessage());

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal membuat rombel: '.$e->getMessage(),
            ], 500);
        }
    }

    public function show(string $id)
    {
        $group = ClassGroup::with([
            'academicYear',
            'program',
            'educationalInstitution.program',
            'education',
            'educationClass',
            'classroom',
            'homeroomTeacher',
            'studentClasses.student',
            'subjects.study',
            'subjects.teacher',
            'schedules' => fn ($q) => $q->where('is_active', true)->fromActivePeriod(),
            'schedules.study',
            'schedules.teacher',
            'schedules.lessonHour',
            'schedules.classroom',
        ])->find($id);

        if (! $group) {
            return response()->json([
                'status' => 'error',
                'message' => 'Rombel tidak ditemukan',
            ], 404);
        }

        // Agregasikan daftar guru mata pelajaran (dari tabel subjects atau dari schedules KBM)
        $studyTeachersMap = [];

        // 1. Ambil dari penugasan subjects (jika ada)
        foreach ($group->subjects as $sub) {
            if ($sub->study) {
                $studyTeachersMap[$sub->study_id] = [
                    'study_id' => $sub->study->id,
                    'study_code' => $sub->study->code,
                    'study_name' => $sub->study->name,
                    'study_type' => $sub->study->study_type,
                    'kkm' => $sub->study->kkm,
                    'teacher_id' => $sub->teacher?->id,
                    'teacher_name' => $sub->teacher?->name,
                    'teacher_nip' => $sub->teacher?->nip,
                    'teacher_spec' => $sub->teacher?->specialization,
                    'source' => 'assigned',
                    'total_hours' => 0,
                ];
            }
        }

        // 2. Ambil dari jadwal KBM (LessonSchedule)
        foreach ($group->schedules as $sch) {
            if ($sch->study) {
                $sid = $sch->study_id;
                if (! isset($studyTeachersMap[$sid])) {
                    $studyTeachersMap[$sid] = [
                        'study_id' => $sch->study->id,
                        'study_code' => $sch->study->code,
                        'study_name' => $sch->study->name,
                        'study_type' => $sch->study->study_type,
                        'kkm' => $sch->study->kkm,
                        'teacher_id' => $sch->teacher?->id,
                        'teacher_name' => $sch->teacher?->name,
                        'teacher_nip' => $sch->teacher?->nip,
                        'teacher_spec' => $sch->teacher?->specialization,
                        'source' => 'schedule',
                        'total_hours' => 0,
                    ];
                }
                $studyTeachersMap[$sid]['total_hours']++;
            }
        }

        $groupData = $group->toArray();
        $groupData['teachers_list'] = array_values($studyTeachersMap);

        return response()->json([
            'status' => 'success',
            'message' => 'Detail rombel berhasil diambil',
            'data' => $groupData,
        ], 200);
    }

    public function update(Request $request, string $id)
    {
        $group = ClassGroup::find($id);

        if (! $group) {
            return response()->json([
                'status' => 'error',
                'message' => 'Rombel tidak ditemukan',
            ], 404);
        }

        $userProgramId = auth('api')->user()?->getActiveProgramId();
        if ($userProgramId && $group->program_id && (int) $group->program_id !== $userProgramId) {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda tidak memiliki hak akses untuk mengubah rombel dari program lain.',
            ], 403);
        }

        $validated = $request->validate([
            'program_id' => 'nullable|exists:programs,id',
            'educational_institution_id' => 'sometimes|required|exists:educational_institutions,id',
            'education_id' => 'nullable|exists:educations,id',
            'education_class_id' => 'nullable|exists:education_classes,id',
            'classroom_id' => 'nullable|exists:classrooms,id',
            'homeroom_teacher_id' => 'nullable|exists:teachers,id',
            'code' => 'nullable|string|max:30',
            'name' => 'sometimes|required|string|max:255',
            'gender' => 'nullable|in:L,P,campur',
            'progression_type' => 'sometimes|nullable|in:triwulan,semester,leveling',
            'target_level' => 'nullable|string|max:100',
            'capacity' => 'nullable|integer',
            'is_active' => 'nullable|boolean',
        ]);

        try {
            $instId = $validated['educational_institution_id'] ?? $group->educational_institution_id;
            $inst = $instId ? EducationalInstitution::find($instId) : null;

            if (! empty($validated['educational_institution_id'])) {
                if (empty($validated['progression_type'])) {
                    $validated['progression_type'] = $inst?->progression_type ?? 'triwulan';
                }
                if (empty($validated['education_id']) && $inst) {
                    $edu = Education::where('educational_institution_id', $inst->id)->first();
                    if ($edu) {
                        $validated['education_id'] = $edu->id;
                        if (empty($validated['program_id']) && ! empty($edu->program_id)) {
                            $validated['program_id'] = $edu->program_id;
                        }
                    }
                }
            }

            // Pastikan program_id tidak hilang atau tertimpa NULL saat update
            if ($request->has('educational_institution_id') || empty($group->program_id) || array_key_exists('program_id', $validated)) {
                $resolvedProgramId = $validated['program_id'] ?? $inst?->program_id ?? $group->program_id;
                if ($userProgramId) {
                    $resolvedProgramId = $userProgramId;
                }
                $validated['program_id'] = $resolvedProgramId;
            }

            $group->update($validated);

            return response()->json([
                'status' => 'success',
                'message' => 'Rombel berhasil diperbarui',
                'data' => $group->fresh([
                    'academicYear',
                    'program',
                    'educationalInstitution.program',
                    'education',
                    'educationClass',
                    'classroom',
                    'homeroomTeacher',
                ]),
            ], 200);
        } catch (\Exception $e) {
            Log::error('Error updating class group: '.$e->getMessage());

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal memperbarui rombel',
            ], 500);
        }
    }

    public function destroy(string $id)
    {
        $group = ClassGroup::find($id);

        if (! $group) {
            return response()->json([
                'status' => 'error',
                'message' => 'Rombel tidak ditemukan',
            ], 404);
        }

        try {
            $group->delete();

            return response()->json([
                'status' => 'success',
                'message' => 'Rombel berhasil dihapus',
            ], 200);
        } catch (\Exception $e) {
            Log::error('Error deleting class group: '.$e->getMessage());

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal menghapus rombel',
            ], 500);
        }
    }

    /**
     * Tambah siswa ke dalam rombel.
     */
    public function addStudent(Request $request, string $id)
    {
        $group = ClassGroup::findOrFail($id);

        $validated = $request->validate([
            'student_id' => 'required|exists:students,id',
            'joined_at' => 'nullable|date',
            'note' => 'nullable|string',
        ]);

        try {
            $existing = StudentClass::where('student_id', $validated['student_id'])
                ->where('class_group_id', $group->id)
                ->first();

            if ($existing) {
                if ($existing->status === 'aktif') {
                    return response()->json([
                        'status' => 'error',
                        'message' => 'Siswa sudah terdaftar dan aktif di rombel ini',
                    ], 422);
                }
                $existing->update([
                    'status' => 'aktif',
                    'joined_at' => $validated['joined_at'] ?? today(),
                    'left_at' => null,
                ]);
                $studentClass = $existing;
            } else {
                $studentClass = StudentClass::create([
                    'academic_year_id' => $group->academic_year_id,
                    'educational_institution_id' => $group->educational_institution_id,
                    'student_id' => $validated['student_id'],
                    'class_group_id' => $group->id,
                    'joined_at' => $validated['joined_at'] ?? today(),
                    'status' => 'aktif',
                    'note' => $validated['note'] ?? null,
                ]);
            }

            return response()->json([
                'status' => 'success',
                'message' => 'Siswa berhasil dimasukkan ke rombel',
                'data' => $studentClass->load('student'),
            ], 201);
        } catch (\Exception $e) {
            Log::error('Error adding student to class: '.$e->getMessage());

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal menambahkan siswa ke rombel: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Keluarkan siswa dari rombel.
     */
    public function removeStudent(string $id, string $studentId)
    {
        $membership = StudentClass::where('class_group_id', $id)
            ->where('student_id', $studentId)
            ->first();

        if (! $membership) {
            return response()->json([
                'status' => 'error',
                'message' => 'Data keanggotaan siswa tidak ditemukan',
            ], 404);
        }

        try {
            $membership->update([
                'status' => 'keluar',
                'left_at' => today(),
            ]);

            return response()->json([
                'status' => 'success',
                'message' => 'Siswa berhasil dikeluarkan dari rombel',
            ], 200);
        } catch (\Exception $e) {
            Log::error('Error removing student from class: '.$e->getMessage());

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal mengeluarkan siswa',
            ], 500);
        }
    }

    /**
     * Naik Level Tahfidz (Leveling Dinamis Mingguan).
     * Memindahkan santri dari halaqah saat ini ke halaqah berikutnya saat milestone hafalan tercapai.
     */
    public function promoteTahfidzLevel(Request $request, string $id)
    {
        $currentGroup = ClassGroup::findOrFail($id);

        $validated = $request->validate([
            'student_id' => 'required|exists:students,id',
            'target_group_id' => 'required|exists:class_groups,id|different:'.$id,
            'note' => 'nullable|string',
        ]);

        $membership = StudentClass::where('class_group_id', $currentGroup->id)
            ->where('student_id', $validated['student_id'])
            ->where('status', 'aktif')
            ->first();

        if (! $membership) {
            return response()->json([
                'status' => 'error',
                'message' => 'Siswa tidak sedang aktif di halaqah ini',
            ], 404);
        }

        $targetGroup = ClassGroup::findOrFail($validated['target_group_id']);

        try {
            DB::beginTransaction();

            $newMembership = $membership->promoteToLevel(
                $targetGroup,
                $validated['note'] ?? "Kenaikan target hafalan ke {$targetGroup->name}"
            );

            DB::commit();

            return response()->json([
                'status' => 'success',
                'message' => "Siswa berhasil dinaikkan ke {$targetGroup->name}",
                'data' => $newMembership->load(['student', 'classGroup']),
            ], 200);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Error promoting tahfidz level: '.$e->getMessage());

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal menaikkan level tahfidz: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Pasangkan mata pelajaran dan guru pengampu ke rombel ini.
     */
    public function assignSubject(Request $request, string $id)
    {
        $group = ClassGroup::findOrFail($id);

        $validated = $request->validate([
            'study_id' => 'required|exists:studies,id',
            'teacher_id' => 'nullable|exists:teachers,id',
        ]);

        try {
            $subject = ClassGroupSubject::updateOrCreate(
                [
                    'class_group_id' => $group->id,
                    'study_id' => $validated['study_id'],
                ],
                [
                    'teacher_id' => $validated['teacher_id'] ?? null,
                ]
            );

            return response()->json([
                'status' => 'success',
                'message' => 'Mata pelajaran berhasil ditugaskan ke rombel',
                'data' => $subject->load(['study', 'teacher']),
            ], 200);
        } catch (\Exception $e) {
            Log::error('Error assigning subject to class: '.$e->getMessage());

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal menugaskan mata pelajaran',
            ], 500);
        }
    }

    /**
     * Ekspor Daftar Siswa Rombel ke File Excel (.xlsx).
     */
    public function exportStudentsExcel(string $id)
    {
        try {
            $group = ClassGroup::with([
                'academicYear',
                'program',
                'educationalInstitution.program',
                'education',
                'educationClass',
                'homeroomTeacher',
                'studentClasses' => fn ($q) => $q->whereIn('status', ['Aktif', 'aktif'])->with('student'),
            ])->find($id);

            if (! $group) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Rombel tidak ditemukan',
                ], 404);
            }

            $activeMemberships = $group->studentClasses
                ->filter(fn ($sc) => $sc->student !== null)
                ->sortBy(fn ($sc) => strtolower((string) ($sc->student?->name ?? '')))
                ->values();

            $spreadsheet = new Spreadsheet;
            $spreadsheet->getProperties()
                ->setCreator('Tarbiyah — Sistem Manajemen Pendidikan')
                ->setTitle('Daftar Data Siswa Rombel '.$group->name)
                ->setSubject('Ekspor Data Siswa Rombongan Belajar');

            $sheet = $spreadsheet->getActiveSheet();
            $sheet->setTitle('Daftar Siswa');

            $institutionName = $group->educationalInstitution?->name ?: ($group->education?->name ?: '-');
            $programName = $group->program?->name ?: ($group->educationalInstitution?->program?->name ?: '-');
            $yearLabel = $group->academicYear?->year ? "Tahun Akademik {$group->academicYear->year} H" : '-';
            $rombelLabel = $group->name.($group->code ? " ({$group->code})" : '');
            $classLevelLabel = $group->educationClass?->name ?: '-';
            $homeroomLabel = $group->homeroomTeacher?->name ?: '-';

            // Header Judul & Info Rombel
            $sheet->setCellValue('A1', 'DAFTAR DATA SISWA / SANTRI ROMBONGAN BELAJAR');
            $sheet->mergeCells('A1:K1');
            $sheet->getStyle('A1')->getFont()->setBold(true)->setSize(14)->setColor(new Color('093C30'));

            $sheet->setCellValue('A2', "{$institutionName} • {$yearLabel}");
            $sheet->mergeCells('A2:K2');
            $sheet->getStyle('A2')->getFont()->setSize(10)->setBold(true)->setColor(new Color('334155'));

            $sheet->setCellValue('A3', "Rombel: {$rombelLabel} | Tingkat: {$classLevelLabel} | Program: {$programName} | Wali Kelas: {$homeroomLabel} | Jumlah: {$activeMemberships->count()} Santri");
            $sheet->mergeCells('A3:K3');
            $sheet->getStyle('A3')->getFont()->setSize(9.5)->setColor(new Color('475569'));

            $sheet->setCellValue('A4', 'Tanggal Ekspor: '.now()->translatedFormat('d F Y H:i'));
            $sheet->mergeCells('A4:K4');
            $sheet->getStyle('A4')->getFont()->setSize(9)->setItalic(true)->setColor(new Color('64748B'));

            // Table Header
            $headers = [
                'No',
                'NIS',
                'NIK',
                'Nama Lengkap',
                'L/P',
                'Tempat, Tanggal Lahir',
                'Alamat Lengkap',
                'Asrama / Kamar',
                'Nama Orang Tua / Wali',
                'No. HP / WhatsApp',
                'Status',
            ];
            $colLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'];
            $headerRow = 6;

            foreach ($headers as $idx => $header) {
                $sheet->setCellValue($colLetters[$idx].$headerRow, $header);
            }

            $sheet->getStyle("A{$headerRow}:K{$headerRow}")->applyFromArray([
                'font' => [
                    'bold' => true,
                    'color' => ['rgb' => 'FFFFFF'],
                    'size' => 10.5,
                ],
                'fill' => [
                    'fillType' => Fill::FILL_SOLID,
                    'startColor' => ['rgb' => '093C30'],
                ],
                'alignment' => [
                    'horizontal' => Alignment::HORIZONTAL_CENTER,
                    'vertical' => Alignment::VERTICAL_CENTER,
                ],
            ]);
            $sheet->getRowDimension($headerRow)->setRowHeight(24);

            $rowIdx = $headerRow + 1;
            foreach ($activeMemberships as $i => $membership) {
                $st = $membership->student;

                $birthPlace = trim((string) ($st->born_in ?? ''));
                $birthDate = '';
                if (! empty($st->born_at)) {
                    try {
                        $birthDate = $st->born_at->translatedFormat('d F Y');
                    } catch (\Throwable) {
                        $birthDate = substr((string) $st->born_at, 0, 10);
                    }
                }
                $ttl = trim(implode(', ', array_filter([$birthPlace, $birthDate]))) ?: '-';

                $cleanAddress = preg_replace('/(\s*\/\s*-)+$/', '', trim((string) ($st->address ?? '')));
                $addressParts = array_filter([
                    $cleanAddress !== '' ? $cleanAddress : null,
                    ! empty($st->village) ? 'Desa/Kel. '.$st->village : null,
                    ! empty($st->district) ? 'Kec. '.$st->district : null,
                    ! empty($st->postal_code) ? $st->postal_code : null,
                ]);
                $fullAddress = ! empty($addressParts) ? implode(', ', $addressParts) : '-';

                if (! empty($st->hostel_name) && ! empty($st->room_name)) {
                    $hostelRoom = "{$st->hostel_name} — {$st->room_name}";
                } elseif (! empty($st->hostel_name)) {
                    $hostelRoom = $st->hostel_name;
                } elseif (! empty($st->room_name)) {
                    $hostelRoom = $st->room_name;
                } elseif (! empty($st->hostel_id)) {
                    $hostelRoom = "Asrama #{$st->hostel_id}";
                } else {
                    $hostelRoom = $st->is_mukim ? 'Belum Ditentukan' : 'Non-Asrama';
                }

                $phone = $st->phone ?: ($st->parent_phone ?: '-');

                $sheet->setCellValue('A'.$rowIdx, $i + 1);
                $sheet->setCellValueExplicit('B'.$rowIdx, (string) ($st->nis ?? '-'), DataType::TYPE_STRING);
                $sheet->setCellValueExplicit('C'.$rowIdx, (string) ($st->nik ?: '-'), DataType::TYPE_STRING);
                $sheet->setCellValue('D'.$rowIdx, $st->name ?: '-');
                $sheet->setCellValue('E'.$rowIdx, $st->gender ?: '-');
                $sheet->setCellValue('F'.$rowIdx, $ttl);
                $sheet->setCellValue('G'.$rowIdx, $fullAddress);
                $sheet->setCellValue('H'.$rowIdx, $hostelRoom);
                $sheet->setCellValue('I'.$rowIdx, $st->parent_name ?: '-');
                $sheet->setCellValueExplicit('J'.$rowIdx, (string) $phone, DataType::TYPE_STRING);
                $sheet->setCellValue('K'.$rowIdx, ucfirst((string) ($st->status ?: 'Aktif')));

                $sheet->getStyle('A'.$rowIdx)->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);
                $sheet->getStyle('E'.$rowIdx)->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);
                $sheet->getStyle('K'.$rowIdx)->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

                if ($rowIdx % 2 === 1) {
                    $sheet->getStyle("A{$rowIdx}:K{$rowIdx}")->getFill()
                        ->setFillType(Fill::FILL_SOLID)
                        ->getStartColor()->setRGB('F8FAFC');
                }

                $rowIdx++;
            }

            $lastRow = max($headerRow, $rowIdx - 1);
            $sheet->getStyle("A{$headerRow}:K{$lastRow}")->applyFromArray([
                'borders' => [
                    'allBorders' => [
                        'borderStyle' => Border::BORDER_THIN,
                        'color' => ['rgb' => 'CBD5E1'],
                    ],
                ],
            ]);

            foreach ($colLetters as $col) {
                $sheet->getColumnDimension($col)->setAutoSize(true);
            }

            $safeName = preg_replace('/[^a-zA-Z0-9_-]+/', '_', (string) ($group->name ?: 'Rombel'));
            $safeYear = preg_replace('/[^a-zA-Z0-9_-]+/', '_', (string) ($group->academicYear?->year ?? ''));
            $filename = 'Data_Siswa_Rombel_'.$safeName.($safeYear !== '' ? "_{$safeYear}" : '').'.xlsx';

            return response()->streamDownload(function () use ($spreadsheet) {
                $writer = new Xlsx($spreadsheet);
                $writer->save('php://output');
            }, $filename, [
                'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Content-Disposition' => "attachment; filename=\"{$filename}\"",
                'Cache-Control' => 'max-age=0',
            ]);
        } catch (\Exception $e) {
            Log::error('Error exporting class group students to Excel: '.$e->getMessage());

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal mengekspor Excel siswa rombel: '.$e->getMessage(),
            ], 500);
        }
    }
}

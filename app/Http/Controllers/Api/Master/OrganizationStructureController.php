<?php

namespace App\Http\Controllers\Api\Master;

use App\Http\Controllers\Controller;
use App\Models\EducationalInstitution;
use App\Models\OrganizationStructure;
use App\Models\OrganizationStructureMember;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class OrganizationStructureController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware('permission:jenjang.create', only: ['store']),
            new Middleware('permission:jenjang.update', only: ['update']),
            new Middleware('permission:jenjang.delete', only: ['destroy']),
        ];
    }

    public function index(Request $request)
    {
        try {
            $query = OrganizationStructure::with([
                'institution.program',
                'members' => fn ($q) => $q->with(['teacher', 'parent'])->orderBy('sort_order')->orderBy('id'),
            ])->withCount('members');

            $user = auth('api')->user();
            $userProgramId = $user?->getActiveProgramId();
            if ($userProgramId) {
                $query->whereHas('institution', function ($q) use ($userProgramId) {
                    $q->where('program_id', $userProgramId);
                });
            }

            if ($request->filled('educational_institution_id')) {
                $query->where('educational_institution_id', $request->query('educational_institution_id'));
            }

            if ($request->filled('search')) {
                $search = $request->query('search');
                $query->where(function ($q) use ($search) {
                    $q->where('name', 'like', "%{$search}%")
                        ->orWhere('period_label', 'like', "%{$search}%")
                        ->orWhereHas('institution', fn ($iq) => $iq->where('name', 'like', "%{$search}%"))
                        ->orWhereHas('members', function ($mq) use ($search) {
                            $mq->where('person_name', 'like', "%{$search}%")
                                ->orWhere('position', 'like', "%{$search}%")
                                ->orWhere('division', 'like', "%{$search}%");
                        });
                });
            }

            $structures = $query->orderByDesc('is_active')->orderByDesc('id')->get();

            return response()->json([
                'status'  => 'success',
                'message' => 'Data struktur organisasi berhasil diambil',
                'data'    => $structures,
            ], 200);
        } catch (\Exception $e) {
            Log::error('Error retrieving organization structures: '.$e->getMessage());

            return response()->json([
                'status'  => 'error',
                'message' => 'Gagal mengambil data struktur organisasi',
            ], 500);
        }
    }

    public function show(string $id)
    {
        $structure = OrganizationStructure::with([
            'institution.program',
            'members' => fn ($q) => $q->with(['teacher', 'parent'])->orderBy('sort_order')->orderBy('id'),
        ])->find($id);

        if (! $structure) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Struktur organisasi tidak ditemukan',
            ], 404);
        }

        $user = auth('api')->user();
        $userProgramId = $user?->getActiveProgramId();
        if ($userProgramId && (int) $structure->institution?->program_id !== (int) $userProgramId) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Anda tidak memiliki akses ke struktur organisasi di luar program Anda',
            ], 403);
        }

        return response()->json([
            'status'  => 'success',
            'message' => 'Detail struktur organisasi berhasil diambil',
            'data'    => $structure,
        ], 200);
    }

    public function store(Request $request)
    {
        $validated = $this->validatePayload($request);

        $institution = EducationalInstitution::findOrFail($validated['educational_institution_id']);
        $user = auth('api')->user();
        $userProgramId = $user?->getActiveProgramId();
        if ($userProgramId && (int) $institution->program_id !== (int) $userProgramId) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Anda hanya berwenang membuat struktur organisasi pada program Anda',
            ], 403);
        }

        try {
            $structure = DB::transaction(function () use ($validated, $user) {
                $isActive = $validated['is_active'] ?? true;

                if ($isActive) {
                    OrganizationStructure::where('educational_institution_id', $validated['educational_institution_id'])
                        ->update(['is_active' => false]);
                }

                $structure = OrganizationStructure::create([
                    'educational_institution_id' => $validated['educational_institution_id'],
                    'name'                       => $validated['name'],
                    'period_label'               => $validated['period_label'] ?? null,
                    'description'                => $validated['description'] ?? null,
                    'is_active'                  => $isActive,
                    'created_by'                 => $user?->id,
                    'updated_by'                 => $user?->id,
                ]);

                $this->syncMembers($structure, $validated['members']);

                return $structure;
            });

            return response()->json([
                'status'  => 'success',
                'message' => 'Struktur organisasi berhasil dibuat',
                'data'    => $structure->load([
                    'institution.program',
                    'members' => fn ($q) => $q->with(['teacher', 'parent'])->orderBy('sort_order')->orderBy('id'),
                ]),
            ], 201);
        } catch (\Exception $e) {
            Log::error('Error creating organization structure: '.$e->getMessage());

            return response()->json([
                'status'  => 'error',
                'message' => 'Gagal membuat struktur organisasi: '.$e->getMessage(),
            ], 500);
        }
    }

    public function update(Request $request, string $id)
    {
        $structure = OrganizationStructure::with('institution')->find($id);
        if (! $structure) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Struktur organisasi tidak ditemukan',
            ], 404);
        }

        $validated = $this->validatePayload($request);
        $institution = EducationalInstitution::findOrFail($validated['educational_institution_id']);

        $user = auth('api')->user();
        $userProgramId = $user?->getActiveProgramId();
        if ($userProgramId && (int) $institution->program_id !== (int) $userProgramId) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Anda hanya berwenang mengubah struktur organisasi pada program Anda',
            ], 403);
        }

        try {
            DB::transaction(function () use ($structure, $validated, $user) {
                $isActive = $validated['is_active'] ?? true;

                if ($isActive) {
                    OrganizationStructure::where('educational_institution_id', $validated['educational_institution_id'])
                        ->where('id', '!=', $structure->id)
                        ->update(['is_active' => false]);
                }

                $structure->update([
                    'educational_institution_id' => $validated['educational_institution_id'],
                    'name'                       => $validated['name'],
                    'period_label'               => $validated['period_label'] ?? null,
                    'description'                => $validated['description'] ?? null,
                    'is_active'                  => $isActive,
                    'updated_by'                 => $user?->id,
                ]);

                $this->syncMembers($structure, $validated['members']);
            });

            return response()->json([
                'status'  => 'success',
                'message' => 'Struktur organisasi berhasil diperbarui',
                'data'    => $structure->fresh([
                    'institution.program',
                    'members' => fn ($q) => $q->with(['teacher', 'parent'])->orderBy('sort_order')->orderBy('id'),
                ]),
            ], 200);
        } catch (\Exception $e) {
            Log::error('Error updating organization structure: '.$e->getMessage());

            return response()->json([
                'status'  => 'error',
                'message' => 'Gagal memperbarui struktur organisasi: '.$e->getMessage(),
            ], 500);
        }
    }

    public function destroy(string $id)
    {
        $structure = OrganizationStructure::with('institution')->find($id);
        if (! $structure) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Struktur organisasi tidak ditemukan',
            ], 404);
        }

        $user = auth('api')->user();
        $userProgramId = $user?->getActiveProgramId();
        if ($userProgramId && (int) $structure->institution?->program_id !== (int) $userProgramId) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Anda tidak memiliki akses untuk menghapus struktur organisasi ini',
            ], 403);
        }

        $structure->delete();

        return response()->json([
            'status'  => 'success',
            'message' => 'Struktur organisasi berhasil dihapus',
        ], 200);
    }

    private function validatePayload(Request $request): array
    {
        return $request->validate([
            'educational_institution_id'   => 'required|exists:educational_institutions,id',
            'name'                         => 'required|string|max:150',
            'period_label'                 => 'nullable|string|max:100',
            'description'                  => 'nullable|string',
            'is_active'                    => 'boolean',
            'members'                      => 'required|array|min:1',
            'members.*.temp_key'           => 'nullable|string|max:80',
            'members.*.parent_temp_key'    => 'nullable|string|max:80',
            'members.*.teacher_id'         => 'nullable|exists:teachers,id',
            'members.*.position_id'        => 'nullable|exists:positions,id',
            'members.*.person_name'        => 'required|string|max:150',
            'members.*.position'           => 'required|string|max:120',
            'members.*.division'           => 'nullable|string|max:120',
            'members.*.responsibilities'   => 'nullable|string',
            'members.*.sort_order'         => 'nullable|integer',
        ]);
    }

    /**
     * Sinkronisasi anggota struktur organisasi (dua pass agar parent_temp_key ter-resolve ke parent_id).
     */
    private function syncMembers(OrganizationStructure $structure, array $members): void
    {
        $structure->members()->delete();

        $keyToId = [];
        $created = [];

        foreach ($members as $index => $item) {
            $member = OrganizationStructureMember::create([
                'organization_structure_id' => $structure->id,
                'parent_id'                 => null,
                'teacher_id'                => $item['teacher_id'] ?: null,
                'position_id'               => $item['position_id'] ?: null,
                'person_name'               => $item['person_name'],
                'position'                  => $item['position'],
                'division'                  => $item['division'] ?? null,
                'responsibilities'          => $item['responsibilities'] ?? null,
                'sort_order'                => $item['sort_order'] ?? ($index + 1),
            ]);

            $tempKey = $item['temp_key'] ?? (string) $index;
            $keyToId[$tempKey] = $member->id;
            $created[] = [
                'member'          => $member,
                'parent_temp_key' => $item['parent_temp_key'] ?? null,
            ];
        }

        foreach ($created as $entry) {
            $parentKey = $entry['parent_temp_key'];
            if (! empty($parentKey) && isset($keyToId[$parentKey])) {
                $parentId = $keyToId[$parentKey];
                if ($parentId !== $entry['member']->id) {
                    $entry['member']->update(['parent_id' => $parentId]);
                }
            }
        }
    }
}

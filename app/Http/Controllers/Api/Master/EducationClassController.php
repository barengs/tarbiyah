<?php

namespace App\Http\Controllers\Api\Master;

use App\Http\Controllers\Controller;
use App\Models\Education;
use App\Models\EducationClass;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Log;

class EducationClassController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware('permission:kelas.create', only: ['store']),
            new Middleware('permission:kelas.update', only: ['update']),
            new Middleware('permission:kelas.delete', only: ['destroy']),
        ];
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        try {
            $query = EducationClass::with(['education.institution', 'institution', 'classGroups']);

            $user = auth('api')->user();
            $userProgramId = $user?->getActiveProgramId();

            if ($userProgramId) {
                $query->where(function ($q) use ($userProgramId) {
                    $q->whereHas('institution', function ($iq) use ($userProgramId) {
                        $iq->where('program_id', $userProgramId);
                    })->orWhereHas('education', function ($eq) use ($userProgramId) {
                        $eq->where('program_id', $userProgramId)
                            ->orWhereHas('institution', function ($eiq) use ($userProgramId) {
                                $eiq->where('program_id', $userProgramId);
                            });
                    });
                });
            }

            if ($request->has('education_id') && $request->query('education_id')) {
                $query->where('education_id', $request->query('education_id'));
            }

            if ($request->has('educational_institution_id') && $request->query('educational_institution_id')) {
                $instId = $request->query('educational_institution_id');
                $query->where(function ($q) use ($instId) {
                    $q->where('educational_institution_id', $instId)
                        ->orWhereHas('education', function ($sq) use ($instId) {
                            $sq->where('educational_institution_id', $instId);
                        });
                });
            }

            $classes = $query->orderBy('name', 'asc')->get();

            return response()->json([
                'status' => 'success',
                'message' => 'Data kelas pendidikan berhasil diambil',
                'data' => $classes,
            ], 200);
        } catch (\Exception $e) {
            Log::error('Error retrieving education classes: '.$e->getMessage());

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal mengambil data kelas pendidikan: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'educational_institution_id' => 'nullable|exists:educational_institutions,id',
            'education_id' => 'nullable|exists:educations,id',
            'code' => 'required|string|max:50|unique:education_classes,code',
            'name' => 'required|string|max:100',
        ]);

        try {
            if (! empty($validated['educational_institution_id']) && empty($validated['education_id'])) {
                $edu = Education::where('educational_institution_id', $validated['educational_institution_id'])->first();
                $validated['education_id'] = $edu?->id;
            } elseif (! empty($validated['education_id']) && empty($validated['educational_institution_id'])) {
                $edu = Education::find($validated['education_id']);
                $validated['educational_institution_id'] = $edu?->educational_institution_id;
            }

            $class = EducationClass::create($validated);

            return response()->json([
                'status' => 'success',
                'message' => 'Kelas pendidikan berhasil ditambahkan',
                'data' => $class->load(['education.institution', 'institution']),
            ], 201);
        } catch (\Exception $e) {
            Log::error('Error creating education class: '.$e->getMessage());

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal menambahkan kelas pendidikan',
            ], 500);
        }
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        $class = EducationClass::with(['education.institution', 'classGroups'])->find($id);

        if (! $class) {
            return response()->json([
                'status' => 'error',
                'message' => 'Kelas pendidikan tidak ditemukan',
            ], 404);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Detail kelas pendidikan berhasil diambil',
            'data' => $class,
        ], 200);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $class = EducationClass::find($id);

        if (! $class) {
            return response()->json([
                'status' => 'error',
                'message' => 'Kelas pendidikan tidak ditemukan',
            ], 404);
        }

        $validated = $request->validate([
            'educational_institution_id' => 'nullable|exists:educational_institutions,id',
            'education_id' => 'nullable|exists:educations,id',
            'code' => 'sometimes|required|string|max:50|unique:education_classes,code,'.$id,
            'name' => 'sometimes|required|string|max:100',
        ]);

        try {
            if (! empty($validated['educational_institution_id']) && empty($validated['education_id'])) {
                $edu = Education::where('educational_institution_id', $validated['educational_institution_id'])->first();
                $validated['education_id'] = $edu?->id;
            } elseif (! empty($validated['education_id']) && empty($validated['educational_institution_id'])) {
                $edu = Education::find($validated['education_id']);
                $validated['educational_institution_id'] = $edu?->educational_institution_id;
            }

            $class->update($validated);

            return response()->json([
                'status' => 'success',
                'message' => 'Kelas pendidikan berhasil diperbarui',
                'data' => $class->fresh(['education.institution', 'institution']),
            ], 200);
        } catch (\Exception $e) {
            Log::error('Error updating education class: '.$e->getMessage());

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal memperbarui kelas pendidikan',
            ], 500);
        }
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        $class = EducationClass::find($id);

        if (! $class) {
            return response()->json([
                'status' => 'error',
                'message' => 'Kelas pendidikan tidak ditemukan',
            ], 404);
        }

        try {
            $class->delete();

            return response()->json([
                'status' => 'success',
                'message' => 'Kelas pendidikan berhasil dihapus',
            ], 200);
        } catch (\Exception $e) {
            Log::error('Error deleting education class: '.$e->getMessage());

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal menghapus kelas pendidikan',
            ], 500);
        }
    }
}

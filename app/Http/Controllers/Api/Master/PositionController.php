<?php

namespace App\Http\Controllers\Api\Master;

use App\Http\Controllers\Controller;
use App\Models\Position;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Log;

class PositionController extends Controller implements HasMiddleware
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
            $query = Position::query();

            if ($request->boolean('active_only')) {
                $query->where('is_active', true);
            }

            if ($request->filled('search')) {
                $search = $request->query('search');
                $query->where(function ($q) use ($search) {
                    $q->where('name', 'like', "%{$search}%")
                        ->orWhere('code', 'like', "%{$search}%")
                        ->orWhere('default_division', 'like', "%{$search}%");
                });
            }

            $positions = $query->orderBy('sort_order')->orderBy('name')->get();

            return response()->json([
                'status'  => 'success',
                'message' => 'Data master jabatan berhasil diambil',
                'data'    => $positions,
            ], 200);
        } catch (\Exception $e) {
            Log::error('Error retrieving positions: '.$e->getMessage());

            return response()->json([
                'status'  => 'error',
                'message' => 'Gagal mengambil data master jabatan',
            ], 500);
        }
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'code'             => 'nullable|string|max:50|unique:positions,code',
            'name'             => 'required|string|max:120',
            'default_division' => 'nullable|string|max:120',
            'description'      => 'nullable|string',
            'sort_order'       => 'nullable|integer',
            'is_active'        => 'boolean',
        ]);

        $position = Position::create([
            'code'             => $validated['code'] ?: null,
            'name'             => $validated['name'],
            'default_division' => $validated['default_division'] ?? null,
            'description'      => $validated['description'] ?? null,
            'sort_order'       => $validated['sort_order'] ?? 0,
            'is_active'        => $validated['is_active'] ?? true,
        ]);

        return response()->json([
            'status'  => 'success',
            'message' => 'Master jabatan berhasil ditambahkan',
            'data'    => $position,
        ], 201);
    }

    public function show(string $id)
    {
        $position = Position::find($id);
        if (! $position) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Master jabatan tidak ditemukan',
            ], 404);
        }

        return response()->json([
            'status'  => 'success',
            'data'    => $position,
        ], 200);
    }

    public function update(Request $request, string $id)
    {
        $position = Position::find($id);
        if (! $position) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Master jabatan tidak ditemukan',
            ], 404);
        }

        $validated = $request->validate([
            'code'             => 'nullable|string|max:50|unique:positions,code,'.$id,
            'name'             => 'required|string|max:120',
            'default_division' => 'nullable|string|max:120',
            'description'      => 'nullable|string',
            'sort_order'       => 'nullable|integer',
            'is_active'        => 'boolean',
        ]);

        $position->update([
            'code'             => $validated['code'] ?: null,
            'name'             => $validated['name'],
            'default_division' => $validated['default_division'] ?? null,
            'description'      => $validated['description'] ?? null,
            'sort_order'       => $validated['sort_order'] ?? 0,
            'is_active'        => $validated['is_active'] ?? true,
        ]);

        return response()->json([
            'status'  => 'success',
            'message' => 'Master jabatan berhasil diperbarui',
            'data'    => $position->fresh(),
        ], 200);
    }

    public function destroy(string $id)
    {
        $position = Position::find($id);
        if (! $position) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Master jabatan tidak ditemukan',
            ], 404);
        }

        $position->delete();

        return response()->json([
            'status'  => 'success',
            'message' => 'Master jabatan berhasil dihapus',
        ], 200);
    }
}

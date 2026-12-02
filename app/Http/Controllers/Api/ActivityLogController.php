<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Spatie\Activitylog\Models\Activity;

class ActivityLogController extends Controller
{
    public function index(Request $request)
    {
        $query = Activity::with(['causer:id,name,email,role']);

        if ($logName = $request->query('log_name')) {
            $query->where('log_name', $logName);
        }

        if ($event = $request->query('event')) {
            $query->where('event', $event);
        }

        if ($causerId = $request->query('causer_id')) {
            $query->where('causer_id', $causerId);
        }

        if ($dateFrom = $request->query('date_from')) {
            $query->whereDate('created_at', '>=', $dateFrom);
        }

        if ($dateTo = $request->query('date_to')) {
            $query->whereDate('created_at', '<=', $dateTo);
        }

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('description', 'like', "%{$search}%")
                    ->orWhere('log_name', 'like', "%{$search}%")
                    ->orWhere('event', 'like', "%{$search}%")
                    ->orWhere('subject_type', 'like', "%{$search}%")
                    ->orWhereHas('causer', function ($cq) use ($search) {
                        $cq->where('name', 'like', "%{$search}%")
                            ->orWhere('email', 'like', "%{$search}%");
                    });
            });
        }

        $perPage = min((int) $request->query('per_page', 20), 100);
        $logs = $query->orderByDesc('id')->paginate($perPage);

        $today = now()->toDateString();
        $summary = [
            'total_logs'    => Activity::count(),
            'today_logs'    => Activity::whereDate('created_at', $today)->count(),
            'login_today'   => Activity::whereDate('created_at', $today)
                ->whereIn('event', ['login', 'sso_login', 'login_failed'])
                ->count(),
            'changes_today' => Activity::whereDate('created_at', $today)
                ->whereIn('event', ['created', 'updated', 'deleted', 'restored'])
                ->count(),
        ];

        $logNames = Activity::query()
            ->whereNotNull('log_name')
            ->distinct()
            ->orderBy('log_name')
            ->pluck('log_name');

        return response()->json([
            'status'  => 'success',
            'summary' => $summary,
            'filters' => [
                'log_names' => $logNames,
            ],
            'data'    => $logs,
        ]);
    }

    public function show(string $id)
    {
        $log = Activity::with(['causer:id,name,email,role', 'subject'])->find($id);

        if (! $log) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Log aktivitas tidak ditemukan',
            ], 404);
        }

        return response()->json([
            'status' => 'success',
            'data'   => $log,
        ]);
    }
}

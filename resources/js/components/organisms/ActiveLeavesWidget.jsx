import React from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../atoms/Card';
import { CalendarClock, CheckCircle2, AlertTriangle, UserCheck } from 'lucide-react';

/**
 * Widget Santri Sedang Izin (Disetujui Kamtib / SMPT)
 * Menampilkan daftar santri dengan perizinan aktif secara real-time di Dashboard Tarbiyah.
 */
export default function ActiveLeavesWidget({ leaves = [], className = '' }) {
    return (
        <Card className={`flex flex-col ${className}`}>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
                        <UserCheck className="w-4 h-4" />
                    </span>
                    <div>
                        <CardTitle>Santri Sedang Izin (Disetujui Kamtib)</CardTitle>
                        <CardDescription>
                            Daftar santri yang sedang izin dan belum kembali berdasarkan persetujuan perizinan
                        </CardDescription>
                    </div>
                </div>
                <span
                    className={`text-xs font-bold px-3 py-1.5 rounded-md border shrink-0 self-start sm:self-auto ${
                        leaves.length > 0
                            ? 'text-amber-800 bg-amber-50 border-amber-200'
                            : 'text-emerald-800 bg-emerald-50 border-emerald-200'
                    }`}
                >
                    {leaves.length} Santri
                </span>
            </CardHeader>

            <CardContent className="pt-3">
                {leaves.length === 0 ? (
                    <div className="p-6 text-center text-slate-400 text-xs flex flex-col items-center gap-1.5">
                        <CheckCircle2 className="w-6 h-6 text-emerald-500/70" />
                        <span>Tidak ada santri yang sedang dalam masa izin saat ini.</span>
                    </div>
                ) : (
                    <div className="max-h-[340px] overflow-y-auto divide-y divide-slate-100 pr-1">
                        {leaves.map((item) => {
                            const isOverdue = Boolean(item.is_overdue);
                            const rombelText = item.class_group_name
                                ? item.institution_name
                                    ? `${item.class_group_name} (${item.institution_name})`
                                    : item.class_group_name
                                : null;

                            return (
                                <div
                                    key={item.id}
                                    className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                                >
                                    <div className="min-w-0 space-y-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-sm font-bold text-slate-800">
                                                {item.student_name || '-'}
                                            </span>
                                            {item.nis && (
                                                <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                                                    NIS {item.nis}
                                                </span>
                                            )}
                                            {rombelText && (
                                                <span className="text-[11px] font-semibold text-[#093c30] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                                                    {rombelText}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-slate-600">
                                            <span className="font-semibold text-slate-700">{item.leave_type || 'Izin'}</span>
                                            {item.reason ? ` • ${item.reason}` : ''}
                                            {item.destination ? ` • Tujuan: ${item.destination}` : ''}
                                        </p>
                                    </div>

                                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0">
                                        <span
                                            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded border ${
                                                isOverdue
                                                    ? 'text-rose-700 bg-rose-50 border-rose-200'
                                                    : 'text-amber-700 bg-amber-50 border-amber-200'
                                            }`}
                                        >
                                            {isOverdue ? (
                                                <AlertTriangle className="w-3 h-3" />
                                            ) : (
                                                <CalendarClock className="w-3 h-3" />
                                            )}
                                            {isOverdue ? 'Terlambat Kembali' : 'Sedang Izin'}
                                        </span>
                                        <span className="text-[11px] text-slate-500">
                                            {item.start_date || '-'} s/d {item.end_date || '-'}
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

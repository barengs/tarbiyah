import React from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../atoms/Card';
import Badge from '../atoms/Badge';
import { History, ArrowRight, User, Globe } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';

const EVENT_LABELS = {
    login:        { label: 'Login',       cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    sso_login:    { label: 'Login SSO',   cls: 'bg-teal-50 text-teal-700 border-teal-200' },
    logout:       { label: 'Logout',      cls: 'bg-slate-100 text-slate-700 border-slate-200' },
    login_failed: { label: 'Login Gagal', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
    created:      { label: 'Tambah',      cls: 'bg-blue-50 text-blue-700 border-blue-200' },
    updated:      { label: 'Ubah',        cls: 'bg-amber-50 text-amber-700 border-amber-200' },
    deleted:      { label: 'Hapus',       cls: 'bg-rose-50 text-rose-700 border-rose-200' },
    restored:     { label: 'Pulihkan',    cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
};

/**
 * Organism Aktivitas Log Terkini (10 data terakhir)
 */
export default function NoticeDisciplineWidget({
    logs = [],
    className = '',
}) {
    const user = useSelector((state) => state.auth?.user);
    const roles = user?.roles?.map((r) => (typeof r === 'string' ? r : r.name)) || [];
    const canViewAllLogs =
        user?.role === 'superadmin' ||
        user?.role === 'admin' ||
        roles.includes('superadmin') ||
        roles.includes('admin');

    return (
        <Card className={`h-full flex flex-col ${className}`}>
            <CardHeader className="flex items-start justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2">
                        <CardTitle>Aktivitas Log Terkini</CardTitle>
                    </div>
                    <CardDescription>
                        10 aktivitas terbaru terkait login pengguna dan perubahan data sistem.
                    </CardDescription>
                </div>
                <Badge variant="emerald" size="xs">
                    Audit Trail
                </Badge>
            </CardHeader>

            <CardContent className="flex-1 pt-2 max-h-[380px] overflow-y-auto divide-y divide-slate-100">
                {logs.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400">
                        Belum ada aktivitas log yang tercatat.
                    </div>
                ) : (
                    logs.map((log) => {
                        const badge = EVENT_LABELS[log.event] || {
                            label: log.event || 'Aktivitas',
                            cls: 'bg-slate-100 text-slate-700 border-slate-200',
                        };

                        return (
                            <div key={log.id} className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-2.5">
                                <div className="min-w-0 space-y-0.5">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${badge.cls}`}>
                                            {badge.label}
                                        </span>
                                        {log.subject && (
                                            <span className="text-[10px] font-mono text-slate-500">
                                                {log.subject}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs font-semibold text-slate-800 leading-snug">
                                        {log.description}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500">
                                        <span className="inline-flex items-center gap-1">
                                            <User className="w-3 h-3 text-slate-400" />
                                            {log.causer_name}
                                        </span>
                                        {log.ip_address && (
                                            <span className="inline-flex items-center gap-1 font-mono text-[10px]">
                                                <Globe className="w-3 h-3 text-slate-400" />
                                                {log.ip_address}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <span className="text-[10px] text-slate-400 whitespace-nowrap shrink-0 mt-0.5">
                                    {log.time}
                                </span>
                            </div>
                        );
                    })
                )}
            </CardContent>

            {canViewAllLogs && (
                <CardFooter className="flex items-center justify-between">
                    <Link
                        to="/admin/log-aktivitas"
                        className="flex items-center gap-1.5 text-xs font-bold text-[#093c30] hover:underline"
                    >
                        <History className="w-3.5 h-3.5" />
                        Lihat Semua Log Aktivitas
                        <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                </CardFooter>
            )}
        </Card>
    );
}

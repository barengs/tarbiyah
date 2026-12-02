import React, { useState } from 'react';
import { useGetActivityLogsQuery } from '../../store/slices/securityApi';
import Modal from '../../components/ui/Modal';
import {
    History,
    Search,
    Eye,
    LogIn,
    Database,
    Activity,
    Calendar,
    ChevronLeft,
    ChevronRight,
    RefreshCw,
    User,
    Globe,
} from 'lucide-react';

const EVENT_BADGE_MAP = {
    login:        { label: 'Login',        cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    sso_login:    { label: 'Login SSO',    cls: 'bg-teal-50 text-teal-700 border-teal-200' },
    logout:       { label: 'Logout',       cls: 'bg-slate-100 text-slate-700 border-slate-200' },
    login_failed: { label: 'Login Gagal',  cls: 'bg-rose-50 text-rose-700 border-rose-200' },
    created:      { label: 'Tambah Data',  cls: 'bg-blue-50 text-blue-700 border-blue-200' },
    updated:      { label: 'Ubah Data',    cls: 'bg-amber-50 text-amber-700 border-amber-200' },
    deleted:      { label: 'Hapus Data',   cls: 'bg-rose-50 text-rose-700 border-rose-200' },
    restored:     { label: 'Pulihkan',     cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
};

const formatDateTime = (iso) => {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    }).format(d);
};

const shortModelName = (subjectType) => {
    if (!subjectType) return '-';
    const parts = subjectType.split('\\');
    return parts[parts.length - 1] || subjectType;
};

export default function ActivityLogPage() {
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [logName, setLogName] = useState('');
    const [eventFilter, setEventFilter] = useState('');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [detailItem, setDetailItem] = useState(null);

    const { data: res, isLoading, isFetching, refetch } = useGetActivityLogsQuery({
        page,
        per_page: 20,
        ...(search.trim() && { search: search.trim() }),
        ...(logName && { log_name: logName }),
        ...(eventFilter && { event: eventFilter }),
        ...(dateFrom && { date_from: dateFrom }),
        ...(dateTo && { date_to: dateTo }),
    });

    const paginated = res?.data || {};
    const logs = paginated.data || [];
    const summary = res?.summary || { total_logs: 0, today_logs: 0, login_today: 0, changes_today: 0 };
    const logNames = res?.filters?.log_names || [];

    const renderAttributeChanges = (log) => {
        const changes = log?.attribute_changes || log?.properties || {};
        const oldVals = changes?.old || null;
        const newVals = changes?.attributes || null;

        if (!oldVals && !newVals) {
            return (
                <p className="text-xs text-slate-500 italic">
                    Tidak ada rincian perubahan field.
                </p>
            );
        }

        const keys = Array.from(
            new Set([
                ...Object.keys(oldVals || {}),
                ...Object.keys(newVals || {}),
            ])
        );

        return (
            <div className="border border-slate-200 rounded overflow-x-auto">
                <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                        <tr>
                            <th className="px-3 py-2">Field</th>
                            <th className="px-3 py-2">Nilai Sebelum</th>
                            <th className="px-3 py-2">Nilai Sesudah</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {keys.map((key) => (
                            <tr key={key}>
                                <td className="px-3 py-2 font-mono font-semibold text-slate-800">{key}</td>
                                <td className="px-3 py-2 text-rose-700 bg-rose-50/40 break-all">
                                    {oldVals && oldVals[key] !== undefined && oldVals[key] !== null
                                        ? (typeof oldVals[key] === 'object' ? JSON.stringify(oldVals[key]) : String(oldVals[key]))
                                        : '-'}
                                </td>
                                <td className="px-3 py-2 text-emerald-700 bg-emerald-50/40 break-all">
                                    {newVals && newVals[key] !== undefined && newVals[key] !== null
                                        ? (typeof newVals[key] === 'object' ? JSON.stringify(newVals[key]) : String(newVals[key]))
                                        : '-'}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    };

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2">
                        <History className="w-5 h-5 text-[#093c30]" />
                        <h1 className="text-lg font-bold text-slate-900">Log Aktivitas (Audit Trail)</h1>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Rekam jejak seluruh aktivitas login pengguna dan perubahan data sistem untuk keperluan audit &amp; keamanan.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => refetch()}
                    className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-md text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
                    Segarkan
                </button>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200 rounded-md p-3">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 uppercase">
                        <span>Total Log</span>
                        <Activity className="w-4 h-4 text-slate-400" />
                    </div>
                    <div className="text-xl font-bold text-slate-900 mt-1">
                        {Number(summary.total_logs || 0).toLocaleString('id-ID')}
                    </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-md p-3">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 uppercase">
                        <span>Aktivitas Hari Ini</span>
                        <Calendar className="w-4 h-4 text-blue-500" />
                    </div>
                    <div className="text-xl font-bold text-blue-700 mt-1">
                        {Number(summary.today_logs || 0).toLocaleString('id-ID')}
                    </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-md p-3">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 uppercase">
                        <span>Login Hari Ini</span>
                        <LogIn className="w-4 h-4 text-emerald-500" />
                    </div>
                    <div className="text-xl font-bold text-emerald-700 mt-1">
                        {Number(summary.login_today || 0).toLocaleString('id-ID')}
                    </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-md p-3">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 uppercase">
                        <span>Perubahan Data Hari Ini</span>
                        <Database className="w-4 h-4 text-amber-500" />
                    </div>
                    <div className="text-xl font-bold text-amber-700 mt-1">
                        {Number(summary.changes_today || 0).toLocaleString('id-ID')}
                    </div>
                </div>
            </div>

            {/* Filter Bar */}
            <div className="bg-white border border-slate-200 rounded-md p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        placeholder="Cari pengguna, deskripsi, model..."
                        value={search}
                        onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                        className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded outline-none focus:ring-1 focus:ring-[#093c30]"
                    />
                </div>
                <select
                    value={logName}
                    onChange={(e) => { setLogName(e.target.value); setPage(1); }}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                >
                    <option value="">Semua Kategori Log</option>
                    {logNames.map((ln) => (
                        <option key={ln} value={ln}>{ln}</option>
                    ))}
                </select>
                <select
                    value={eventFilter}
                    onChange={(e) => { setEventFilter(e.target.value); setPage(1); }}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                >
                    <option value="">Semua Event</option>
                    <option value="login">Login</option>
                    <option value="sso_login">Login SSO</option>
                    <option value="logout">Logout</option>
                    <option value="login_failed">Login Gagal</option>
                    <option value="created">Tambah Data (created)</option>
                    <option value="updated">Ubah Data (updated)</option>
                    <option value="deleted">Hapus Data (deleted)</option>
                </select>
                <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                    title="Dari tanggal"
                />
                <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                    title="Sampai tanggal"
                />
            </div>

            {/* Table */}
            <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
                <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                        <tr>
                            <th className="px-3 py-2.5">Waktu</th>
                            <th className="px-3 py-2.5">Pengguna</th>
                            <th className="px-3 py-2.5">Event</th>
                            <th className="px-3 py-2.5">Kategori / Subjek</th>
                            <th className="px-3 py-2.5">Deskripsi Aktivitas</th>
                            <th className="px-3 py-2.5">IP Address</th>
                            <th className="px-3 py-2.5 text-center w-20">Detail</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {isLoading ? (
                            <tr>
                                <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                                    Memuat log aktivitas...
                                </td>
                            </tr>
                        ) : logs.length === 0 ? (
                            <tr>
                                <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                                    Belum ada log aktivitas yang sesuai filter.
                                </td>
                            </tr>
                        ) : (
                            logs.map((log) => {
                                const badge = EVENT_BADGE_MAP[log.event] || {
                                    label: log.event || '-',
                                    cls: 'bg-slate-100 text-slate-700 border-slate-200',
                                };
                                const ip = log.properties?.ip_address || '-';

                                return (
                                    <tr key={log.id} className="hover:bg-slate-50">
                                        <td className="px-3 py-2.5 whitespace-nowrap font-mono text-slate-600">
                                            {formatDateTime(log.created_at)}
                                        </td>
                                        <td className="px-3 py-2.5">
                                            {log.causer ? (
                                                <div>
                                                    <div className="font-semibold text-slate-900 flex items-center gap-1">
                                                        <User className="w-3 h-3 text-slate-400" />
                                                        {log.causer.name}
                                                    </div>
                                                    <div className="text-[11px] text-slate-500">{log.causer.email}</div>
                                                </div>
                                            ) : (
                                                <span className="text-slate-400 italic">Sistem / Anonim</span>
                                            )}
                                        </td>
                                        <td className="px-3 py-2.5 whitespace-nowrap">
                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badge.cls}`}>
                                                {badge.label}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2.5">
                                            <div className="font-semibold text-slate-700">{log.log_name || '-'}</div>
                                            {log.subject_type && (
                                                <div className="text-[11px] text-slate-500 font-mono">
                                                    {shortModelName(log.subject_type)} #{log.subject_id}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-3 py-2.5 text-slate-700 max-w-sm">
                                            {log.description}
                                        </td>
                                        <td className="px-3 py-2.5 whitespace-nowrap font-mono text-[11px] text-slate-600">
                                            <span className="inline-flex items-center gap-1">
                                                <Globe className="w-3 h-3 text-slate-400" />
                                                {ip}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2.5 text-center">
                                            <button
                                                type="button"
                                                onClick={() => setDetailItem(log)}
                                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded cursor-pointer"
                                                title="Lihat rincian log"
                                            >
                                                <Eye className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            {paginated.last_page > 1 && (
                <div className="flex items-center justify-between text-xs text-slate-600">
                    <div>
                        Halaman <span className="font-semibold">{paginated.current_page}</span> dari{' '}
                        <span className="font-semibold">{paginated.last_page}</span> ({paginated.total} log)
                    </div>
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            disabled={paginated.current_page <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            className="px-2.5 py-1 border border-slate-300 rounded bg-white hover:bg-slate-50 disabled:opacity-50 flex items-center gap-1 cursor-pointer"
                        >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            Sebelumnya
                        </button>
                        <button
                            type="button"
                            disabled={paginated.current_page >= paginated.last_page}
                            onClick={() => setPage((p) => p + 1)}
                            className="px-2.5 py-1 border border-slate-300 rounded bg-white hover:bg-slate-50 disabled:opacity-50 flex items-center gap-1 cursor-pointer"
                        >
                            Berikutnya
                            <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
            )}

            {/* Modal Detail Log */}
            <Modal
                open={Boolean(detailItem)}
                onClose={() => setDetailItem(null)}
                title="Detail Log Aktivitas"
                maxWidth="max-w-3xl"
            >
                {detailItem && (
                    <div className="space-y-4 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 border border-slate-200 rounded">
                            <div>
                                <span className="text-slate-500 block">Waktu:</span>
                                <span className="font-mono font-semibold text-slate-900">
                                    {formatDateTime(detailItem.created_at)}
                                </span>
                            </div>
                            <div>
                                <span className="text-slate-500 block">Pengguna:</span>
                                <span className="font-semibold text-slate-900">
                                    {detailItem.causer ? `${detailItem.causer.name} (${detailItem.causer.email})` : 'Sistem / Anonim'}
                                </span>
                            </div>
                            <div>
                                <span className="text-slate-500 block">Event &amp; Kategori:</span>
                                <span className="font-semibold text-slate-900">
                                    {detailItem.event} • {detailItem.log_name}
                                </span>
                            </div>
                            <div>
                                <span className="text-slate-500 block">IP Address:</span>
                                <span className="font-mono font-semibold text-slate-900">
                                    {detailItem.properties?.ip_address || '-'}
                                </span>
                            </div>
                            <div className="sm:col-span-2">
                                <span className="text-slate-500 block">Deskripsi:</span>
                                <span className="font-semibold text-slate-900">{detailItem.description}</span>
                            </div>
                            {detailItem.properties?.user_agent && (
                                <div className="sm:col-span-2">
                                    <span className="text-slate-500 block">User Agent:</span>
                                    <span className="font-mono text-[11px] text-slate-600 break-all">
                                        {detailItem.properties.user_agent}
                                    </span>
                                </div>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <div className="font-bold text-slate-800">Perubahan Data (Sebelum &amp; Sesudah)</div>
                            {renderAttributeChanges(detailItem)}
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}
